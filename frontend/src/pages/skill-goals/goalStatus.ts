// Same palette as the tracker's status buttons and legend.
export const GOAL_STATUS: Record<number, { label: string; color: string }> = {
  0: { label: '—', color: '#bdbdbd' },
  1: { label: 'Just started', color: '#9e9e9e' },
  2: { label: 'Getting there', color: '#ffa726' },
  3: { label: 'Mastered', color: '#66bb6a' },
};

export const goalStatus = (s: number | null | undefined) => GOAL_STATUS[s ?? 0] ?? GOAL_STATUS[0];

export const GOLD = '#C9A84C';
