import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BadgeKind, Prisma } from '@prisma/client';
import { definitionColor } from '../badges/certificate-color-sets';
import { DatabaseService } from '../database/database.service';
import { CURRICULUM_TREE_INCLUDE } from '../common/utils/curriculum.util';
import { linkStagesInOrder } from '../common/utils/curriculum-chain.util';
import {
  CreateCurriculumDto,
  CreateCurriculumSkillItemDto,
  CreateCurriculumStageDto,
  UpdateCurriculumDto,
  UpdateCurriculumSkillDto,
  UpdateCurriculumStageDto,
} from './dto/curriculum.dto';

type Tx = Prisma.TransactionClient;

// A progress row "has progress" once someone moved it off 0 or left history on it.
// Stages/skills with progress are archived on delete; without, they're removed.
const HAS_PROGRESS_WHERE = {
  OR: [{ status: { gt: 0 } }, { history: { some: {} } }],
} satisfies Prisma.StudentClassSkillWhereInput;

@Injectable()
export class CurriculaService {
  constructor(private readonly prisma: DatabaseService) {}

  // ─── Curricula ────────────────────────────────────────────────────────────

  async findAll(academyId: string, includeInactive = false) {
    const curricula = await this.prisma.curriculum.findMany({
      where: { academyId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: { name: 'asc' },
      include: {
        ...CURRICULUM_TREE_INCLUDE,
        classes: {
          select: {
            id: true,
            name: true,
            isActive: true,
            levelNumber: true,
          },
          orderBy: { name: 'asc' },
        },
      },
    });
    return curricula.map((c) => this.withCounts(c));
  }

  /**
   * Live items across all curricula (inactive ones too — still earlier work), with the
   * stage's position so "Stage 2" matches across curricula.
   */
  async itemLibrary(academyId: string) {
    const stages = await this.prisma.curriculumStage.findMany({
      where: { archivedAt: null, curriculum: { academyId } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        curriculumId: true,
        curriculum: { select: { name: true } },
        skills: {
          where: { archivedAt: null },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          select: {
            name: true,
            type: true,
            description: true,
            measureUnit: true,
            targetValue: true,
          },
        },
      },
    });
    const counters = new Map<string, number>();
    return stages.flatMap((st) => {
      const stageNumber = (counters.get(st.curriculumId) ?? 0) + 1;
      counters.set(st.curriculumId, stageNumber);
      return st.skills.map((sk) => ({
        ...sk,
        curriculumId: st.curriculumId,
        curriculumName: st.curriculum.name,
        stageId: st.id,
        stageName: st.name,
        stageNumber,
      }));
    });
  }

  async findOne(id: string, academyId: string) {
    const curriculum = await this.prisma.curriculum.findFirst({
      where: { id, academyId },
      include: {
        ...CURRICULUM_TREE_INCLUDE,
        classes: {
          select: {
            id: true,
            name: true,
            isActive: true,
            levelNumber: true,
          },
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!curriculum) throw new NotFoundException('Curriculum not found.');
    return this.withCounts(curriculum);
  }

  async create(dto: CreateCurriculumDto, academyId: string) {
    await this.assertCurriculumNameFree(academyId, dto.name);
    const created = await this.prisma.curriculum.create({
      data: { ...dto, academyId },
    });
    return this.findOne(created.id, academyId);
  }

  async update(id: string, dto: UpdateCurriculumDto, academyId: string) {
    await this.findOne(id, academyId);
    if (dto.name) await this.assertCurriculumNameFree(academyId, dto.name, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.curriculum.update({ where: { id }, data: dto });
      if (dto.certificateColorSet !== undefined)
        await this.recolorCertificates(tx, id, dto.certificateColorSet);
    });
    return this.findOne(id, academyId);
  }

  // A new colour group recolours the curriculum's certificates; levels the group
  // doesn't have fall back to the difficulty colour until a new level is picked.
  // Awards already given keep their stamped colour.
  private async recolorCertificates(
    tx: Prisma.TransactionClient,
    curriculumId: string,
    colorSet: string | null,
  ) {
    const defs = await tx.badgeDefinition.findMany({
      where: { curriculumId, kind: BadgeKind.CERTIFICATE },
      select: {
        id: true,
        kind: true,
        difficulty: true,
        colorSet: true,
        colorLevel: true,
      },
    });
    for (const d of defs)
      await tx.badgeDefinition.update({
        where: { id: d.id },
        data: definitionColor({ ...d, curriculumColorSet: colorSet }),
      });
  }

  async remove(id: string, academyId: string) {
    const curriculum = await this.findOne(id, academyId);
    if (curriculum.classes.length > 0) {
      throw new ConflictException(
        'This curriculum is linked to classes. Deactivate it instead, or relink those classes first.',
      );
    }
    await this.prisma.curriculum.delete({ where: { id } });
  }

  // ─── Stages ───────────────────────────────────────────────────────────────

  async addStage(
    curriculumId: string,
    dto: CreateCurriculumStageDto,
    academyId: string,
  ) {
    await this.findOne(curriculumId, academyId);
    await this.assertStageNameFree(curriculumId, dto.name);
    const last = await this.prisma.curriculumStage.aggregate({
      where: { curriculumId, archivedAt: null },
      _max: { order: true },
    });
    await this.prisma.curriculumStage.create({
      data: {
        curriculumId,
        name: dto.name,
        description: dto.description,
        order: (last._max.order ?? -1) + 1,
      },
    });
    return this.findOne(curriculumId, academyId);
  }

  async updateStage(
    stageId: string,
    dto: UpdateCurriculumStageDto,
    academyId: string,
  ) {
    const stage = await this.findStage(stageId, academyId);
    if (dto.name)
      await this.assertStageNameFree(stage.curriculumId, dto.name, stageId);
    await this.prisma.curriculumStage.update({
      where: { id: stageId },
      data: dto,
    });
    return this.findOne(stage.curriculumId, academyId);
  }

  async stageImpact(stageId: string, academyId: string) {
    await this.findStage(stageId, academyId);
    return this.impactFor({ stageId });
  }

  async removeStage(stageId: string, academyId: string) {
    const stage = await this.findStage(stageId, academyId);
    const { progressCount } = await this.impactFor({ stageId });
    const archived = progressCount > 0;
    if (archived) {
      await this.prisma.curriculumStage.update({
        where: { id: stageId },
        data: { archivedAt: new Date() },
      });
    } else {
      await this.prisma.curriculumStage.delete({ where: { id: stageId } });
    }
    return {
      archived,
      curriculum: await this.findOne(stage.curriculumId, academyId),
    };
  }

  async reorderStages(curriculumId: string, ids: string[], academyId: string) {
    const curriculum = await this.findOne(curriculumId, academyId);
    // Prerequisites may never point to a later stage — refuse an order that would.
    const newIndex = new Map(ids.map((id, i) => [id, i]));
    const stageOf = new Map(
      curriculum.stages.flatMap((st) =>
        st.skills.map(
          (sk) => [sk.id, { stageId: st.id, name: sk.name }] as const,
        ),
      ),
    );
    for (const st of curriculum.stages) {
      for (const sk of st.skills) {
        for (const pre of sk.prerequisites) {
          const req = stageOf.get(pre.requiresSkillId);
          if (
            req &&
            (newIndex.get(req.stageId) ?? 0) > (newIndex.get(st.id) ?? 0)
          ) {
            throw new BadRequestException(
              `"${sk.name}" requires "${req.name}", which would end up in a later stage. Remove that prerequisite first.`,
            );
          }
        }
      }
    }
    await this.applyOrder(
      ids,
      await this.prisma.curriculumStage.findMany({
        where: { curriculumId, archivedAt: null },
        select: { id: true, order: true },
      }),
      (tx, id, order) =>
        tx.curriculumStage.update({ where: { id }, data: { order } }),
    );
    return this.findOne(curriculumId, academyId);
  }

  // ─── Skills ───────────────────────────────────────────────────────────────

  async addSkills(
    stageId: string,
    items: CreateCurriculumSkillItemDto[],
    academyId: string,
  ) {
    const stage = await this.findStage(stageId, academyId);
    const existing = await this.prisma.curriculumSkill.findMany({
      where: { stageId, archivedAt: null },
      select: { id: true, name: true, order: true },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    const taken = new Set(existing.map((s) => s.name.trim().toLowerCase()));
    const fresh: CreateCurriculumSkillItemDto[] = [];
    for (const item of items) {
      const key = item.name.trim().toLowerCase();
      if (taken.has(key)) continue;
      taken.add(key);
      fresh.push(item);
    }
    let order = Math.max(-1, ...existing.map((s) => s.order)) + 1;

    let propagatedToEnrollments = 0;
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.curriculumSkill.createManyAndReturn({
        data: fresh.map((s) => ({
          stageId,
          name: s.name.trim(),
          type: s.type,
          description: s.description,
          measureUnit: s.measureUnit ?? null,
          targetValue: s.measureUnit ? (s.targetValue ?? null) : null,
          order: order++,
        })),
        select: { id: true, order: true },
      });
      // Linear curriculum: each item requires the one written before it (Mastered).
      await linkStagesInOrder(tx, stage.curriculumId, [stageId], true);
      // Every active enrollment of every linked class picks the new items up
      // straight away, so the tracker shows them without re-enrolling.
      const enrollments = await tx.studentClass.findMany({
        where: {
          isActive: true,
          class: { curriculumId: stage.curriculumId },
        },
        select: { id: true },
      });
      if (created.length && enrollments.length) {
        await tx.studentClassSkill.createMany({
          data: enrollments.flatMap((e) =>
            created.map((s) => ({
              studentClassId: e.id,
              curriculumSkillId: s.id,
            })),
          ),
          skipDuplicates: true,
        });
        propagatedToEnrollments = enrollments.length;
      }
    });

    return {
      addedCount: fresh.length,
      skippedCount: items.length - fresh.length,
      propagatedToEnrollments,
      curriculum: await this.findOne(stage.curriculumId, academyId),
    };
  }

  async updateSkill(
    skillId: string,
    dto: UpdateCurriculumSkillDto,
    academyId: string,
  ) {
    const skill = await this.findSkill(skillId, academyId);
    if (dto.name) {
      const name = dto.name.trim();
      const dup = await this.prisma.curriculumSkill.findFirst({
        where: {
          stageId: skill.stageId,
          archivedAt: null,
          id: { not: skillId },
          name: { equals: name, mode: 'insensitive' },
        },
      });
      if (dup)
        throw new ConflictException(`"${name}" already exists in this stage.`);
      dto.name = name;
    }
    // A target only means something on a measured item.
    const measured =
      dto.measureUnit !== undefined ? dto.measureUnit : skill.measureUnit;
    if (!measured) dto.targetValue = null;
    await this.prisma.curriculumSkill.update({
      where: { id: skillId },
      data: dto,
    });
    return this.findOne(skill.stage.curriculumId, academyId);
  }

  async skillImpact(skillId: string, academyId: string) {
    await this.findSkill(skillId, academyId);
    return this.impactFor({ id: skillId });
  }

  async removeSkill(skillId: string, academyId: string) {
    const skill = await this.findSkill(skillId, academyId);
    const { progressCount } = await this.impactFor({ id: skillId });
    const archived = progressCount > 0;
    await this.prisma.$transaction(async (tx) => {
      if (archived) {
        await tx.curriculumSkill.update({
          where: { id: skillId },
          data: { archivedAt: new Date() },
        });
      } else {
        await tx.curriculumSkill.delete({ where: { id: skillId } });
      }
      // Re-chain the stage so the item after it now requires the one before it.
      await linkStagesInOrder(
        tx,
        skill.stage.curriculumId,
        [skill.stageId],
        true,
      );
    });
    return {
      archived,
      curriculum: await this.findOne(skill.stage.curriculumId, academyId),
    };
  }

  async reorderSkills(stageId: string, ids: string[], academyId: string) {
    const stage = await this.findStage(stageId, academyId);
    await this.applyOrder(
      ids,
      await this.prisma.curriculumSkill.findMany({
        where: { stageId, archivedAt: null },
        select: { id: true, order: true },
      }),
      (tx, id, order) =>
        tx.curriculumSkill.update({ where: { id }, data: { order } }),
      // Prerequisites follow the written order, so the new order re-chains the stage.
      (tx) => linkStagesInOrder(tx, stage.curriculumId, [stageId], true),
    );
    return this.findOne(stage.curriculumId, academyId);
  }

  // ─── Class ↔ curriculum link ─────────────────────────────────────────────

  async classCurriculumImpact(classId: string, academyId: string) {
    const cls = await this.findClass(classId, academyId);
    const [activeEnrollmentCount, progressCount, studentsWithProgress] =
      await Promise.all([
        this.prisma.studentClass.count({
          where: { isActive: true, classId },
        }),
        this.prisma.studentClassSkill.count({
          where: {
            studentClass: { classId },
            ...HAS_PROGRESS_WHERE,
          },
        }),
        this.prisma.studentClass.count({
          where: {
            classId,
            studentClassSkills: { some: HAS_PROGRESS_WHERE },
          },
        }),
      ]);
    return {
      curriculumId: cls.curriculumId,
      activeEnrollmentCount,
      progressCount,
      studentsWithProgress,
    };
  }

  // First link just populates enrollments. Replacing (or unlinking) an existing
  // curriculum deletes every skill-progress row + its history for this class,
  // then seeds the new curriculum for active enrollments — all in one transaction.
  async setClassCurriculum(
    classId: string,
    curriculumId: string | null,
    academyId: string,
  ) {
    const cls = await this.findClass(classId, academyId);
    if (cls.curriculumId === curriculumId) return { wipedRows: 0 };
    const next = curriculumId
      ? await this.prisma.curriculum.findFirst({
          where: { id: curriculumId, academyId },
        })
      : null;
    if (curriculumId && !next)
      throw new NotFoundException('Curriculum not found.');
    if (next && !next.isActive)
      throw new BadRequestException('This curriculum is inactive.');

    const wipedRows = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.studentClassSkill.deleteMany({
        where: { studentClass: { classId } },
      });
      await tx.class.update({ where: { id: classId }, data: { curriculumId } });
      if (curriculumId)
        await this.seedClassEnrollments(tx, classId, curriculumId);
      return count;
    });

    return { wipedRows };
  }

  private async seedClassEnrollments(
    tx: Tx,
    classId: string,
    curriculumId: string,
  ) {
    const [skills, enrollments] = await Promise.all([
      tx.curriculumSkill.findMany({
        where: { archivedAt: null, stage: { curriculumId, archivedAt: null } },
        select: { id: true },
      }),
      tx.studentClass.findMany({
        where: { isActive: true, classId },
        select: { id: true },
      }),
    ]);
    if (!skills.length || !enrollments.length) return;
    await tx.studentClassSkill.createMany({
      data: enrollments.flatMap((e) =>
        skills.map((s) => ({ studentClassId: e.id, curriculumSkillId: s.id })),
      ),
      skipDuplicates: true,
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private withCounts<
    T extends {
      stages: { skills: { type: string }[] }[];
    },
  >(c: T) {
    const all = c.stages.flatMap((s) => s.skills);
    return {
      ...c,
      stageCount: c.stages.length,
      skillCount: all.filter((s) => s.type === 'SKILL').length,
      trickCount: all.filter((s) => s.type === 'TRICK').length,
    };
  }

  private async impactFor(skillWhere: Prisma.CurriculumSkillWhereInput) {
    const [studentRecordCount, progressCount] = await Promise.all([
      this.prisma.studentClassSkill.count({
        where: { curriculumSkill: skillWhere },
      }),
      this.prisma.studentClassSkill.count({
        where: { curriculumSkill: skillWhere, ...HAS_PROGRESS_WHERE },
      }),
    ]);
    return { studentRecordCount, progressCount };
  }

  private async applyOrder(
    ids: string[],
    current: { id: string; order: number }[],
    write: (tx: Tx, id: string, order: number) => Promise<unknown>,
    after?: (tx: Tx) => Promise<unknown>,
  ) {
    const currentIds = new Set(current.map((c) => c.id));
    if (
      ids.length !== currentIds.size ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => currentIds.has(id))
    ) {
      throw new BadRequestException('Order must list every item exactly once.');
    }
    // Only rows whose position changed are written (an arrow move touches two).
    const orderOf = new Map(current.map((c) => [c.id, c.order]));
    const changed = ids
      .map((id, order) => ({ id, order }))
      .filter(({ id, order }) => orderOf.get(id) !== order);
    if (!changed.length) return;
    await this.prisma.$transaction(async (tx) => {
      for (const { id, order } of changed) await write(tx, id, order);
      await after?.(tx);
    });
  }

  private async findStage(stageId: string, academyId: string) {
    const stage = await this.prisma.curriculumStage.findFirst({
      where: { id: stageId, archivedAt: null, curriculum: { academyId } },
      include: { curriculum: { select: { name: true } } },
    });
    if (!stage) throw new NotFoundException('Stage not found.');
    return stage;
  }

  private async findSkill(skillId: string, academyId: string) {
    const skill = await this.prisma.curriculumSkill.findFirst({
      where: {
        id: skillId,
        archivedAt: null,
        stage: { archivedAt: null, curriculum: { academyId } },
      },
      include: {
        stage: { include: { curriculum: { select: { name: true } } } },
      },
    });
    if (!skill) throw new NotFoundException('Skill not found.');
    return skill;
  }

  private async findClass(classId: string, academyId: string) {
    const cls = await this.prisma.class.findFirst({
      where: { id: classId, academyId },
      include: { curriculum: { select: { name: true } } },
    });
    if (!cls) throw new NotFoundException('Class not found.');
    return cls;
  }

  private async assertCurriculumNameFree(
    academyId: string,
    name: string,
    exceptId?: string,
  ) {
    const dup = await this.prisma.curriculum.findFirst({
      where: {
        academyId,
        name: { equals: name.trim(), mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    if (dup)
      throw new ConflictException(`Curriculum "${name}" already exists.`);
  }

  private async assertStageNameFree(
    curriculumId: string,
    name: string,
    exceptId?: string,
  ) {
    const dup = await this.prisma.curriculumStage.findFirst({
      where: {
        curriculumId,
        archivedAt: null,
        name: { equals: name.trim(), mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    if (dup)
      throw new ConflictException(
        `Stage "${name}" already exists in this curriculum.`,
      );
  }
}
