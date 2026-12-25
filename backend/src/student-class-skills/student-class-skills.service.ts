import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UpdateStudentClassSkillDto } from './dto/update-student-class-skill.dto';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { LIVE_STUDENT_CLASS_SKILL_WHERE } from '../common/utils/curriculum.util';
import {
  assertEnrollmentAccess,
  trackableClassWhere,
} from '../common/utils/tracker-access.util';
import {
  achievedAtFor,
  assertSkillUpdateAllowed,
  measurementPatch,
  statusWithAutoMaster,
} from '../common/utils/curriculum-locks.util';
import { BadgesService } from '../badges/badges.service';
import {
  UPDATED_BY_SELECT,
  toUpdatedBy,
} from '../common/utils/actor-display.util';

// Ported from squadXL (keep in sync). Differences: no package lock, no activity
// log, updatedBy = the calling User, and instructors only reach classes they teach.

// Progress rows are reached by id from the client — always pin them to what the
// caller may track (academy + instructor's own classes).
const trackable = (user: AuthUser) => ({
  studentClass: { class: trackableClassWhere(user) },
});

@Injectable()
export class StudentClassSkillsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly badges: BadgesService,
  ) {}

  /** Re-sync: add rows for live curriculum items the enrollment is missing. */
  async populateForEnrollment(studentClassId: string, user: AuthUser) {
    await assertEnrollmentAccess(this.prisma, user, studentClassId);
    const enrollment = await this.prisma.studentClass.findUniqueOrThrow({
      where: { id: studentClassId },
      select: { class: { select: { curriculumId: true } } },
    });
    const curriculumId = enrollment.class.curriculumId;
    const skills = curriculumId
      ? await this.prisma.curriculumSkill.findMany({
          where: {
            archivedAt: null,
            stage: { curriculumId, archivedAt: null },
          },
          select: { id: true },
        })
      : [];
    if (skills.length === 0) {
      return { message: 'No skills found in this class curriculum.', count: 0 };
    }
    const result = await this.prisma.studentClassSkill.createMany({
      data: skills.map((s) => ({ studentClassId, curriculumSkillId: s.id })),
      skipDuplicates: true,
    });
    return {
      message: `${result.count} skills populated for student.`,
      count: result.count,
    };
  }

  /** All live skills and their status for one enrollment, in curriculum order. */
  async findAllByEnrollment(studentClassId: string, user: AuthUser) {
    await assertEnrollmentAccess(this.prisma, user, studentClassId);
    const rows = await this.prisma.studentClassSkill.findMany({
      where: { studentClassId, ...LIVE_STUDENT_CLASS_SKILL_WHERE },
      include: {
        curriculumSkill: { include: { stage: true } },
        updatedBy: UPDATED_BY_SELECT,
      },
      orderBy: [
        { curriculumSkill: { stage: { order: 'asc' } } },
        { curriculumSkill: { order: 'asc' } },
      ],
    });
    return rows.map((r) => ({ ...r, updatedBy: toUpdatedBy(r.updatedBy) }));
  }

  async findOne(id: string, user: AuthUser) {
    const record = await this.prisma.studentClassSkill.findFirst({
      where: { id, ...trackable(user) },
      include: {
        curriculumSkill: { include: { stage: true } },
        studentClass: { include: { student: true } },
      },
    });
    if (!record)
      throw new NotFoundException('Student class skill record not found.');
    return record;
  }

  /**
   * Updates status, note and / or a measurement. Every update — including an
   * auto-master from a measured target — appends a history row.
   */
  async update(id: string, dto: UpdateStudentClassSkillDto, user: AuthUser) {
    const existing = await this.findOne(id, user);
    await assertSkillUpdateAllowed(this.prisma, existing.id, dto.status);
    const status = await statusWithAutoMaster(
      this.prisma,
      existing.id,
      existing.status,
      dto.status,
      dto.value,
      existing.curriculumSkill.targetValue,
    );

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.studentClassSkill.update({
        where: { id: existing.id },
        data: {
          ...(status !== undefined && {
            status,
            achievedAt: achievedAtFor(
              existing.status,
              status,
              existing.achievedAt,
            ),
          }),
          ...(dto.note !== undefined && { note: dto.note }),
          ...measurementPatch(
            existing.curriculumSkill.measureUnit,
            existing,
            dto.value,
          ),
          updatedById: user.id,
        },
        include: {
          curriculumSkill: { include: { stage: true } },
          updatedBy: UPDATED_BY_SELECT,
        },
      });
      await tx.studentClassSkillHistory.create({
        data: {
          skillId: existing.id,
          fromStatus: status !== undefined ? existing.status : null,
          toStatus: row.status,
          note: dto.note ?? null,
          value: dto.value ?? null,
          updatedById: user.id,
        },
      });
      return row;
    });
    this.badges.evaluateStudentSafe(
      existing.studentClass.studentId,
      user.academyId,
    );
    return { ...updated, updatedBy: toUpdatedBy(updated.updatedBy) };
  }

  /** Evaluate now and return what the student earned since `since` (tracker celebration). */
  badgeCheck(studentClassId: string, since: Date, user: AuthUser) {
    return this.badges.recentAwardsForStudent(studentClassId, since, user);
  }

  async findHistory(id: string, user: AuthUser) {
    await this.findOne(id, user);
    const rows = await this.prisma.studentClassSkillHistory.findMany({
      where: { skillId: id },
      orderBy: { createdAt: 'desc' },
      include: { updatedBy: UPDATED_BY_SELECT },
    });
    return rows.map((r) => ({ ...r, updatedBy: toUpdatedBy(r.updatedBy) }));
  }
}
