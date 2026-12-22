import { Router } from 'express';
import { z } from 'zod';
import { invalidatePublicContent } from '../../lib/content-cache.js';
import { notFound } from '../../lib/errors.js';
import { param, parse, wrap } from '../../lib/http.js';
import { prisma } from '../../lib/prisma.js';
import { isSettingKey, SETTINGS, type SettingKey } from './registry.js';
import { getAllSettings, getSetting, saveSetting } from './settings.service.js';

const meta = (k: SettingKey) => ({ key: k, label: SETTINGS[k].label, group: SETTINGS[k].group, public: SETTINGS[k].public });

export const settingsRouter = Router();

settingsRouter.get(
  '/',
  wrap(async (_req, res) => {
    const all = await getAllSettings();
    res.json({
      items: (Object.keys(SETTINGS) as SettingKey[]).map((k) => ({ ...meta(k), value: all[k] })),
    });
  }),
);

settingsRouter.get(
  '/:key',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isSettingKey(key)) throw notFound('Unknown setting');
    res.json({ ...meta(key), value: await getSetting(key), defaults: SETTINGS[key].schema.parse(SETTINGS[key].defaults) });
  }),
);

settingsRouter.put(
  '/:key',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isSettingKey(key)) throw notFound('Unknown setting');
    const value = parse(SETTINGS[key].schema, req.body);
    const saved = await saveSetting(key, value);
    invalidatePublicContent(`setting:${key}`);
    res.json({ ...meta(key), value: saved });
  }),
);

settingsRouter.post(
  '/:key/reset',
  wrap(async (req, res) => {
    const key = param(req, 'key');
    if (!isSettingKey(key)) throw notFound('Unknown setting');
    const saved = await saveSetting(key, SETTINGS[key].defaults, 'Before reset to defaults');
    invalidatePublicContent(`setting:${key}`);
    res.json({ ...meta(key), value: saved });
  }),
);

void z;
void prisma;
