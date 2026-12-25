import { Injectable } from '@nestjs/common';
import { SkillType } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import {
  CURRICULUM_TREE_INCLUDE,
  LIVE_STUDENT_CLASS_SKILL_WHERE,
} from '../common/utils/curriculum.util';
import {
  assertClassAccess,
  trackableClassWhere,
} from '../common/utils/tracker-access.util';

// Ported from squadXL ClassesService.getTrackerStats / getStudentTrackerStats.
// No locations, packages or attendance here: trackerLocked is always false and
// the attendance fields are left out.

type Dist = [number, number, number, number]; // unset, just started, getting there, mastered

const emptyDist = (): Dist => [0, 0, 0, 0];
const toDist = (d: Dist) => ({
  unset: d[0],
  notYet: d[1],
  gettingThere: d[2],
  mastered: d[3],
});
const rate = (d: Dist) => {
  const total = d[0] + d[1] + d[2] + d[3];
  return total > 0 ? Math.round((d[3] / total) * 100) : null;
};
// Rows are auto-created at enrollment; only touched ones count as assessed.
const isAssessed = (r: {
  status: number;
  bestValue: number | null;
  note: string | null;
}) => r.status > 0 || r.bestValue !== null || !!r.note;

@Injectable()
export class TrackerStatsService {
  constructor(private readonly prisma: DatabaseService) {}

  /** Per-class mastery rates (SKILL / TRICK) + curriculum size, for class cards. */
  async classStats(user: AuthUser) {
    const classes = await this.prisma.class.findMany({
      where: { ...trackableClassWhere(user), isActive: true },
      select: { id: true, curriculum: { include: CURRICULUM_TREE_INCLUDE } },
    });
    if (classes.length === 0) return [];

    const enrollments = await this.prisma.studentClass.findMany({
      where: { classId: { in: classes.map((c) => c.id) }, isActive: true },
      select: { id: true, classId: true },
    });
    const classOf = new Map(enrollments.map((e) => [e.id, e.classId]));
    const rows = enrollments.length
      ? await this.prisma.studentClassSkill.findMany({
          where: {
            studentClassId: { in: enrollments.map((e) => e.id) },
            ...LIVE_STUDENT_CLASS_SKILL_WHERE,
          },
          select: {
            studentClassId: true,
            status: true,
            bestValue: true,
            note: true,
            updatedAt: true,
            curriculumSkill: { select: { type: true } },
          },
        })
      : [];

    const byClass = new Map(
      classes.map((c) => [
        c.id,
        {
          skill: emptyDist(),
          trick: emptyDist(),
          lastUpdatedAt: null as Date | null,
        },
      ]),
    );
    const assessedEnrollments = new Set<string>();
    for (const row of rows) {
      const stat = byClass.get(classOf.get(row.studentClassId)!)!;
      const dist =
        row.curriculumSkill.type === SkillType.TRICK ? stat.trick : stat.skill;
      dist[Math.min(Math.max(row.status, 0), 3)] += 1;
      if (isAssessed(row)) {
        assessedEnrollments.add(row.studentClassId);
        if (!stat.lastUpdatedAt || row.updatedAt > stat.lastUpdatedAt) {
          stat.lastUpdatedAt = row.updatedAt;
        }
      }
    }

    return classes.map((c) => {
      const items = c.curriculum?.stages.flatMap((s) => s.skills) ?? [];
      const skillCount = items.filter((i) => i.type !== SkillType.TRICK).length;
      const trickCount = items.filter((i) => i.type === SkillType.TRICK).length;
      const stat = byClass.get(c.id)!;
      const unassessedCount =
        skillCount + trickCount > 0
          ? enrollments.filter(
              (e) => e.classId === c.id && !assessedEnrollments.has(e.id),
            ).length
          : 0;
      return {
        classId: c.id,
        skillRate: rate(stat.skill),
        trickRate: rate(stat.trick),
        skillDistribution: toDist(stat.skill),
        trickDistribution: toDist(stat.trick),
        lastUpdatedAt: stat.lastUpdatedAt,
        unassessedCount,
        lockedCount: 0,
        curriculumName: c.curriculum?.name ?? null,
        stageCount: c.curriculum?.stages.length ?? 0,
        skillCount,
        trickCount,
      };
    });
  }

