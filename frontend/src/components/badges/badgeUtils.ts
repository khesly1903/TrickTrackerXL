import type { BadgeAward, BadgeShape } from '../../api/types';
import { Award, Crown, Flame, Heart, Medal, Rocket, Shield, Sparkles, Star, Target, Trophy, Zap, type LucideIcon } from 'lucide-react';

// Icon keys stored on BadgeDefinition.icon.
export const BADGE_ICONS: Record<string, LucideIcon> = {
  award: Award,
  trophy: Trophy,
  medal: Medal,
  star: Star,
  crown: Crown,
  flame: Flame,
  zap: Zap,
  target: Target,
  rocket: Rocket,
  sparkles: Sparkles,
  shield: Shield,
  heart: Heart,
};

// "Stage 2 · Level 3" / "Tumbling A · Level 2" — what the award was earned for.
// Monthly ones: "November 2026" (+ the child, for parent badges).
export const awardContext = (
  a: Pick<BadgeAward, 'stageId' | 'stageName' | 'className' | 'levelNumber' | 'monthKey' | 'contactId' | 'student'>,
) => {
  if (a.monthKey) {
    const [y, m] = a.monthKey.split('-').map(Number);
    const month = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return [month, a.contactId && a.student ? a.student.name : null].filter(Boolean).join(' · ');
  }
  return [a.stageName ?? (a.stageId ? null : a.className), a.levelNumber != null ? `Level ${a.levelNumber}` : null]
    .filter(Boolean)
    .join(' · ');
};

// CSS clip-paths for the medal shapes (CIRCLE uses border-radius).
export const SHAPE_CLIP: Record<BadgeShape, string | undefined> = {
  CIRCLE: undefined,
  SQUARE: undefined,
  SHIELD: 'polygon(50% 0, 100% 14%, 100% 58%, 50% 100%, 0 58%, 0 14%)',
  HEXAGON: 'polygon(25% 2%, 75% 2%, 100% 50%, 75% 98%, 25% 98%, 0 50%)',
  STAR: 'polygon(50% 0, 61% 30%, 95% 31%, 68% 51%, 79% 84%, 50% 64%, 21% 84%, 32% 51%, 5% 31%, 39% 30%)',
};

export const SHAPE_LABELS: Record<BadgeShape, string> = {
  CIRCLE: 'Circle',
  SHIELD: 'Shield',
  HEXAGON: 'Hexagon',
  STAR: 'Star',
  SQUARE: 'Rounded square',
};

const monthLabel = (monthKey?: string | null) => {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export type TemplateValues = {
  student?: string;
  badge?: string;
  stage?: string | null;
  level?: number | null;
  class?: string | null;
  month?: string | null;
  date?: string;
};

export const awardTemplateValues = (
  a: Pick<BadgeAward, 'stageName' | 'levelNumber' | 'className' | 'monthKey'> & { definition: { name: string } },
  extra: { student?: string; date?: string } = {},
): TemplateValues => ({
  badge: a.definition.name,
  stage: a.stageName,
  level: a.levelNumber,
  class: a.className,
  month: monthLabel(a.monthKey),
  ...extra,
});

// Fills {student} {badge} {stage} {level} {class} {month} {date}; tidies the
// separators left behind by empty values ("Stage  · Level 2" → "Level 2").
// Line breaks are kept (certificate text can span lines).
export const fillTemplate = (template: string, v: TemplateValues) =>
  template
    .replace(/\{(student|badge|stage|level|class|month|date)\}/g, (_m, k: keyof TemplateValues) =>
      v[k] == null ? '' : String(v[k]),
    )
    .split('\n')
    .map((line) =>
      line
        .replace(/\s*·\s*(?=·|$)/g, '')
        .replace(/^\s*·\s*/, '')
        .replace(/\s{2,}/g, ' ')
        .trim(),
    )
    .join('\n')
    .trim();

// The stage / class / level line is printed separately under the body.
export const DEFAULT_CERTIFICATE_TEXT = 'This certifies that {student} has earned the {badge} certificate.';

// Difficulty 0–5 drives the medal colour (set by the backend): 0 = not set (grey),
// 1 → 5 = pale gold → vivid deep orange. Keep in sync with backend badge-difficulty.ts.
export const MAX_BADGE_DIFFICULTY = 5;
export const DIFFICULTY_COLORS = ['#9E9E9E', '#F5C451', '#F2A93B', '#EE8F2A', '#E5731E', '#FF4A1C'];
export const difficultyColor = (difficulty?: number | null) => DIFFICULTY_COLORS[difficulty ?? 0] ?? DIFFICULTY_COLORS[0];

// Easiest first (or hardest with 'desc'); 0 = not set always sorts last.
export const byDifficulty = (
  a: { difficulty?: number | null },
  b: { difficulty?: number | null },
  dir: 'asc' | 'desc' = 'asc',
) => {
  const da = a.difficulty || 0;
  const db = b.difficulty || 0;
  if (!da || !db) return Number(!da) - Number(!db);
  return dir === 'asc' ? da - db : db - da;
};
