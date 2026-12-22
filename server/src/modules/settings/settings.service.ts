import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { badRequest } from '../../lib/errors.js';
import { recordRevision } from '../revisions/revisions.service.js';
import { SETTINGS, type SettingKey } from './registry.js';

type Tx = Prisma.TransactionClient | typeof prisma;

export type SettingValue<K extends SettingKey> = import('zod').output<(typeof SETTINGS)[K]['schema']>;

function defaultsFor<K extends SettingKey>(key: K): SettingValue<K> {
  return SETTINGS[key].schema.parse(SETTINGS[key].defaults) as SettingValue<K>;
}

/** Stored value merged over defaults; falls back to defaults if the stored JSON is no longer valid. */
export function resolve<K extends SettingKey>(key: K, stored: unknown): SettingValue<K> {
  if (stored === undefined || stored === null) return defaultsFor(key);
  const merged = { ...(SETTINGS[key].defaults as object), ...(stored as object) };
  const r = SETTINGS[key].schema.safeParse(merged);
  return (r.success ? r.data : defaultsFor(key)) as SettingValue<K>;
}

export async function getSetting<K extends SettingKey>(key: K, db: Tx = prisma): Promise<SettingValue<K>> {
  const row = await db.setting.findUnique({ where: { key } });
  return resolve(key, row?.value);
}

export async function getAllSettings(db: Tx = prisma) {
  const rows = await db.setting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as { [K in SettingKey]: SettingValue<K> };
  for (const k of Object.keys(SETTINGS) as SettingKey[]) (out as any)[k] = resolve(k, map.get(k));
  return out;
}

/** Validate that referenced media exists (and for the resume, is a PDF). */
async function checkMediaRefs(key: SettingKey, value: Record<string, unknown>, db: Tx) {
  for (const [k, v] of Object.entries(value)) {
    if (!/mediaid$/i.test(k) || !v) continue;
    const m = await db.media.findUnique({ where: { id: String(v) } });
    if (!m) throw badRequest(`${k}: media not found`);
    if (key === 'resume' && m.mimeType !== 'application/pdf') throw badRequest('Resume must be a PDF');
    if (key !== 'resume' && m.isPrivate) throw badRequest(`${k}: private media cannot be used here`);
  }
}

export async function saveSetting(key: SettingKey, value: unknown, label = 'Before change', db: Tx = prisma) {
  const parsed = SETTINGS[key].schema.parse(value) as Record<string, unknown>;
  await checkMediaRefs(key, parsed, db);
  const before = await db.setting.findUnique({ where: { key } });
  if (before) await recordRevision('setting', key, before.value, label, db);
  await db.setting.upsert({
    where: { key },
    create: { key, value: parsed as Prisma.InputJsonValue },
    update: { value: parsed as Prisma.InputJsonValue },
  });
  return parsed;
}
