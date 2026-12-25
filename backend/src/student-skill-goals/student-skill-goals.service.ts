// Ported from squadXL (keep in sync). Differences: class instead of class
// location, no package lock / attendance, months bounded by enrollment (classes
// have no start / end date), instructors limited to the classes they teach.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { LIVE_STUDENT_CLASS_SKILL_WHERE } from '../common/utils/curriculum.util';
import { resolveActorNames } from '../common/utils/actor-display.util';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import {
  assertClassAccess,
  assertEnrollmentAccess,
} from '../common/utils/tracker-access.util';

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

// Month boundaries in UTC. Session dates are wall-clock-in-UTC, so they line up
// exactly; history timestamps are real instants (a few hours of drift at the edge).
export function monthRange(monthKey: string) {
  if (!MONTH_KEY.test(monthKey))
    throw new BadRequestException('month must be YYYY-MM.');
  const [y, m] = monthKey.split('-').map(Number);
  return {
    start: new Date(Date.UTC(y, m - 1, 1)),
    end: new Date(Date.UTC(y, m, 1)),
  };
}

const MASTERED = 3;
// Planning ahead is capped at this many months past the current one.
const MAX_MONTHS_AHEAD = 3;

const keyOf = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
const shiftKey = (key: string, delta: number) => {
  const [y, m] = key.split('-').map(Number);
  return keyOf(new Date(Date.UTC(y, m - 1 + delta, 1)));
};

// Months a plan can show: from the later of class start / enrollment, to the
// class end date — but never more than MAX_MONTHS_AHEAD past now.
export function monthBounds(
  classStart: Date,
  classEnd: Date | null,
  enrolledAt?: Date,
) {
  const startKey = keyOf(classStart);
  const enrolledKey = enrolledAt ? keyOf(enrolledAt) : startKey;
  const minMonth = enrolledKey > startKey ? enrolledKey : startKey;
  const cap = shiftKey(keyOf(new Date()), MAX_MONTHS_AHEAD);
  const endKey = classEnd ? keyOf(classEnd) : cap;
  let maxMonth = endKey < cap ? endKey : cap;
  if (maxMonth < minMonth) maxMonth = minMonth;
  return { minMonth, maxMonth };
}

const assertInBounds = (
  monthKey: string,
  b: { minMonth: string; maxMonth: string },
) => {
  if (monthKey < b.minMonth || monthKey > b.maxMonth)
    throw new BadRequestException(
      `Goals can only be set between ${b.minMonth} and ${b.maxMonth}.`,
    );
};

@Injectable()
export class StudentSkillGoalsService {
  constructor(private readonly prisma: DatabaseService) {}

  private findEnrollment(studentClassId: string, user: AuthUser) {
    return assertEnrollmentAccess(this.prisma, user, studentClassId);
  }

  private async goalEnrollment(goalId: string, user: AuthUser) {
    const goal = await this.prisma.studentSkillGoal.findFirst({
      where: { id: goalId },
      select: { studentClassId: true },
    });
    if (!goal) throw new NotFoundException('Goal not found.');
    return this.findEnrollment(goal.studentClassId, user);
  }

  // Status each item had when the month closed (current status for the running month).
  private async statusAtMonthEnd(
    skills: { id: string; status: number }[],
    end: Date,
  ) {
    const result = new Map(skills.map((s) => [s.id, s.status]));
    if (end > new Date() || skills.length === 0) return result;
    const rows = await this.prisma.studentClassSkillHistory.findMany({
      where: {
        skillId: { in: skills.map((s) => s.id) },
        createdAt: { lt: end },
      },
      orderBy: { createdAt: 'desc' },
      select: { skillId: true, toStatus: true },
    });
    for (const s of skills) result.set(s.id, 0);
    const seen = new Set<string>();
    for (const r of rows) {
      if (seen.has(r.skillId)) continue;
      seen.add(r.skillId);
      result.set(r.skillId, r.toStatus);
    }
    return result;
  }

