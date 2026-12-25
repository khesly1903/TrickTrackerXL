import { createHash } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  BadgeAudience,
  BadgeGoalType,
  BadgeKind,
  BadgeScope,
  Prisma,
  SkillType,
} from '@prisma/client';
import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/strategies/jwt.strategy';
import { CURRICULUM_TREE_INCLUDE } from '../common/utils/curriculum.util';
import { MASTERED } from '../common/utils/curriculum-locks.util';
import {
  BadgeGoalDto,
  CreateBadgeDto,
  ManualAwardDto,
  UpdateBadgeDto,
} from './dto/badge.dto';
import { definitionColor, stampAwardColors } from './certificate-color-sets';
import { recipientKey } from './badge-eval.util';
import { assertEnrollmentAccess } from '../common/utils/tracker-access.util';

// Ported from squadXL (keep in sync). TrickTracker: student badges only, with
// skill-based goals (no events / attendance / payments / instructor / parent
// badges, no MONTH scope, no monthly cron), no "monthly members only" rule, and
// classes instead of class locations.

const imageHash = (data: string) =>
  createHash('sha256').update(data).digest('hex');

// Which scopes and goals each audience may use.
const AUDIENCE_RULES: Record<
  BadgeAudience,
  { scopes: BadgeScope[]; goals: BadgeGoalType[] }
