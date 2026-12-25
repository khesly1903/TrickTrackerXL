import { SkillType } from '@prisma/client';
import { MASTERED } from '../common/utils/curriculum-locks.util';

export const DAY_MS = 24 * 60 * 60 * 1000;

export type Item = { id: string; type: SkillType };
export type Progress = Map<string, { status: number; masteredAt: Date | null }>;

export const recipientKey = {
  student: (id: string) => `student:${id}`,
  contact: (id: string) => `contact:${id}`,
  instructor: (id: string) => `instructor:${id}`,
};

// % of `pool` (filtered by item type) mastered in `progress`; null when nothing matches.
// Unrounded — thresholds compare the raw ratio (199/200 must not pass a 100% goal).
// withinDays: only items mastered within that many days of `enrolledAt` count.
export function masteredPercent(
  pool: Item[],
  itemType: string,
  progressList: { progress: Progress; enrolledAt: Date }[],
  withinDays = 0,
): number | null {
  const items = pool.filter((i) => itemType === 'ALL' || i.type === itemType);
  if (!items.length) return null;
  let mastered = 0;
  for (const item of items) {
    const hit = progressList.some(({ progress, enrolledAt }) => {
      const p = progress.get(item.id);
      if (!p || p.status < MASTERED) return false;
      return (
        !withinDays ||
        (!!p.masteredAt &&
          p.masteredAt.getTime() <= enrolledAt.getTime() + withinDays * DAY_MS)
      );
    });
    if (hit) mastered += 1;
  }
  return (mastered / items.length) * 100;
}

// "YYYY-MM" → [start, end) in the wall-clock-in-UTC convention.
export function monthBounds(monthKey: string): { start: Date; end: Date } {
  const [y, m] = monthKey.split('-').map(Number);
  return {
    start: new Date(Date.UTC(y, m - 1, 1)),
    end: new Date(Date.UTC(y, m, 1)),
  };
}

export function previousMonthKey(wallClockNow: Date): string {
  const d = new Date(
    Date.UTC(wallClockNow.getUTCFullYear(), wallClockNow.getUTCMonth() - 1, 1),
  );
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const startOfUtcDay = (d: Date) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

// Rounded for the stored metrics only.
export const roundPct = (v: number | null) =>
  v === null ? null : Math.round(v);
