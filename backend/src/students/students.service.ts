import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import { PortalLoginsService } from '../portal-logins/portal-logins.service';
import { cleanText } from '../common/utils/text.util';
import {
  CreateStudentDto,
  ListStudentsQueryDto,
  UpdateStudentDto,
} from './dto/student.dto';
import { CreateStudentLoginDto } from '../portal-logins/dto/portal-login.dto';

const STUDENT_SELECT = {
  id: true,
  name: true,
  surname: true,
  dob: true,
  isActive: true,
  phone: true,
  email: true,
  guardianName: true,
  guardianPhone: true,
  notes: true,
  createdAt: true,
  user: { select: { username: true, lastLoginAt: true } },
  studentClasses: {
    where: { isActive: true },
    orderBy: { class: { name: 'asc' } },
    select: {
      id: true,
      enrolledAt: true,
      class: {
        select: { id: true, name: true, levelNumber: true, isActive: true },
      },
    },
  },
} satisfies Prisma.StudentSelect;

type StudentRow = Prisma.StudentGetPayload<{ select: typeof STUDENT_SELECT }>;

function toStudent({ user, studentClasses, ...s }: StudentRow) {
  return {
    ...s,
    login: user,
    classes: studentClasses.map((sc) => ({
      ...sc.class,
      studentClassId: sc.id,
      enrolledAt: sc.enrolledAt,
    })),
  };
}

function profileData(dto: UpdateStudentDto) {
  return {
    name: dto.name?.trim(),
    surname: dto.surname?.trim(),
    dob: dto.dob === undefined ? undefined : dto.dob ? new Date(dto.dob) : null,
    phone: cleanText(dto.phone),
    email: cleanText(dto.email),
    guardianName: cleanText(dto.guardianName),
    guardianPhone: cleanText(dto.guardianPhone),
    notes: cleanText(dto.notes),
  };
}

@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly logins: PortalLoginsService,
  ) {}

  async list(academyId: string, query: ListStudentsQueryDto) {
    const words = (query.search ?? '').trim().split(/\s+/).filter(Boolean);
    const rows = await this.prisma.student.findMany({
      where: {
        academyId,
        ...(query.includeArchived ? {} : { isActive: true }),
        // Every word must match the name or surname ("ada lov" finds Ada Lovelace).
        AND: words.map((w) => ({
          OR: [
            { name: { contains: w, mode: 'insensitive' as const } },
            { surname: { contains: w, mode: 'insensitive' as const } },
          ],
        })),
      },
      orderBy: [{ name: 'asc' }, { surname: 'asc' }],
      select: STUDENT_SELECT,
    });
    return rows.map(toStudent);
  }

  async get(academyId: string, id: string) {
    const row = await this.prisma.student.findFirst({
      where: { id, academyId },
      select: STUDENT_SELECT,
    });
    if (!row) throw new NotFoundException('Student not found.');
    return toStudent(row);
  }

  async create(academyId: string, dto: CreateStudentDto) {
    const row = await this.prisma.student.create({
      data: {
        academyId,
        ...profileData(dto),
        name: dto.name.trim(),
        surname: dto.surname.trim(),
      },
      select: STUDENT_SELECT,
    });
    return toStudent(row);
  }

  async update(academyId: string, id: string, dto: UpdateStudentDto) {
    const current = await this.findOwned(academyId, id);
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.student.update({
        where: { id },
        data: { ...profileData(dto), isActive: dto.isActive },
        select: { ...STUDENT_SELECT, userId: true },
      });
      if (dto.isActive !== undefined && dto.isActive !== current.isActive) {
        await this.logins.setActive(tx, current.userId, dto.isActive);
      }
      if (dto.name !== undefined || dto.surname !== undefined) {
        await this.logins.syncName(
          tx,
          current.userId,
          updated.name,
          updated.surname,
        );
      }
      return updated;
    });
    const { userId: _u, ...rest } = row;
    return toStudent(rest);
  }

  /** Only for mistakes: a student who was ever enrolled is archived instead. */
  async remove(academyId: string, id: string) {
    const student = await this.findOwned(academyId, id);
    const enrollments = await this.prisma.studentClass.count({
      where: { studentId: id },
    });
    if (enrollments > 0) {
      throw new ConflictException(
        'This student has class history. Archive them instead of deleting.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.student.delete({ where: { id } });
      if (student.userId)
        await tx.user.delete({ where: { id: student.userId } });
    });
  }

  async createLogin(academyId: string, id: string, dto: CreateStudentLoginDto) {
    const student = await this.findOwned(academyId, id);
    if (student.userId)
      throw new ConflictException('This student already has a login.');
    if (!student.isActive)
      throw new BadRequestException('Restore the student first.');
    await this.prisma.$transaction(async (tx) => {
      const user = await this.logins.create(tx, {
        academyId,
        role: Role.STUDENT,
        username: dto.username,
        password: dto.password,
        firstName: student.name,
        lastName: student.surname,
      });
      await tx.student.update({ where: { id }, data: { userId: user.id } });
    });
    return this.get(academyId, id);
  }

  async resetPassword(academyId: string, id: string, password: string) {
    const student = await this.findOwned(academyId, id);
    if (!student.userId)
      throw new NotFoundException('This student has no login.');
    await this.logins.setPassword(student.userId, password);
  }

  async removeLogin(academyId: string, id: string) {
    const student = await this.findOwned(academyId, id);
    if (!student.userId)
      throw new NotFoundException('This student has no login.');
    await this.logins.remove(student.userId);
    return this.get(academyId, id);
  }

  private async findOwned(academyId: string, id: string) {
    const student = await this.prisma.student.findFirst({
      where: { id, academyId },
      select: {
        id: true,
        userId: true,
        isActive: true,
        name: true,
        surname: true,
      },
    });
    if (!student) throw new NotFoundException('Student not found.');
    return student;
  }
}
