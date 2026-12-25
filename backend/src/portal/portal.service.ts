import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import {
  CURRICULUM_TREE_INCLUDE,
  LIVE_STUDENT_CLASS_SKILL_WHERE,
} from '../common/utils/curriculum.util';
import { BadgesService } from '../badges/badges.service';
import { recipientKey } from '../badges/badge-eval.util';

// Student portal (read only). Everything is pinned to the caller's own Student
// profile (Student.userId = token user) inside their academy.

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly badges: BadgesService,
  ) {}

  private async myStudent(user: AuthUser) {
    const student = await this.prisma.student.findFirst({
      where: { userId: user.id, academyId: user.academyId, isActive: true },
      select: { id: true, name: true, surname: true },
    });
    if (!student) throw new NotFoundException('Student profile not found.');
    return student;
  }

  /** My active classes with their curriculum tree and my progress rows. */
  async getStudentPortal(user: AuthUser) {
    const student = await this.myStudent(user);
    const studentClasses = await this.prisma.studentClass.findMany({
      where: {
        studentId: student.id,
        isActive: true,
        class: { isActive: true },
      },
      orderBy: { class: { name: 'asc' } },
      select: {
        id: true,
        isActive: true,
        enrolledAt: true,
        class: {
          select: {
            id: true,
            name: true,
            levelNumber: true,
            scheduleText: true,
            instructors: {
              where: { isActive: true },
              select: { id: true, name: true, surname: true },
            },
            curriculum: { include: CURRICULUM_TREE_INCLUDE },
          },
        },
        studentClassSkills: {
          where: LIVE_STUDENT_CLASS_SKILL_WHERE,
          select: {
            id: true,
            curriculumSkillId: true,
            status: true,
            note: true,
            bestValue: true,
            bestValueAt: true,
            achievedAt: true,
            updatedAt: true,
          },
        },
      },
    });
    return { ...student, studentClasses };
  }

  /** Change history of one of my progress rows; actor is a plain name. */
  async getMySkillHistory(user: AuthUser, skillId: string) {
    const student = await this.myStudent(user);
    const skill = await this.prisma.studentClassSkill.findFirst({
      where: { id: skillId, studentClass: { studentId: student.id } },
      select: { id: true },
    });
    if (!skill) throw new NotFoundException('Skill not found.');
    const rows = await this.prisma.studentClassSkillHistory.findMany({
      where: { skillId },
      orderBy: { createdAt: 'desc' },
      include: { updatedBy: { select: { firstName: true, lastName: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      fromStatus: r.fromStatus,
      toStatus: r.toStatus,
      note: r.note,
      value: r.value,
      createdAt: r.createdAt,
      actor: r.updatedBy
        ? `${r.updatedBy.firstName} ${r.updatedBy.lastName}`.trim()
        : 'System',
    }));
  }

  /** My earned (not revoked) awards of active badges. */
  async getMyBadges(user: AuthUser) {
    const student = await this.myStudent(user);
    const awards = await this.badges.findRecipientAwards(
      recipientKey.student(student.id),
    );
    return awards.filter((a) => a.academyId === user.academyId);
  }

  /** Printable certificate — only for one of my own awards. */
  async getMyCertificate(user: AuthUser, awardId: string) {
    const student = await this.myStudent(user);
    return this.badges.getCertificate(awardId, user.academyId, [
      recipientKey.student(student.id),
    ]);
  }
}
