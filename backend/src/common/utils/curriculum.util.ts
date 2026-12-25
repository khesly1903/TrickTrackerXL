import { Prisma } from '@prisma/client';

// Archived stages/skills keep their students' progress + history but drop out of
// every live view (tracker, portal, stats, enrollment population).
export const LIVE_CURRICULUM_SKILL_WHERE = {
  archivedAt: null,
  stage: { archivedAt: null },
} satisfies Prisma.CurriculumSkillWhereInput;

export const LIVE_STUDENT_CLASS_SKILL_WHERE = {
  curriculumSkill: LIVE_CURRICULUM_SKILL_WHERE,
} satisfies Prisma.StudentClassSkillWhereInput;

// Curriculum tree as the frontend renders it: live stages → live skills, in order.
export const CURRICULUM_TREE_INCLUDE = {
  stages: {
    where: { archivedAt: null },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    include: {
      skills: {
        where: { archivedAt: null },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        include: {
          // Edges to archived items no longer gate anything.
          prerequisites: {
            where: { requiresSkill: LIVE_CURRICULUM_SKILL_WHERE },
            select: { id: true, requiresSkillId: true, requiredStatus: true },
          },
        },
      },
    },
  },
} satisfies Prisma.CurriculumInclude;