  async getMonth(studentClassId: string, user: AuthUser, monthKey: string) {
    const { start, end } = monthRange(monthKey);
    const enrollment = await this.findEnrollment(studentClassId, user);

    const skills = await this.prisma.studentClassSkill.findMany({
      where: { studentClassId, ...LIVE_STUDENT_CLASS_SKILL_WHERE },
      select: {
        id: true,
        status: true,
        curriculumSkill: {
          select: {
            id: true,
            name: true,
            type: true,
            order: true,
            stage: { select: { name: true, order: true } },
          },
        },
      },
    });
    const skillById = new Map(skills.map((s) => [s.id, s]));

    const goals = await this.prisma.studentSkillGoal.findMany({
      where: {
        studentClassId,
        monthKey,
        skillId: { in: [...skillById.keys()] },
      },
      orderBy: { assignedAt: 'asc' },
    });
    const activeGoals = goals.filter((g) => !g.removedAt);
    const endStatus = await this.statusAtMonthEnd(
      activeGoals.map((g) => skillById.get(g.skillId)!),
      end,
    );

    const history = await this.prisma.studentClassSkillHistory.findMany({
      where: {
        skill: { studentClassId },
        createdAt: { gte: start, lt: end },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        updatedBy: { select: { firstName: true, lastName: true } },
      },
    });
    // Goal events that happened in this month — for any month's plan.
    const goalEvents = await this.prisma.studentSkillGoal.findMany({
      where: {
        studentClassId,
        OR: [
          { assignedAt: { gte: start, lt: end } },
          { removedAt: { gte: start, lt: end } },
        ],
      },
    });
    const actors = await resolveActorNames(this.prisma, [
      ...goals.map((g) => g.assignedById),
      ...goalEvents.flatMap((g) => [g.assignedById, g.removedById]),
    ]);
    const actorName = (id: string | null) =>
      (id && actors.get(id)?.name) || 'System';

    const item = (skillId: string) => {
      const s = skillById.get(skillId);
      return s
        ? {
            name: s.curriculumSkill.name,
            type: s.curriculumSkill.type,
            stageName: s.curriculumSkill.stage.name,
          }
        : null;
    };

    const timeline = [
      ...history
        .filter((h) => skillById.has(h.skillId))
        .map((h) => ({
          id: h.id,
          kind: 'status' as const,
          at: h.createdAt,
          item: item(h.skillId),
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          value: h.value,
          actor: h.updatedBy
            ? `${h.updatedBy.firstName} ${h.updatedBy.lastName}`.trim()
            : 'System',
        })),
      ...goalEvents
        .filter((g) => skillById.has(g.skillId))
        .flatMap((g) => {
          const events: {
            id: string;
            kind: 'goalAssigned' | 'goalRemoved';
            at: Date;
            item: ReturnType<typeof item>;
            monthKey: string;
            actor: string;
          }[] = [];
          if (g.assignedAt >= start && g.assignedAt < end)
            events.push({
              id: `${g.id}-a`,
              kind: 'goalAssigned',
              at: g.assignedAt,
              item: item(g.skillId),
              monthKey: g.monthKey,
              actor: actorName(g.assignedById),
            });
          if (g.removedAt && g.removedAt >= start && g.removedAt < end)
            events.push({
              id: `${g.id}-r`,
              kind: 'goalRemoved',
              at: g.removedAt,
              item: item(g.skillId),
              monthKey: g.monthKey,
              actor: actorName(g.removedById),
            });
          return events;
        }),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());

    const now = new Date();

    const goalRows = activeGoals.map((g) => {
      const s = skillById.get(g.skillId)!;
      const atEnd = endStatus.get(g.skillId) ?? 0;
      return {
        id: g.id,
        skillId: g.skillId,
        curriculumSkillId: s.curriculumSkill.id,
        ...item(g.skillId)!,
        currentStatus: s.status,
        statusAtMonthEnd: atEnd,
        achieved: atEnd === MASTERED,
        assignedAt: g.assignedAt,
        assignedBy: actorName(g.assignedById),
      };
    });

    return {
      enrollment: {
        id: enrollment.id,
        isActive: enrollment.isActive,
        studentId: enrollment.studentId,
        studentName:
          `${enrollment.student.name} ${enrollment.student.surname}`.trim(),
        className: enrollment.class.name,
      },
      monthKey,
      ...monthBounds(enrollment.class.createdAt, null, enrollment.enrolledAt),
      monthClosed: end <= now,
      goals: goalRows,
      timeline,
      summary: {
        goalsTotal: goalRows.length,
        goalsAchieved: goalRows.filter((g) => g.achieved).length,
        updates: history.length,
        newlyMastered: new Set(
          history
            .filter((h) => h.toStatus === MASTERED && h.fromStatus !== MASTERED)
            .map((h) => h.skillId),
        ).size,
      },
      // Everything the assign picker can offer, in curriculum order.
      skills: skills
        .map((s) => ({
          id: s.id,
          curriculumSkillId: s.curriculumSkill.id,
          name: s.curriculumSkill.name,
          type: s.curriculumSkill.type,
          stageName: s.curriculumSkill.stage.name,
          stageOrder: s.curriculumSkill.stage.order,
          order: s.curriculumSkill.order,
          status: s.status,
        }))
        .sort((a, b) => a.stageOrder - b.stageOrder || a.order - b.order),
    };
  }

