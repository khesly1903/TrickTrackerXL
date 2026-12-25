import type { TrackerStatusDistribution } from '../../api/classes.api';

// Same palette as the tracker dialog's status buttons.
export const STATUS_SEGMENTS: { key: keyof TrackerStatusDistribution; color: string; label: string }[] = [
  { key: 'mastered', color: '#66bb6a', label: 'Mastered' },
  { key: 'gettingThere', color: '#ffa726', label: 'Getting there' },
  { key: 'notYet', color: '#9e9e9e', label: 'Just started' },
  { key: 'unset', color: 'transparent', label: 'Not assessed' },
];

// A class whose tracker hasn't been touched for this long is flagged.
export const STALE_DAYS = 14;

export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);

export const lastUpdateLabel = (iso: string) => {
  const days = daysSince(iso);
  if (days <= 0) return 'Updated today';
  if (days === 1) return 'Updated yesterday';
  return `Updated ${days} days ago`;
};