  /** Tracker student list: per-enrollment progress for one class. */
  async studentStats(user: AuthUser, classId: string) {
    await assertClassAccess(this.prisma, user, classId);
    const enrollments = await this.prisma.studentClass.findMany({
      where: { classId, isActive: true },
      select: { id: true },
    });
    if (enrollments.length === 0) return [];

    const rows = await this.prisma.studentClassSkill.findMany({
      where: {
        studentClassId: { in: enrollments.map((e) => e.id) },
        ...LIVE_STUDENT_CLASS_SKILL_WHERE,
      },
      select: {
        studentClassId: true,
        status: true,
        bestValue: true,
        note: true,
        updatedAt: true,
        curriculumSkill: {
          select: {
            type: true,
            stage: { select: { id: true, curriculumId: true } },
          },
        },
      },
    });

    // Stage numbers as the tracker shows them: live stages by order, then creation.
    const curriculumIds = [
      ...new Set(rows.map((r) => r.curriculumSkill.stage.curriculumId)),
    ];
    const stages = curriculumIds.length
      ? await this.prisma.curriculumStage.findMany({
          where: { curriculumId: { in: curriculumIds }, archivedAt: null },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          select: { id: true, name: true, curriculumId: true },
        })
      : [];
    const stageInfo = new Map<
      string,
      { id: string; name: string; number: number }
    >();
    const counters = new Map<string, number>();
    for (const st of stages) {
      const n = (counters.get(st.curriculumId) ?? 0) + 1;
      counters.set(st.curriculumId, n);
      stageInfo.set(st.id, { id: st.id, name: st.name, number: n });
    }

    const byEnrollment = new Map(
      enrollments.map((e) => [
        e.id,
        {
          skill: emptyDist(),
          trick: emptyDist(),
          lastUpdatedAt: null as Date | null,
          anyAssessed: false,
          // Per stage: whether every skill/trick in it is Mastered.
          stageMastered: new Map<string, boolean>(),
        },
      ]),
    );
    for (const row of rows) {
      const stat = byEnrollment.get(row.studentClassId)!;
      const dist =
        row.curriculumSkill.type === SkillType.TRICK ? stat.trick : stat.skill;
      dist[Math.min(Math.max(row.status, 0), 3)] += 1;
      if (isAssessed(row)) {
        stat.anyAssessed = true;
        if (!stat.lastUpdatedAt || row.updatedAt > stat.lastUpdatedAt) {
          stat.lastUpdatedAt = row.updatedAt;
        }
      }
      const stageId = row.curriculumSkill.stage.id;
      if (stageInfo.has(stageId)) {
        stat.stageMastered.set(
          stageId,
          (stat.stageMastered.get(stageId) ?? true) && row.status >= 3,
        );
      }
    }

    // Current stage = the first stage (in order) with anything not Mastered yet;
    // all mastered → the last stage; nothing assessed yet → no stage.
    const currentStageOf = (stat: {
      anyAssessed: boolean;
      stageMastered: Map<string, boolean>;
    }) => {
      if (!stat.anyAssessed) return null;
      const ordered = [...stat.stageMastered.keys()]
        .map((id) => stageInfo.get(id)!)
        .sort((a, b) => a.number - b.number);
      return (
        ordered.find((st) => !stat.stageMastered.get(st.id)) ??
        ordered.at(-1) ??
        null
      );
    };

    return [...byEnrollment.entries()].map(([studentClassId, stat]) => ({
      studentClassId,
      skillRate: rate(stat.skill),
      trickRate: rate(stat.trick),
      skillDistribution: toDist(stat.skill),
      trickDistribution: toDist(stat.trick),
      lastUpdatedAt: stat.lastUpdatedAt,
      currentStage: currentStageOf(stat),
      trackerLocked: false,
      packageEndedAt: null,
    }));
  }
}
