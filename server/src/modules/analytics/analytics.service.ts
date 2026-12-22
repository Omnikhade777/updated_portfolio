import type { AnalyticsType } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

/** Stores only the event type and calendar day. No IP, user agent, referrer or visitor id. */
export async function recordEvent(type: AnalyticsType) {
  const now = new Date();
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  await prisma.analyticsEvent.create({ data: { type, day } });
}

export const ANALYTICS_TYPES: AnalyticsType[] = [
  'RESUME_DOWNLOAD',
  'CONTACT_SUBMISSION',
  'GITHUB_CLICK',
  'LINKEDIN_CLICK',
  'EMAIL_CLICK',
];

export async function analyticsReport(days: number) {
  const end = new Date();
  const endDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const start = new Date(endDay.getTime() - (days - 1) * 86400_000);
  const rows = await prisma.analyticsEvent.groupBy({
    by: ['type', 'day'],
    where: { day: { gte: start } },
    _count: { _all: true },
  });
  const key = (d: Date) => d.toISOString().slice(0, 10);
  const idx = new Map(rows.map((r) => [`${r.type}|${key(r.day)}`, r._count._all]));
  const series: { date: string; counts: Record<string, number> }[] = [];
  const totals: Record<string, number> = Object.fromEntries(ANALYTICS_TYPES.map((t) => [t, 0]));
  for (let i = 0; i < days; i++) {
    const d = key(new Date(start.getTime() + i * 86400_000));
    const counts: Record<string, number> = {};
    for (const t of ANALYTICS_TYPES) {
      counts[t] = idx.get(`${t}|${d}`) ?? 0;
      totals[t]! += counts[t]!;
    }
    series.push({ date: d, counts });
  }
  return { days, totals, series };
}