  // Month-by-month overview for the plan's month strip: from enrollment (at most
  // 12 months back) to now, plus any later month that already has goals.
  async getOverview(studentClassId: string, user: AuthUser) {
    const enrollment = await this.findEnrollment(studentClassId, user);
    const now = new Date();
    const { minMonth, maxMonth } = monthBounds(
      enrollment.class.createdAt,
      null,
      enrollment.enrolledAt,
    );

    const skills = await this.prisma.studentClassSkill.findMany({
      where: { studentClassId, ...LIVE_STUDENT_CLASS_SKILL_WHERE },
      select: { id: true, status: true },
    });
    const skillIds = skills.map((s) => s.id);
    const goals = await this.prisma.studentSkillGoal.findMany({
      where: {
        studentClassId,
        removedAt: null,
        monthKey: { gte: minMonth, lte: maxMonth },
        skillId: { in: skillIds },
      },
      select: { skillId: true, monthKey: true },
    });
    const months: string[] = [];
    for (let k = minMonth; k <= maxMonth; k = shiftKey(k, 1)) months.push(k);

    // Full history (ascending) so each item's status at any month end can be replayed.
    const history = await this.prisma.studentClassSkillHistory.findMany({
      where: { skillId: { in: skillIds } },
      orderBy: { createdAt: 'asc' },
      select: {
        skillId: true,
        fromStatus: true,
        toStatus: true,
        createdAt: true,
      },
    });
    const currentStatus = new Map(skills.map((s) => [s.id, s.status]));
    const statusAt = (skillId: string, end: Date) => {
      if (end > now) return currentStatus.get(skillId) ?? 0;
      let st = 0;
      for (const h of history) {
        if (h.createdAt >= end) break;
        if (h.skillId === skillId) st = h.toStatus;
      }
      return st;
    };

    const result = months.map((monthKey) => {
      const { start, end } = monthRange(monthKey);
      const monthGoals = goals.filter((g) => g.monthKey === monthKey);
      const inMonth = history.filter(
        (h) => h.createdAt >= start && h.createdAt < end,
      );
      return {
        monthKey,
        goalsTotal: monthGoals.length,
        goalsAchieved: monthGoals.filter(
          (g) => statusAt(g.skillId, end) === MASTERED,
        ).length,
        updates: inMonth.length,
        newlyMastered: new Set(
          inMonth
            .filter((h) => h.toStatus === MASTERED && h.fromStatus !== MASTERED)
            .map((h) => h.skillId),
        ).size,
      };
    });
    return { minMonth, maxMonth, months: result };
  }

