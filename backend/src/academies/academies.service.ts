import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { UpdateAcademyDto } from './dto/update-academy.dto';

const ACADEMY_SELECT = {
  id: true,
  name: true,
  logoUrl: true,
  logoDarkUrl: true,
  timezone: true,
  createdAt: true,
} as const;

@Injectable()
export class AcademiesService {
  constructor(private readonly prisma: DatabaseService) {}

  async getMine(academyId: string) {
    const academy = await this.prisma.academy.findUnique({
      where: { id: academyId },
      select: ACADEMY_SELECT,
    });
    if (!academy) throw new NotFoundException('Academy not found.');
    return academy;
  }

  updateMine(academyId: string, dto: UpdateAcademyDto) {
    return this.prisma.academy.update({
      where: { id: academyId },
      data: { ...dto, name: dto.name?.trim() },
      select: ACADEMY_SELECT,
    });
  }
}