> = {
  STUDENT: {
    scopes: [BadgeScope.STAGE, BadgeScope.CLASS, BadgeScope.GLOBAL],
    goals: [
      BadgeGoalType.MASTERED_PERCENT,
      BadgeGoalType.SKILL_MASTERED,
      BadgeGoalType.MIN_LEVEL,
      BadgeGoalType.MEASUREMENT_AT_LEAST,
    ],
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

const AWARD_INCLUDE = {
  definition: {
    select: {
      id: true,
      name: true,
      description: true,
      kind: true,
      scope: true,
      icon: true,
      color: true,
      shape: true,
      ribbonText: true,
      difficulty: true,
      colorLevel: true,
      colorLabel: true,
      shine: true,
      showSeal: true,
      sealColor: true,
      sealRibbon: true,
      cornerStyle: true,
      cornerSize: true,
      cornerBandColor: true,
      showMedal: true,
      medalPosition: true,
      showDate: true,
      datePosition: true,
      showSignature: true,
      signaturePosition: true,
      signatureSplit: true,
      signature2Position: true,
      medalLogo: true,
    },
  },
  student: { select: { id: true, name: true, surname: true } },
} satisfies Prisma.BadgeAwardInclude;

// Per-recipient lists are short, so they carry the uploaded artwork too; the
// academy-wide admin list looks it up from the definitions instead.
const AWARD_INCLUDE_WITH_IMAGE = {
  ...AWARD_INCLUDE,
  definition: {
    select: {
      ...AWARD_INCLUDE.definition.select,
      imageData: true,
      sealImage: true,
    },
  },
} satisfies Prisma.BadgeAwardInclude;

// Student-side data one evaluation needs.
type EvalEnrollment = {
  id: string;
  enrolledAt: Date;
  classId: string;
  className: string;
  levelNumber: number | null;
  curriculumId: string | null;
  stages: {
    id: string;
    name: string;
    order: number;
    skills: { id: string; type: SkillType }[];
  }[];
  // curriculumSkillId → status + when it was (last) mastered
  progress: Map<
    string,
    { status: number; masteredAt: Date | null; bestValue: number | null }
  >;
};

type EvalContext = {
  key: string;
  // CLASS scope: items per stage, for "every stage ≥ X%" goals.
  stageItems?: { id: string; type: SkillType }[][];
  classId?: string;
  className?: string;
  stageId?: string;
  stageName?: string;
  levelNumber?: number | null;
  enrollments: EvalEnrollment[];
  items: { id: string; type: SkillType }[];
};

@Injectable()
export class BadgesService {
  private readonly logger = new Logger(BadgesService.name);

  constructor(private readonly prisma: DatabaseService) {}

  // ─── Definitions ──────────────────────────────────────────────────────────

  async findAll(academyId: string) {
    const defs = await this.prisma.badgeDefinition.findMany({
      where: { academyId },
      // Difficulty 0 (not set) goes after 1–5 — sorted below.
      orderBy: [{ isActive: 'desc' }, { difficulty: 'asc' }, { name: 'asc' }],
      include: {
        goals: true,
        curriculum: { select: { id: true, name: true } },
        _count: { select: { awards: { where: { revokedAt: null } } } },
      },
    });
    return defs
      .map(({ _count, ...d }) => ({ ...d, awardCount: _count.awards }))
      .sort(
        (a, b) =>
          Number(b.isActive) - Number(a.isActive) ||
          Number(a.difficulty === 0) - Number(b.difficulty === 0),
      );
  }

  async findOne(id: string, academyId: string) {
    const def = await this.prisma.badgeDefinition.findFirst({
      where: { id, academyId },
      include: {
        goals: true,
        curriculum: { select: { id: true, name: true } },
      },
    });
    if (!def) throw new NotFoundException('Badge not found.');
    return def;
  }

  async create(dto: CreateBadgeDto, academyId: string) {
    const curriculumId = await this.checkCurriculum(
      dto.curriculumId,
      academyId,
    );
    const audience = dto.audience ?? BadgeAudience.STUDENT;
    const goals = await this.normalizeGoals(
      dto.goals,
      audience,
      dto.scope,
      curriculumId,
      academyId,
    );
    this.checkCertificateLayout(dto);
    const created = await this.prisma.badgeDefinition.create({
      data: {
        academyId,
        audience,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        kind: dto.kind,
        scope: dto.scope,
        curriculumId,
        icon: dto.icon,
        difficulty: dto.difficulty ?? 0,
        colorSet: dto.colorSet ?? null,
        colorLevel: dto.colorLevel ?? null,
        ...definitionColor({
          kind: dto.kind ?? BadgeKind.BADGE,
          difficulty: dto.difficulty ?? 0,
          colorSet: dto.colorSet ?? null,
          colorLevel: dto.colorLevel ?? null,
          curriculumColorSet: await this.curriculumColorSet(curriculumId),
        }),
        ...this.designFields(dto),
        goals: { create: goals },
      },
    });
    return this.findOne(created.id, academyId);
  }

  async update(id: string, dto: UpdateBadgeDto, academyId: string) {
    const existing = await this.findOne(id, academyId);
    this.checkCertificateLayout(dto, existing);
    const scope = dto.scope ?? existing.scope;
    const audience = dto.audience ?? existing.audience;
    const curriculumId =
      dto.curriculumId !== undefined
        ? await this.checkCurriculum(dto.curriculumId, academyId)
        : existing.curriculumId;
    // Goals are re-validated whenever something they depend on changes.
    const goals =
      dto.goals ??
      (dto.scope !== undefined ||
      dto.curriculumId !== undefined ||
      dto.audience !== undefined
        ? existing.goals.map((g) => ({
            type: g.type,
            params: g.params as Record<string, unknown>,
          }))
        : undefined);
    const normalized = goals
      ? await this.normalizeGoals(
          goals,
          audience,
          scope,
          curriculumId,
          academyId,
        )
      : undefined;

    // Colour follows difficulty, or for certificates the colour-group level.
    const colorInputs = {
      kind: dto.kind ?? existing.kind,
      difficulty: dto.difficulty ?? existing.difficulty,
      colorSet: dto.colorSet !== undefined ? dto.colorSet : existing.colorSet,
      colorLevel:
        dto.colorLevel !== undefined ? dto.colorLevel : existing.colorLevel,
    };
    const colors = definitionColor({
      ...colorInputs,
      curriculumColorSet: await this.curriculumColorSet(curriculumId),
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.badgeDefinition.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.description !== undefined && {
            description: dto.description?.trim() || null,
          }),
          ...(dto.kind !== undefined && { kind: dto.kind }),
          ...(dto.audience !== undefined && { audience: dto.audience }),
          ...(dto.scope !== undefined && { scope: dto.scope }),
          ...(dto.curriculumId !== undefined && { curriculumId }),
          ...(dto.icon !== undefined && { icon: dto.icon }),
          ...this.designFields(dto),
          ...(dto.difficulty !== undefined && { difficulty: dto.difficulty }),
          colorSet: colorInputs.colorSet,
          colorLevel: colorInputs.colorLevel,
          ...colors,
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });
      if (normalized) {
        await tx.badgeGoal.deleteMany({ where: { definitionId: id } });
        await tx.badgeGoal.createMany({
          data: normalized.map((g) => ({ ...g, definitionId: id })),
        });
      }
    });
    return this.findOne(id, academyId);
  }

  // ── Uploaded artwork library ──

  /** Newest first, with how many badges use each picture. */
  async findImages(academyId: string) {
    const [images, defs] = await Promise.all([
      this.prisma.badgeImage.findMany({
        where: { academyId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.badgeDefinition.findMany({
        where: {
          academyId,
          OR: [{ imageData: { not: null } }, { sealImage: { not: null } }],
        },
        select: { imageData: true, sealImage: true },
      }),
    ]);
    const uses = new Map<string, number>();
    for (const d of defs) {
      // A badge using one picture as both artwork and seal counts once.
      const hashes = new Set(
        [d.imageData, d.sealImage]
          .filter((v): v is string => !!v)
          .map(imageHash),
      );
      for (const h of hashes) uses.set(h, (uses.get(h) ?? 0) + 1);
    }
    return images.map(({ hash, ...img }) => ({
      ...img,
      usedBy: uses.get(hash) ?? 0,
    }));
  }

  /** Adds a picture; the same one uploaded again returns the existing entry. */
  async addImage(imageData: string, academyId: string) {
    const hash = imageHash(imageData);
    const img = await this.prisma.badgeImage.upsert({
      where: { academyId_hash: { academyId, hash } },
      create: { academyId, imageData, hash },
      update: {},
      select: { id: true, imageData: true, createdAt: true },
    });
    return img;
  }

  /** Off the list only — badges using it keep their copy. */
  async removeImage(id: string, academyId: string) {
    const { count } = await this.prisma.badgeImage.deleteMany({
      where: { id, academyId },
    });
    if (!count) throw new NotFoundException('Image not found.');
  }

  async remove(id: string, academyId: string) {
    await this.findOne(id, academyId);
    const awards = await this.prisma.badgeAward.count({
      where: { definitionId: id },
    });
    if (awards > 0) {
      throw new ConflictException(
        'This badge has been awarded. Deactivate it instead.',
      );
    }
    await this.prisma.badgeDefinition.delete({ where: { id } });
  }

  /** Two printed items (medal, date, signature) can't share a slot. */
  private checkCertificateLayout(
    dto: UpdateBadgeDto,
    existing?: {
      showMedal: boolean;
      medalPosition: string | null;
      showDate: boolean;
      datePosition: string | null;
      showSignature: boolean;
      signaturePosition: string | null;
      signatureSplit: boolean;
      signature2Position: string | null;
      signer2Name: string | null;
      signer2Title: string | null;
    },
  ) {
    const pick = <T>(v: T | undefined, old: T | undefined, def: T) =>
      v !== undefined ? v : old !== undefined ? old : def;
    const items = [
      {
        show: pick(dto.showMedal, existing?.showMedal, true),
        slot: pick(dto.medalPosition, existing?.medalPosition, null),
        def: 'BOTTOM_CENTER',
      },
      {
        show: pick(dto.showDate, existing?.showDate, true),
        slot: pick(dto.datePosition, existing?.datePosition, null),
        def: 'BOTTOM_LEFT',
      },
      {
        show: pick(dto.showSignature, existing?.showSignature, true),
        slot: pick(dto.signaturePosition, existing?.signaturePosition, null),
        def: 'BOTTOM_RIGHT',
      },
    ];
    // Second signature gets its own place only with two signers, split on,
    // and the medal out of the bottom row (top or hidden).
    const medal = items[0];
    const hasSecond = !!(
      pick(dto.signer2Name, existing?.signer2Name, null)?.trim() ||
      pick(dto.signer2Title, existing?.signer2Title, null)?.trim()
    );
    const split =
      items[2].show &&
      hasSecond &&
      pick(dto.signatureSplit, existing?.signatureSplit, false) &&
      (!medal.show || (medal.slot ?? '').startsWith('TOP'));
    const signature2 = pick(
      dto.signature2Position,
      existing?.signature2Position,
      null,
    );
    const used = items.filter((i) => i.show).map((i) => i.slot || i.def);
    if (split && signature2) used.push(signature2);
    if (new Set(used).size !== used.length) {
      throw new BadRequestException(
        'Medal, date and signature must each have their own position.',
      );
    }
  }

  private designFields(dto: UpdateBadgeDto) {
    const opt = (v: string | null | undefined) =>
      v === undefined ? undefined : v?.trim() || null;
    return {
      ...(dto.shape !== undefined && { shape: dto.shape }),
      ...(dto.shine !== undefined && { shine: dto.shine }),
      ...(dto.showSeal !== undefined && { showSeal: dto.showSeal }),
      ...(dto.sealColor !== undefined && { sealColor: dto.sealColor || null }),
      ...(dto.sealRibbon !== undefined && { sealRibbon: dto.sealRibbon }),
      ...(dto.sealImage !== undefined && { sealImage: dto.sealImage || null }),
      ...(dto.cornerStyle !== undefined && {
        cornerStyle: dto.cornerStyle || null,
      }),
      ...(dto.cornerBandColor !== undefined && {
        cornerBandColor: dto.cornerBandColor || null,
      }),
      ...(dto.cornerSize !== undefined && {
        cornerSize: dto.cornerSize || null,
      }),
      ...(dto.showMedal !== undefined && { showMedal: dto.showMedal }),
      ...(dto.medalPosition !== undefined && {
        medalPosition: dto.medalPosition || null,
      }),
      ...(dto.showDate !== undefined && { showDate: dto.showDate }),
      ...(dto.datePosition !== undefined && {
        datePosition: dto.datePosition || null,
      }),
      ...(dto.showSignature !== undefined && {
        showSignature: dto.showSignature,
      }),
      ...(dto.signaturePosition !== undefined && {
        signaturePosition: dto.signaturePosition || null,
      }),
      ...(dto.signatureSplit !== undefined && {
        signatureSplit: dto.signatureSplit,
      }),
      ...(dto.medalLogo !== undefined && { medalLogo: dto.medalLogo || null }),
      ...(dto.signature2Position !== undefined && {
        signature2Position: dto.signature2Position || null,
      }),
      ...(dto.ribbonText !== undefined && { ribbonText: opt(dto.ribbonText) }),
      ...(dto.imageData !== undefined && { imageData: dto.imageData || null }),
      ...(dto.certificateText !== undefined && {
        certificateText: opt(dto.certificateText),
      }),
      ...(dto.signerName !== undefined && { signerName: opt(dto.signerName) }),
      ...(dto.signer2Name !== undefined && {
        signer2Name: opt(dto.signer2Name),
      }),
      ...(dto.signer2Title !== undefined && {
        signer2Title: opt(dto.signer2Title),
      }),
      ...(dto.signerTitle !== undefined && {
        signerTitle: opt(dto.signerTitle),
      }),
    };
  }

  // ─── Awards ───────────────────────────────────────────────────────────────

  findAwards(
    academyId: string,
    filter: {
      studentId?: string;
      definitionId?: string;
      includeRevoked?: boolean;
    },
  ) {
    const rk = filter.studentId
      ? recipientKey.student(filter.studentId)
      : undefined;
    return this.prisma.badgeAward.findMany({
      where: {
        academyId,
        ...(rk && { recipientKey: rk }),
        ...(filter.definitionId && { definitionId: filter.definitionId }),
        ...(!filter.includeRevoked && { revokedAt: null }),
      },
      orderBy: { awardedAt: 'desc' },
      include: rk ? AWARD_INCLUDE_WITH_IMAGE : AWARD_INCLUDE,
      take: 500,
    });
  }

  // Portal-facing: earned (not revoked) awards of one recipient ("student:<id>").
  findRecipientAwards(key: string) {
    return this.prisma.badgeAward.findMany({
      where: {
        recipientKey: key,
        revokedAt: null,
        definition: { isActive: true },
      },
      orderBy: { awardedAt: 'desc' },
      include: {
        definition: AWARD_INCLUDE_WITH_IMAGE.definition,
        student: AWARD_INCLUDE.student,
      },
    });
  }

  // Everything a printable certificate needs. `allowedRecipientKeys` = portal caller's
  // own keys (null for staff, who are scoped by academy only).
  async getCertificate(
    awardId: string,
    academyId: string,
    allowedRecipientKeys: string[] | null,
  ) {
    const award = await this.prisma.badgeAward.findFirst({
      where: {
        id: awardId,
        academyId,
        revokedAt: null,
        // Families / instructors don't see awards of deactivated badges anywhere.
        ...(allowedRecipientKeys && {
          recipientKey: { in: allowedRecipientKeys },
          definition: { isActive: true },
        }),
      },
      include: {
        ...AWARD_INCLUDE,
        definition: {
          select: {
            ...AWARD_INCLUDE_WITH_IMAGE.definition.select,
            certificateText: true,
            signerName: true,
            signerTitle: true,
            signer2Name: true,
            signer2Title: true,
          },
        },
      },
    });
    if (!award) throw new NotFoundException('Certificate not found.');
    const academy = await this.prisma.academy.findUnique({
      where: { id: academyId },
      select: { name: true, logoUrl: true, logoDarkUrl: true, createdAt: true },
    });
    const person = award.student;
    return {
      award,
      recipientName: person ? `${person.name} ${person.surname}`.trim() : '',
      academy,
    };
  }

  async awardManually(
    definitionId: string,
    dto: ManualAwardDto,
    user: AuthUser,
  ) {
    const academyId = user.academyId!;
    const def = await this.findOne(definitionId, academyId);
    const student = await this.prisma.student.findFirst({
      where: { id: dto.studentId, academyId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const ctx: Omit<EvalContext, 'enrollments' | 'items'> = { key: 'global' };
    if (def.scope !== BadgeScope.GLOBAL) {
      if (!dto.studentClassId)
        throw new BadRequestException('Pick the class enrollment.');
      const sc = await this.prisma.studentClass.findFirst({
        where: {
          id: dto.studentClassId,
          studentId: student.id,
          class: { academyId },
        },
        select: {
          class: {
            select: {
              id: true,
              name: true,
              levelNumber: true,
              curriculumId: true,
            },
          },
        },
      });
      if (!sc) throw new NotFoundException('Enrollment not found.');
      const cls = sc.class;
      if (def.curriculumId && cls.curriculumId !== def.curriculumId)
        throw new BadRequestException(
          "This class doesn't use the badge's curriculum.",
        );
      Object.assign(ctx, {
        key: `class:${cls.id}`,
        classId: cls.id,
        className: cls.name,
        levelNumber: cls.levelNumber,
      });
      if (def.scope === BadgeScope.STAGE) {
        const stage = dto.stageId
          ? await this.prisma.curriculumStage.findFirst({
              where: {
                id: dto.stageId,
                curriculumId: cls.curriculumId ?? '',
                archivedAt: null,
              },
              select: { id: true, name: true },
            })
          : null;
        if (!stage)
          throw new BadRequestException(
            "Pick a stage of the class's curriculum.",
          );
        Object.assign(ctx, {
          key: `stage:${stage.id}:class:${cls.id}`,
          stageId: stage.id,
          stageName: stage.name,
        });
      }
    }

    const existing = await this.prisma.badgeAward.findUnique({
      where: {
        definitionId_recipientKey_contextKey: {
          definitionId,
          recipientKey: recipientKey.student(student.id),
          contextKey: ctx.key,
        },
      },
    });
    if (existing && !existing.revokedAt)
      throw new ConflictException('Already awarded.');
    if (existing) {
      return this.prisma.badgeAward.update({
        where: { id: existing.id },
        data: {
          revokedAt: null,
          revokedById: null,
          awardedAt: new Date(),
          awardedById: user.id,
        },
        include: AWARD_INCLUDE,
      });
    }
    const created = await this.prisma.badgeAward.create({
      data: {
        academyId,
        definitionId,
        recipientKey: recipientKey.student(student.id),
        studentId: student.id,
        contextKey: ctx.key,
        classId: ctx.classId,
        className: ctx.className,
        stageId: ctx.stageId,
        stageName: ctx.stageName,
        levelNumber: ctx.levelNumber ?? null,
        awardedById: user.id,
      },
      include: AWARD_INCLUDE,
    });
    await stampAwardColors(this.prisma);
    return {
      ...created,
      ...(await this.prisma.badgeAward.findUniqueOrThrow({
        where: { id: created.id },
        select: { color: true, colorLabel: true },
      })),
    };
  }

  async setRevoked(awardId: string, revoked: boolean, user: AuthUser) {
    const award = await this.prisma.badgeAward.findFirst({
      where: { id: awardId, academyId: user.academyId! },
    });
    if (!award) throw new NotFoundException('Award not found.');
    return this.prisma.badgeAward.update({
      where: { id: awardId },
      data: revoked
        ? { revokedAt: new Date(), revokedById: user.id }
        : { revokedAt: null, revokedById: null },
      include: AWARD_INCLUDE,
    });
  }

  // ─── Evaluation ───────────────────────────────────────────────────────────

  // Fire-and-forget from activity hooks: a badge failure must never break the
  // skill update / enrollment / attendance that triggered it.
  evaluateStudentSafe(studentId: string | null | undefined, academyId: string) {
    if (!studentId) return;
    this.evaluateStudent(studentId, academyId).catch((err: Error) =>
      this.logger.error(
        `badge evaluation failed (student=${studentId}): ${err.message}`,
      ),
    );
  }

  // Tracker "you earned a badge" check: evaluates now (waiting, unlike
  // evaluateStudentSafe) and returns what the student earned since `since`. A
  // since-window rather than "created by this call" so awards the background
  // evaluation beat us to still show up. `instructorAwards` stays empty here
  // (no instructor badges) so squadXL's BadgeEarnedDialog works unchanged.
  async recentAwardsForStudent(
    studentClassId: string,
    since: Date,
    user: AuthUser,
  ) {
    const { studentId } = await assertEnrollmentAccess(
      this.prisma,
      user,
      studentClassId,
    );
    await this.evaluateStudent(studentId, user.academyId);
    const studentAwards = await this.prisma.badgeAward.findMany({
      where: {
        academyId: user.academyId,
        recipientKey: recipientKey.student(studentId),
        awardedAt: { gte: since },
        revokedAt: null,
      },
      include: AWARD_INCLUDE_WITH_IMAGE,
      orderBy: { awardedAt: 'asc' },
    });
    return { studentAwards, instructorAwards: [] };
  }

  // Awards every active student badge whose goals now all hold (every goal must
  // hold). No retroactive scan: this only runs from hooks (tracker update, enroll).
  async evaluateStudent(studentId: string, academyId: string) {
    const defs = await this.prisma.badgeDefinition.findMany({
      where: { academyId, isActive: true, audience: BadgeAudience.STUDENT },
      include: { goals: true },
    });
    const usable = defs.filter((d) => d.goals.length > 0);
    if (!usable.length) return [];

    const enrollments = await this.loadEnrollments(studentId, academyId);
    if (!enrollments.length) return [];

    const taken = new Set(
      (
        await this.prisma.badgeAward.findMany({
          where: {
            recipientKey: recipientKey.student(studentId),
            definitionId: { in: usable.map((d) => d.id) },
          },
          select: { definitionId: true, contextKey: true },
        })
      ).map((a) => `${a.definitionId}|${a.contextKey}`),
    );

    const toCreate: Prisma.BadgeAwardCreateManyInput[] = [];
    for (const def of usable) {
      for (const ctx of this.contextsFor(def, enrollments)) {
        if (taken.has(`${def.id}|${ctx.key}`)) continue;
        const metrics: Record<string, unknown> = {};
        const ok = def.goals.every((g) =>
          this.goalHolds(
            g.type,
            g.params as Record<string, number | string | boolean>,
            ctx,
            metrics,
          ),
        );
        if (!ok) continue;
        taken.add(`${def.id}|${ctx.key}`);
        toCreate.push({
          academyId,
          definitionId: def.id,
          recipientKey: recipientKey.student(studentId),
          studentId,
          contextKey: ctx.key,
          classId: ctx.classId,
          className: ctx.className,
          stageId: ctx.stageId,
          stageName: ctx.stageName,
          levelNumber: ctx.levelNumber ?? null,
          metrics: metrics as Prisma.InputJsonValue,
        });
      }
    }
    if (!toCreate.length) return [];
    await this.prisma.badgeAward.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
    await stampAwardColors(this.prisma);
    return toCreate;
  }

  private async loadEnrollments(
    studentId: string,
    academyId: string,
  ): Promise<EvalEnrollment[]> {
    const rows = await this.prisma.studentClass.findMany({
      where: {
        studentId,
        isActive: true,
        class: { academyId, isActive: true },
      },
      select: {
        id: true,
        enrolledAt: true,
        class: {
          select: {
            id: true,
            name: true,
            levelNumber: true,
            curriculumId: true,
            curriculum: { include: CURRICULUM_TREE_INCLUDE },
          },
        },
        studentClassSkills: {
          select: {
            curriculumSkillId: true,
            status: true,
            achievedAt: true,
            bestValue: true,
            history: {
              where: { toStatus: { gte: MASTERED } },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true },
            },
          },
        },
      },
    });
    return rows.map((r) => {
      const cls = r.class;
      return {
        id: r.id,
        enrolledAt: r.enrolledAt,
        classId: cls.id,
        className: cls.name,
        levelNumber: cls.levelNumber,
        curriculumId: cls.curriculumId,
        stages: (cls.curriculum?.stages ?? []).map((st) => ({
          id: st.id,
          name: st.name,
          order: st.order,
          skills: st.skills.map((sk) => ({ id: sk.id, type: sk.type })),
        })),
        progress: new Map(
          r.studentClassSkills.map((s) => [
            s.curriculumSkillId,
            {
              status: s.status,
              masteredAt: s.achievedAt ?? s.history[0]?.createdAt ?? null,
              bestValue: s.bestValue,
            },
          ]),
        ),
      };
    });
  }

  private contextsFor(
    def: { scope: BadgeScope; curriculumId: string | null },
    enrollments: EvalEnrollment[],
  ): EvalContext[] {
    if (def.scope === BadgeScope.GLOBAL) {
      // A curriculum on a one-time badge limits which classes count.
      const pool = def.curriculumId
        ? enrollments.filter((e) => e.curriculumId === def.curriculumId)
        : enrollments;
      if (!pool.length) return [];
      return [
        {
          key: 'global',
          enrollments: pool,
          items: pool.flatMap((e) => e.stages.flatMap((s) => s.skills)),
        },
      ];
    }
    const matching = enrollments.filter(
      (e) =>
        e.curriculumId &&
        (!def.curriculumId || def.curriculumId === e.curriculumId),
    );
    if (def.scope === BadgeScope.CLASS) {
      return matching.map((e) => ({
        key: `class:${e.classId}`,
        classId: e.classId,
        className: e.className,
        levelNumber: e.levelNumber,
        enrollments: [e],
        items: e.stages.flatMap((s) => s.skills),
        stageItems: e.stages.map((s) => s.skills),
      }));
    }
    return matching.flatMap((e) =>
      e.stages.map((st) => ({
        key: `stage:${st.id}:class:${e.classId}`,
        classId: e.classId,
        className: e.className,
        stageId: st.id,
        stageName: st.name,
        levelNumber: e.levelNumber,
        enrollments: [e],
        items: st.skills,
      })),
    );
  }

  private goalHolds(
    type: BadgeGoalType,
    params: Record<string, number | string | boolean>,
    ctx: EvalContext,
    metrics: Record<string, unknown>,
  ): boolean {
    switch (type) {
      case BadgeGoalType.MASTERED_PERCENT: {
        const itemType = params.itemType as string;
        const withinDays = Number(params.withinDays) || 0;
        const percentOf = (pool: { id: string; type: SkillType }[]) => {
          const items = pool.filter(
            (i) => itemType === 'ALL' || i.type === itemType,
          );
          if (!items.length) return null;
          let mastered = 0;
          for (const item of items) {
            const hit = ctx.enrollments.some((e) => {
              const p = e.progress.get(item.id);
              if (!p || p.status < MASTERED) return false;
              return (
                !withinDays ||
                (!!p.masteredAt &&
                  p.masteredAt.getTime() <=
                    e.enrolledAt.getTime() + withinDays * DAY_MS)
              );
            });
            if (hit) mastered += 1;
          }
          return (mastered / items.length) * 100;
        };
        const target = Number(params.percent);
        if (params.perStage && ctx.stageItems) {
          // Every stage that has matching items must reach the target on its own.
          const pcts = ctx.stageItems
            .map(percentOf)
            .filter((p): p is number => p !== null);
          metrics.lowestStagePercent = pcts.length
            ? Math.round(Math.min(...pcts))
            : null;
          return pcts.length > 0 && pcts.every((p) => p >= target);
        }
        const pct = percentOf(ctx.items);
        metrics.masteredPercent = pct === null ? null : Math.round(pct);
        return pct !== null && pct >= target;
      }
      case BadgeGoalType.SKILL_MASTERED: {
        const ok = ctx.enrollments.some(
          (e) =>
            (e.progress.get(String(params.skillId))?.status ?? 0) >= MASTERED,
        );
        metrics.skillMastered = ok;
        return ok;
      }
      case BadgeGoalType.MIN_LEVEL: {
        const levels = ctx.enrollments
          .map((e) => e.levelNumber)
          .filter((l): l is number => l != null);
        const best = levels.length ? Math.max(...levels) : null;
        metrics.level = best;
        return best != null && best >= Number(params.level);
      }
      case BadgeGoalType.MEASUREMENT_AT_LEAST: {
        const values = ctx.enrollments
          .map((e) => e.progress.get(String(params.skillId))?.bestValue)
          .filter((v): v is number => v != null);
        const best = values.length ? Math.max(...values) : null;
        metrics.bestValue = best;
        return best != null && best >= Number(params.value);
      }
      default:
        return false;
    }
  }

  // ─── Validation ───────────────────────────────────────────────────────────

  private async curriculumColorSet(curriculumId: string | null) {
    if (!curriculumId) return null;
    const c = await this.prisma.curriculum.findUnique({
      where: { id: curriculumId },
      select: { certificateColorSet: true },
    });
    return c?.certificateColorSet ?? null;
  }

  private async checkCurriculum(
    curriculumId: string | null | undefined,
    academyId: string,
  ) {
    if (!curriculumId) return null;
    const c = await this.prisma.curriculum.findFirst({
      where: { id: curriculumId, academyId },
      select: { id: true },
    });
    if (!c) throw new BadRequestException('Curriculum not found.');
    return c.id;
  }

  private async normalizeGoals(
    goals: BadgeGoalDto[],
    audience: BadgeAudience,
    scope: BadgeScope,
    curriculumId: string | null,
    academyId: string,
  ): Promise<{ type: BadgeGoalType; params: Prisma.InputJsonValue }[]> {
    if (!goals.length) throw new BadRequestException('Add at least one goal.');
    const rules = AUDIENCE_RULES[audience];
    if (!rules.scopes.includes(scope))
      throw new BadRequestException(
        'Badges are earned per stage, per class or once.',
      );
    for (const g of goals) {
      if (!rules.goals.includes(g.type))
        throw new BadRequestException(
          `That goal isn't available for ${audience.toLowerCase()} badges.`,
        );
    }
    const int = (v: unknown, min: number, max: number, label: string) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max)
        throw new BadRequestException(
          `${label} must be a whole number ${min}–${max}.`,
        );
      return n;
    };
    const out: { type: BadgeGoalType; params: Prisma.InputJsonValue }[] = [];
    for (const g of goals) {
      const p = g.params ?? {};
      switch (g.type) {
        case BadgeGoalType.MASTERED_PERCENT: {
          if (scope === BadgeScope.GLOBAL)
            throw new BadRequestException(
              'A mastery % goal needs a Stage or Class badge.',
            );
          const itemType = (p.itemType as string) ?? 'ALL';
          if (!['ALL', 'SKILL', 'TRICK'].includes(itemType))
            throw new BadRequestException(
              'itemType must be ALL, SKILL or TRICK.',
            );
          out.push({
            type: g.type,
            params: {
              percent: int(p.percent, 1, 100, 'Percent'),
              itemType,
              ...(scope === BadgeScope.CLASS &&
                p.perStage === true && { perStage: true }),
              ...(p.withinDays != null &&
                p.withinDays !== '' && {
                  withinDays: int(p.withinDays, 1, 3650, 'Days'),
                }),
            },
          });
          break;
        }
        case BadgeGoalType.SKILL_MASTERED: {
          const skill = await this.prisma.curriculumSkill.findFirst({
            where: {
              id: typeof p.skillId === 'string' ? p.skillId : '',
              archivedAt: null,
              stage: {
                archivedAt: null,
                curriculum: {
                  academyId,
                  ...(curriculumId && { id: curriculumId }),
                },
              },
            },
            select: { id: true },
          });
          if (!skill)
            throw new BadRequestException(
              curriculumId
                ? "Pick a skill from the badge's curriculum."
                : 'Pick a skill.',
            );
          out.push({ type: g.type, params: { skillId: skill.id } });
          break;
        }
        case BadgeGoalType.MIN_LEVEL:
          out.push({
            type: g.type,
            params: { level: int(p.level, 1, 20, 'Level') },
          });
          break;
        case BadgeGoalType.MEASUREMENT_AT_LEAST: {
          const skill = await this.prisma.curriculumSkill.findFirst({
            where: {
              id: typeof p.skillId === 'string' ? p.skillId : '',
              archivedAt: null,
              measureUnit: { not: null },
              stage: {
                archivedAt: null,
                curriculum: {
                  academyId,
                  ...(curriculumId && { id: curriculumId }),
                },
              },
            },
            select: { id: true },
          });
          if (!skill) throw new BadRequestException('Pick a measured item.');
          const value = Number(p.value);
          if (!Number.isFinite(value) || value <= 0 || value > 100000)
            throw new BadRequestException(
              'Target value must be a positive number.',
            );
          out.push({ type: g.type, params: { skillId: skill.id, value } });
          break;
        }
        default:
          throw new BadRequestException('Unknown goal type.');
      }
    }
    return out;
  }
}
