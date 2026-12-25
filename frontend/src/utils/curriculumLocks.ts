// Which curriculum items are locked for one student. Mirrors the backend rule in
// backend/src/common/utils/curriculum-locks.util.ts (which enforces STRICT) — keep both in step.
import type { CurriculumLockMode, CurriculumStage } from '../api/types';

export const MASTERED = 3;

export const STATUS_LABELS: Record<number, string> = {
  1: 'Just started',
  2: 'Getting there',
  3: 'Mastered',
};

export interface SkillLock {
  locked: boolean;
  reasons: string[];
}

export function computeSkillLocks(
  stages: CurriculumStage[],
  statusBySkillId: Map<string, number>,
  lockMode: CurriculumLockMode,
): Map<string, SkillLock> {
  const result = new Map<string, SkillLock>();
  const names = new Map(stages.flatMap((st) => (st.skills ?? []).map((sk) => [sk.id, sk.name] as const)));
  stages.forEach((stage, idx) => {
    const stageReasons: string[] = [];
    const prev = stages[idx - 1];
    if (lockMode !== 'OFF' && prev && stage.unlockPercent > 0) {
      const prevSkills = prev.skills ?? [];
      const mastered = prevSkills.filter((sk) => (statusBySkillId.get(sk.id) ?? 0) >= MASTERED).length;
      const pct = prevSkills.length ? Math.round((mastered / prevSkills.length) * 100) : 100;
      if (pct < stage.unlockPercent) {
        stageReasons.push(`${prev.name} must be ${stage.unlockPercent}% mastered (now ${pct}%)`);
      }
    }
    for (const skill of stage.skills ?? []) {
      const reasons = [...stageReasons];
      if (lockMode !== 'OFF') {
        for (const pre of skill.prerequisites ?? []) {
          if ((statusBySkillId.get(pre.requiresSkillId) ?? 0) < pre.requiredStatus) {
            reasons.push(
              `${names.get(pre.requiresSkillId) ?? 'A prerequisite'} must be ${STATUS_LABELS[pre.requiredStatus] ?? pre.requiredStatus}`,
            );
          }
        }
      }
      result.set(skill.id, { locked: reasons.length > 0, reasons });
    }
  });
  return result;
}

// Prerequisites before dependents — lets a batch of tracker changes be saved one by
// one without a STRICT curriculum rejecting an item whose prerequisite is in the same batch.
export function prerequisiteOrder(stages: CurriculumStage[]): Map<string, number> {
  const skills = stages.flatMap((st) => st.skills ?? []);
  const requires = new Map(skills.map((sk) => [sk.id, (sk.prerequisites ?? []).map((p) => p.requiresSkillId)]));
  const depth = new Map<string, number>();
  const visit = (id: string, guard: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (guard.has(id)) return 0;
    guard.add(id);
    const d = Math.max(-1, ...(requires.get(id) ?? []).map((r) => visit(r, guard))) + 1;
    depth.set(id, d);
    return d;
  };
  skills.forEach((sk) => visit(sk.id, new Set()));
  return depth;
}
