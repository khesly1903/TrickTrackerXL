import { NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import type { DatabaseService } from '../../database/database.service';
import type { AuthUser } from '../../auth/strategies/jwt.strategy';

/**
 * Which classes a user may track: admins every class of their academy,
 * instructors only active classes they teach. Every tracker / goal query is
 * pinned through this (never by a client-sent id alone).
 */
export function trackableClassWhere(user: AuthUser): Prisma.ClassWhereInput {
  return user.role === Role.ADMIN
    ? { academyId: user.academyId }
    : {
        academyId: user.academyId,
        isActive: true,
        instructors: { some: { userId: user.id, isActive: true } },
      };
}

export async function assertClassAccess(
  prisma: DatabaseService,
  user: AuthUser,
  classId: string,
) {
  const cls = await prisma.class.findFirst({
    where: { id: classId, ...trackableClassWhere(user) },
    select: { id: true, name: true, curriculumId: true, createdAt: true },
  });
  if (!cls) throw new NotFoundException('Class not found.');
  return cls;
}

/**
 * Admins / instructors: enrollments of classes they may track. Students: only
 * their own enrollments (read paths — write routes are role-guarded to staff).
 */
export async function assertEnrollmentAccess(
  prisma: DatabaseService,
  user: AuthUser,
  studentClassId: string,
) {
  const enrollment = await prisma.studentClass.findFirst({
    where:
      user.role === Role.STUDENT
        ? {
            id: studentClassId,
            student: { userId: user.id, isActive: true },
            class: { academyId: user.academyId },
          }
        : { id: studentClassId, class: trackableClassWhere(user) },
    select: {
      id: true,
      isActive: true,
      enrolledAt: true,
      classId: true,
      studentId: true,
      student: { select: { name: true, surname: true } },
      class: { select: { name: true, createdAt: true } },
    },
  });
  if (!enrollment) throw new NotFoundException('Enrollment not found.');
  return enrollment;
}