  // Creates the goals, or revives ones removed earlier this month.
  private async upsertGoals(
    rows: { id: string; studentClassId: string }[],
    monthKey: string,
    userId: string,
  ) {
    const existing = await this.prisma.studentSkillGoal.findMany({
      where: { monthKey, skillId: { in: rows.map((r) => r.id) } },
      select: { id: true, skillId: true, removedAt: true },
    });
    const bySkill = new Map(existing.map((g) => [g.skillId, g]));
    const toCreate = rows.filter((r) => !bySkill.has(r.id));
    const toRevive = existing.filter((g) => g.removedAt);
    await this.prisma.$transaction([
      this.prisma.studentSkillGoal.createMany({
        data: toCreate.map((r) => ({
          skillId: r.id,
          studentClassId: r.studentClassId,
          monthKey,
          assignedById: userId,
        })),
        skipDuplicates: true,
      }),
      ...toRevive.map((g) =>
        this.prisma.studentSkillGoal.update({
          where: { id: g.id },
          data: {
            removedAt: null,
            removedById: null,
            assignedAt: new Date(),
            assignedById: userId,
          },
        }),
      ),
    ]);
    return { assigned: toCreate.length + toRevive.length };
  }

  async assign(
    studentClassId: string,
    user: AuthUser,
    monthKey: string,
    skillIds: string[],
  ) {
    monthRange(monthKey);
    const enrollment = await this.findEnrollment(studentClassId, user);
    if (!enrollment.isActive)
      throw new BadRequestException('This student is no longer in the class.');
    assertInBounds(
      monthKey,
      monthBounds(enrollment.class.createdAt, null, enrollment.enrolledAt),
    );
    const rows = await this.prisma.studentClassSkill.findMany({
      where: {
        id: { in: skillIds },
        studentClassId,
        ...LIVE_STUDENT_CLASS_SKILL_WHERE,
      },
      select: { id: true, studentClassId: true },
    });
    if (rows.length !== new Set(skillIds).size)
      throw new BadRequestException('Some items are not in this enrollment.');
    return this.upsertGoals(rows, monthKey, user.id);
  }

  // Same curriculum items as a goal for every active student of the class.
  async assignToClass(
    classId: string,
    user: AuthUser,
    monthKey: string,
    curriculumSkillIds: string[],
  ) {
    monthRange(monthKey);
    const cls = await assertClassAccess(this.prisma, user, classId);
    assertInBounds(monthKey, monthBounds(cls.createdAt, null));
    const rows = await this.prisma.studentClassSkill.findMany({
      where: {
        curriculumSkillId: { in: curriculumSkillIds },
        studentClass: { classId, isActive: true },
        ...LIVE_STUDENT_CLASS_SKILL_WHERE,
      },
      select: { id: true, studentClassId: true },
    });
    const result = await this.upsertGoals(rows, monthKey, user.id);
    return {
      ...result,
      students: new Set(rows.map((r) => r.studentClassId)).size,
    };
  }

  async remove(goalId: string, user: AuthUser) {
    await this.goalEnrollment(goalId, user);
    await this.prisma.studentSkillGoal.update({
      where: { id: goalId },
      data: { removedAt: new Date(), removedById: user.id },
    });
  }

  // Tracker list + 🎯 markers: the month's goals of every active student in a class.
  async classMonth(classId: string, user: AuthUser, monthKey: string) {
    const { end } = monthRange(monthKey);
    await assertClassAccess(this.prisma, user, classId);
    const goals = await this.prisma.studentSkillGoal.findMany({
      where: {
        monthKey,
        removedAt: null,
        skill: {
          studentClass: { classId, isActive: true },
          ...LIVE_STUDENT_CLASS_SKILL_WHERE,
        },
      },
      select: {
        studentClassId: true,
        skill: { select: { id: true, status: true, curriculumSkillId: true } },
      },
    });
    const endStatus = await this.statusAtMonthEnd(
      goals.map((g) => g.skill),
      end,
    );
    const byEnrollment: Record<
      string,
      { curriculumSkillIds: string[]; total: number; achieved: number }
    > = {};
    for (const g of goals) {
      const entry = (byEnrollment[g.studentClassId] ??= {
        curriculumSkillIds: [],
        total: 0,
        achieved: 0,
      });
      entry.curriculumSkillIds.push(g.skill.curriculumSkillId);
      entry.total += 1;
      if (endStatus.get(g.skill.id) === MASTERED) entry.achieved += 1;
    }
    return byEnrollment;
  }
}
