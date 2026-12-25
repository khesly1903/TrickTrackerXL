import type { CurriculumLibraryItem, MeasureUnit, SkillType } from '../../../api/types';

/** One distinct item (same name + type) with everywhere it's used. */
export interface ItemSuggestion {
  key: string;
  name: string;
  type: SkillType;
  description: string | null;
  measureUnit: MeasureUnit | null;
  targetValue: number | null;
  uses: { curriculumId: string; curriculumName: string; stageNumber: number; stageName: string }[];
}

export const normalizeItemName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Groups the library into distinct items, most used first. */
export const buildItemSuggestions = (library: CurriculumLibraryItem[]): ItemSuggestion[] => {
  const byKey = new Map<string, ItemSuggestion>();
  for (const it of library) {
    const key = `${it.type}:${normalizeItemName(it.name)}`;
    let s = byKey.get(key);
    if (!s) {
      s = {
        key,
        name: it.name.trim(),
        type: it.type,
        description: it.description?.trim() || null,
        measureUnit: it.measureUnit ?? null,
        targetValue: it.targetValue ?? null,
        uses: [],
      };
      byKey.set(key, s);
    }
    // Fill details from any copy that has them.
    if (!s.description && it.description?.trim()) s.description = it.description.trim();
    if (!s.measureUnit && it.measureUnit) {
      s.measureUnit = it.measureUnit;
      s.targetValue = it.targetValue ?? null;
    }
    s.uses.push({
      curriculumId: it.curriculumId,
      curriculumName: it.curriculumName,
      stageNumber: it.stageNumber,
      stageName: it.stageName,
    });
  }
  return [...byKey.values()].sort((a, b) => b.uses.length - a.uses.length || a.name.localeCompare(b.name));
};

/**
 * Matches while typing: name starts with the query, then a word does, then it's
 * anywhere. Items already in this stage are left out.
 */
export const matchItemSuggestions = (
  all: ItemSuggestion[],
  query: string,
  excludeNames: Set<string>,
  limit = 8,
): ItemSuggestion[] => {
  const q = normalizeItemName(query);
  if (!q) return [];
  const rank = (s: ItemSuggestion) => {
    const n = normalizeItemName(s.name);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.split(' ').some((w) => w.startsWith(q))) return 2;
    return n.includes(q) ? 3 : -1;
  };
  return all
    .filter((s) => !excludeNames.has(normalizeItemName(s.name)))
    .map((s) => ({ s, r: rank(s) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || b.s.uses.length - a.s.uses.length || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map((x) => x.s);
};

/**
 * "Often in this stage": items other curricula have in the same stage position or a
 * stage with the same name, that this stage doesn't have yet. Most common first.
 */
export const stageItemSuggestions = (
  all: ItemSuggestion[],
  stage: { curriculumId: string; stageNumber: number; stageName: string },
  excludeNames: Set<string>,
  limit = 6,
): ItemSuggestion[] => {
  const stageName = normalizeItemName(stage.stageName);
  return all
    .map((s) => ({
      s,
      hits: s.uses.filter(
        (u) =>
          u.curriculumId !== stage.curriculumId &&
          (u.stageNumber === stage.stageNumber || normalizeItemName(u.stageName) === stageName),
      ).length,
    }))
    .filter((x) => x.hits > 0 && !excludeNames.has(normalizeItemName(x.s.name)))
    .sort((a, b) => b.hits - a.hits || a.s.name.localeCompare(b.s.name))
    .slice(0, limit)
    .map((x) => x.s);
};

/** "Gymnastics Lv1 · Stage 2", plus "+2 more" when it's used elsewhere too. */
export const suggestionWhere = (s: ItemSuggestion) => {
  const first = s.uses[0];
  const more = s.uses.length - 1;
  return `${first.curriculumName} · Stage ${first.stageNumber}${more > 0 ? ` (+${more} more)` : ''}`;
};
