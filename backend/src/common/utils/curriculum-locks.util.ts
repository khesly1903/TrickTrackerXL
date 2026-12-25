import { BadRequestException } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { CURRICULUM_TREE_INCLUDE } from './curriculum.util';

// Which curriculum items are locked for one student. Mirrored for display in
// frontend/src/utils/curriculumLocks.ts — keep both in step.
export const MASTERED = 3;

export interface LockTreeStage {
  id: string;
  name: string;
  unlockPercent: number;
  skills: {
    id: string;
    name: string;
    prerequisites: { requiresSkillId: string; requiredStatus: number }[];
  }[];
}

export interface SkillLock {
  locked: boolean;
  reasons: string[];
}

export const STATUS_LABELS: Record<number, string> = {
  1: 'Just started',
  2: 'Getting there',
  3: 'Mastered',
};

export function computeSkillLocks(
  stages: LockTreeStage[],
  statusBySkillId: Map<string, number>,
  lockMode: 'STRICT' | 'SOFT' | 'OFF',
): Map<string, SkillLock> {
  const result = new Map<string, SkillLock>();
  const names = new Map(
    stages.flatMap((st) => st.skills.map((sk) => [sk.id, sk.name] as const)),
  );
  stages.forEach((stage, idx) => {
    const stageReasons: string[] = [];
    const prev = stages[idx - 1];
    if (lockMode !== 'OFF' && prev && stage.unlockPercent > 0) {
      const total = prev.skills.length;
      const mastered = prev.skills.filter(
        (sk) => (statusBySkillId.get(sk.id) ?? 0) >= MASTERED,
      ).length;
      const pct = total ? Math.round((mastered / total) * 100) : 100;
      if (pct < stage.unlockPercent) {
        stageReasons.push(
          `${prev.name} must be ${stage.unlockPercent}% mastered (now ${pct}%)`,
        );
      }
    }
    for (const skill of stage.skills) {
      const reasons = [...stageReasons];
      if (lockMode !== 'OFF') {
        for (const pre of skill.prerequisites) {
          if (
            (statusBySkillId.get(pre.requiresSkillId) ?? 0) < pre.requiredStatus
          ) {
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

type Db = Pick<PrismaClient, 'studentClassSkill' | 'curriculum'>;

// STRICT curricula refuse raising a locked item; lowering it or editing its note
// is always allowed. Evaluated against the stored statuses of the same enrollment.
export async function assertSkillUpdateAllowed(
  db: Db,
  studentClassSkillId: string,
  nextStatus: number | undefined,
) {
  const row = await db.studentClassSkill.findUnique({
    where: { id: studentClassSkillId },
    select: {
      status: true,
      studentClassId: true,
      curriculumSkillId: true,
      curriculumSkill: {
        select: {
          archivedAt: true,
          stage: { select: { curriculumId: true, archivedAt: true } },
        },
      },
    },
  });
  if (!row) return;
  // Archived items keep their history read-only.
  if (row.curriculumSkill.archivedAt || row.curriculumSkill.stage.archivedAt) {
    throw new BadRequestException('This item was removed from the curriculum.');
  }
  if (nextStatus === undefined || nextStatus <= row.status) return;
  const curriculum = await db.curriculum.findUnique({
    where: { id: row.curriculumSkill.stage.curriculumId },
    include: CURRICULUM_TREE_INCLUDE,
  });
  if (!curriculum || curriculum.lockMode !== 'STRICT') return;
  const siblings = await db.studentClassSkill.findMany({
    where: { studentClassId: row.studentClassId },
    select: { curriculumSkillId: true, status: true },
  });
  const locks = computeSkillLocks(
    curriculum.stages,
    new Map(siblings.map((s) => [s.curriculumSkillId, s.status])),
    curriculum.lockMode,
  );
  const lock = locks.get(row.curriculumSkillId);
  if (lock?.locked) {
    throw new BadRequestException(`Locked: ${lock.reasons.join('; ')}.`);
  }
}

// Measured item with a target: a recorded value at/over the target raises it to
// Mastered, unless the update sets a different status itself or a STRICT lock
// blocks it (then the value is just recorded).
export async function statusWithAutoMaster(
  db: Db,
  studentClassSkillId: string,
  current: number,
  requested: number | undefined,
  value: number | undefined,
  targetValue: number | null | undefined,
): Promise<number | undefined> {
  const explicit = requested !== undefined && requested !== current;
  if (
    explicit ||
    value === undefined ||
    targetValue == null ||
    value < targetValue ||
    current >= MASTERED
  )
    return requested;
  try {
    await assertSkillUpdateAllowed(db, studentClassSkillId, MASTERED);
    return MASTERED;
  } catch {
    return requested;
  }
}

// When an item was first Mastered: set on crossing up to Mastered, cleared on
// dropping below it, otherwise kept (a note-only re-save must not move it).
export function achievedAtFor(
  fromStatus: number,
  toStatus: number | undefined,
  current: Date | null,
): Date | null {
  if (toStatus === undefined) return current;
  if (toStatus < MASTERED) return null;
  return fromStatus < MASTERED ? new Date() : (current ?? new Date());
}

// A measurement sent with a tracker update: only for measured items; keeps the best
// (highest) value on the progress row.
export function measurementPatch(
  measureUnit: string | null | undefined,
  current: { bestValue: number | null },
  value: number | undefined,
): { bestValue?: number; bestValueAt?: Date } {
  if (value === undefined) return {};
  if (!measureUnit) throw new BadRequestException('This item is not measured.');
  return current.bestValue == null || value > current.bestValue
    ? { bestValue: value, bestValueAt: new Date() }
    : {};
}
