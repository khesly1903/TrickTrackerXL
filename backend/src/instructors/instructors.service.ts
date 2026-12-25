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
  CreateInstructorDto,
  ListInstructorsQueryDto,
  UpdateInstructorDto,
} from './dto/instructor.dto';
import { CreateInstructorLoginDto } from '../portal-logins/dto/portal-login.dto';

const INSTRUCTOR_SELECT = {
  id: true,
  name: true,
  surname: true,
  phone: true,
  email: true,
  isActive: true,
  createdAt: true,
  user: { select: { email: true, lastLoginAt: true } },
  classes: {
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, levelNumber: true },
  },
} satisfies Prisma.InstructorSelect;

type InstructorRow = Prisma.InstructorGetPayload<{
  select: typeof INSTRUCTOR_SELECT;
}>;

const toInstructor = ({ user, ...i }: InstructorRow) => ({ ...i, login: user });

@Injectable()
export class InstructorsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly logins: PortalLoginsService,
  ) {}

  async list(academyId: string, query: ListInstructorsQueryDto) {
    const rows = await this.prisma.instructor.findMany({
      where: {
        academyId,
        ...(query.includeArchived ? {} : { isActive: true }),
      },
      orderBy: [{ name: 'asc' }, { surname: 'asc' }],
      select: INSTRUCTOR_SELECT,
    });
    return rows.map(toInstructor);
  }

  async get(academyId: string, id: string) {
    const row = await this.prisma.instructor.findFirst({
      where: { id, academyId },
      select: INSTRUCTOR_SELECT,
    });
    if (!row) throw new NotFoundException('Instructor not found.');
    return toInstructor(row);
  }

  async create(academyId: string, dto: CreateInstructorDto) {
    const row = await this.prisma.instructor.create({
      data: {
        academyId,
        name: dto.name.trim(),
        surname: dto.surname.trim(),
        phone: cleanText(dto.phone),
        email: cleanText(dto.email),
      },
      select: INSTRUCTOR_SELECT,
    });
    return toInstructor(row);
  }

  async update(academyId: string, id: string, dto: UpdateInstructorDto) {
    const current = await this.findOwned(academyId, id);
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.instructor.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          surname: dto.surname?.trim(),
          phone: cleanText(dto.phone),
          email: cleanText(dto.email),
          isActive: dto.isActive,
        },
        select: INSTRUCTOR_SELECT,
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
    return toInstructor(row);
  }

  /** Only for mistakes: an instructor who ever had a class is archived instead. */
  async remove(academyId: string, id: string) {
    const instructor = await this.findOwned(academyId, id);
    const classes = await this.prisma.class.count({
      where: { instructors: { some: { id } } },
    });
    if (classes > 0) {
      throw new ConflictException(
        'This instructor is assigned to classes. Remove them from the classes or archive them instead.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.instructor.delete({ where: { id } });
      if (instructor.userId)
        await tx.user.delete({ where: { id: instructor.userId } });
    });
  }

  async createLogin(
    academyId: string,
    id: string,
    dto: CreateInstructorLoginDto,
  ) {
    const instructor = await this.findOwned(academyId, id);
    if (instructor.userId)
      throw new ConflictException('This instructor already has a login.');
    if (!instructor.isActive)
      throw new BadRequestException('Restore the instructor first.');
    await this.prisma.$transaction(async (tx) => {
      const user = await this.logins.create(tx, {
        academyId,
        role: Role.INSTRUCTOR,
        email: dto.email,
        password: dto.password,
        firstName: instructor.name,
        lastName: instructor.surname,
      });
      await tx.instructor.update({ where: { id }, data: { userId: user.id } });
    });
    return this.get(academyId, id);
  }

  async resetPassword(academyId: string, id: string, password: string) {
    const instructor = await this.findOwned(academyId, id);
    if (!instructor.userId)
      throw new NotFoundException('This instructor has no login.');
    await this.logins.setPassword(instructor.userId, password);
  }

  async removeLogin(academyId: string, id: string) {
    const instructor = await this.findOwned(academyId, id);
    if (!instructor.userId)
      throw new NotFoundException('This instructor has no login.');
    await this.logins.remove(instructor.userId);
    return this.get(academyId, id);
  }

  private async findOwned(academyId: string, id: string) {
    const instructor = await this.prisma.instructor.findFirst({
      where: { id, academyId },
      select: {
        id: true,
        userId: true,
        isActive: true,
        name: true,
        surname: true,
      },
    });
    if (!instructor) throw new NotFoundException('Instructor not found.');
    return instructor;
  }
}
