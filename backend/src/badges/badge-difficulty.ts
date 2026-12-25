// Badge difficulty 0–5 drives the medal colour: 0 = not set (grey),
// 1 → 5 = pale gold → vivid deep orange. Keep in sync with the frontend's badgeUtils.
export const MAX_BADGE_DIFFICULTY = 5;

export const DIFFICULTY_COLORS = [
  '#9E9E9E',
  '#F5C451',
  '#F2A93B',
  '#EE8F2A',
  '#E5731E',
  '#FF4A1C',
] as const;

export const difficultyColor = (difficulty: number) =>
  DIFFICULTY_COLORS[difficulty] ?? DIFFICULTY_COLORS[0];
