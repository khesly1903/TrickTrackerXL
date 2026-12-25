import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { cleanText } from '../common/utils/text.util';
import { BadgesService } from '../badges/badges.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import {
  CreateClassDto,
  ListClassesQueryDto,
  UpdateClassDto,
} from './dto/class.dto';

const PERSON = { id: true, name: true, surname: true } as const;

const CLASS_LIST_SELECT = {
  id: true,
  name: true,
  levelNumber: true,
  scheduleText: true,
  isActive: true,
  createdAt: true,
  curriculum: { select: { id: true, name: true, isActive: true } },
  instructors: { select: PERSON, orderBy: { name: 'asc' } },
  _count: { select: { studentClasses: { where: { isActive: true } } } },
} satisfies Prisma.ClassSelect;

type ClassListRow = Prisma.ClassGetPayload<{
  select: typeof CLASS_LIST_SELECT;
}>;

const toClass = ({ _count, ...c }: ClassListRow) => ({
  ...c,
  studentCount: _count.studentClasses,
});

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly badges: BadgesService,
  ) {}

  /** Admins see every class; instructors only their own active classes. */
  async list(user: AuthUser, query: ListClassesQueryDto) {
    const where: Prisma.ClassWhereInput =
      user.role === Role.ADMIN
        ? {
            academyId: user.academyId,
            ...(query.includeArchived ? {} : { isActive: true }),
          }
        : {
            academyId: user.academyId,
            isActive: true,
            instructors: { some: { userId: user.id, isActive: true } },
          };
    const rows = await this.prisma.class.findMany({
      where,
      orderBy: [
        { levelNumber: { sort: 'asc', nulls: 'last' } },
        { name: 'asc' },
      ],
      select: CLASS_LIST_SELECT,
    });
    return rows.map(toClass);
  }

  async get(user: AuthUser, id: string) {
    const row = await this.prisma.class.findFirst({
      where: { id, academyId: user.academyId },
      select: {
        ...CLASS_LIST_SELECT,
        instructors: {
          select: { ...PERSON, userId: true },
          orderBy: { name: 'asc' },
        },
        studentClasses: {
          where: { isActive: true },
          orderBy: [
            { student: { name: 'asc' } },
            { student: { surname: 'asc' } },
          ],
          select: {
            id: true,
            enrolledAt: true,
            student: { select: { ...PERSON, dob: true, isActive: true } },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Class not found.');
    if (
      user.role !== Role.ADMIN &&
      (!row.isActive || !row.instructors.some((i) => i.userId === user.id))
    ) {
      throw new ForbiddenException('You are not an instructor of this class.');
    }

    const { studentClasses, instructors, ...rest } = row;
    return {
      ...toClass(rest as ClassListRow),
      instructors: instructors.map(({ userId: _u, ...i }) => i),
      students: studentClasses.map((sc) => ({
        ...sc.student,
        studentClassId: sc.id,
        enrolledAt: sc.enrolledAt,
      })),
    };
  }

  async create(user: AuthUser, dto: CreateClassDto) {
    const instructorIds = await this.checkInstructors(
      user.academyId,
      dto.instructorIds,
    );
    const row = await this.prisma.class.create({
      data: {
        academyId: user.academyId,
        name: dto.name.trim(),
        levelNumber: dto.levelNumber ?? null,
        scheduleText: cleanText(dto.scheduleText),
        instructors: { connect: instructorIds.map((id) => ({ id })) },
      },
      select: { id: true },
    });
    return this.get(user, row.id);
  }

  async update(user: AuthUser, id: string, dto: UpdateClassDto) {
    await this.findOwned(user.academyId, id);
    const instructorIds =
      dto.instructorIds === undefined
        ? undefined
        : await this.checkInstructors(user.academyId, dto.instructorIds);
    await this.prisma.class.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        levelNumber: dto.levelNumber,
        scheduleText: cleanText(dto.scheduleText),
        isActive: dto.isActive,
        ...(instructorIds && {
          instructors: { set: instructorIds.map((i) => ({ id: i })) },
        }),
      },
    });
    return this.get(user, id);
  }

  /** Only for mistakes: a class that ever had students is archived instead. */
  async remove(academyId: string, id: string) {
    await this.findOwned(academyId, id);
    const enrollments = await this.prisma.studentClass.count({
      where: { classId: id },
    });
    if (enrollments > 0) {
      throw new ConflictException(
        'This class has student history. Archive it instead of deleting.',
      );
    }
    await this.prisma.class.delete({ where: { id } });
  }

  /** Adds students; a previously removed student comes back with their progress. */
  async enroll(user: AuthUser, classId: string, studentIds: string[]) {
    const cls = await this.findOwned(user.academyId, classId);
    if (!cls.isActive)
      throw new BadRequestException(
        'Restore the class before enrolling students.',
      );

    const ids = [...new Set(studentIds)];
    const found = await this.prisma.student.count({
      where: { id: { in: ids }, academyId: user.academyId, isActive: true },
    });
    if (found !== ids.length)
      throw new BadRequestException(
        'Some students were not found or are archived.',
      );

    await this.prisma.$transaction(async (tx) => {
      const enrollments = await Promise.all(
        ids.map((studentId) =>
          tx.studentClass.upsert({
            where: { studentId_classId: { studentId, classId } },
            create: { studentId, classId },
            update: { isActive: true },
            select: { id: true },
          }),
        ),
      );
      // Progress rows for every live curriculum item. Existing rows (a returning
      // student) are kept; items added while they were away are filled in.
      if (cls.curriculumId) {
        const skills = await tx.curriculumSkill.findMany({
          where: {
            archivedAt: null,
            stage: { curriculumId: cls.curriculumId, archivedAt: null },
          },
          select: { id: true },
        });
        await tx.studentClassSkill.createMany({
          data: enrollments.flatMap((e) =>
            skills.map((s) => ({
              studentClassId: e.id,
              curriculumSkillId: s.id,
            })),
          ),
          skipDuplicates: true,
        });
      }
    });
    // e.g. MIN_LEVEL badges can hold right after joining a higher-level class.
    for (const studentId of ids)
      this.badges.evaluateStudentSafe(studentId, user.academyId);
    return this.get(user, classId);
  }

  /** Deactivates the enrollment; skill progress stays for a later re-enroll. */
  async unenroll(academyId: string, classId: string, studentId: string) {
    await this.findOwned(academyId, classId);
    const { count } = await this.prisma.studentClass.updateMany({
      where: { classId, studentId, isActive: true },
      data: { isActive: false },
    });
    if (count === 0)
      throw new NotFoundException('Student is not in this class.');
  }

  private async findOwned(academyId: string, id: string) {
    const cls = await this.prisma.class.findFirst({
      where: { id, academyId },
      select: { id: true, isActive: true, curriculumId: true },
    });
    if (!cls) throw new NotFoundException('Class not found.');
    return cls;
  }

  private async checkInstructors(
    academyId: string,
    instructorIds: string[] = [],
  ) {
    const ids = [...new Set(instructorIds)];
    if (ids.length === 0) return ids;
    const found = await this.prisma.instructor.count({
      where: { id: { in: ids }, academyId, isActive: true },
    });
    if (found !== ids.length)
      throw new BadRequestException(
        'Some instructors were not found or are archived.',
      );
    return ids;
  }
}
