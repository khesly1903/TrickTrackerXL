import type { Prisma, PrismaClient } from '@prisma/client';

type Db =
  | Pick<PrismaClient, 'curriculumSkill' | 'curriculumSkillPrerequisite'>
  | Prisma.TransactionClient;

// "Link in order": inside each stage, every live item requires the one before it
// (Mastered). With `replace`, the links pointing INTO the affected stages' items are
// deleted first (all links of the curriculum when no stage is given), so the result
// is exactly the written order. Without it existing edges are kept and a link that
// would close a loop is skipped. Run it inside a transaction when replacing.
export async function linkStagesInOrder(
  db: Db,
  curriculumId: string,
  stageIds?: string[],
  replace = false,
): Promise<{ created: number; skipped: number; removed: number }> {
  let removed = 0;
  if (replace) {
    ({ count: removed } = await db.curriculumSkillPrerequisite.deleteMany({
      where: {
        skill: {
          stage: { curriculumId, ...(stageIds && { id: { in: stageIds } }) },
        },
      },
    }));
  }
  const skills = await db.curriculumSkill.findMany({
    where: {
      archivedAt: null,
      stage: {
        curriculumId,
        archivedAt: null,
        ...(stageIds && { id: { in: stageIds } }),
      },
    },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, stageId: true },
  });
  const edges = await db.curriculumSkillPrerequisite.findMany({
    where: { skill: { stage: { curriculumId } } },
    select: { skillId: true, requiresSkillId: true },
  });
  const requires = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!requires.has(e.skillId)) requires.set(e.skillId, new Set());
    requires.get(e.skillId)!.add(e.requiresSkillId);
  }
  // Does `from` (transitively) require `target`?
  const dependsOn = (from: string, target: string) => {
    const seen = new Set<string>();
    const stack = [from];
    while (stack.length) {
      const cur = stack.pop()!;
      if (cur === target) return true;
      if (seen.has(cur)) continue;
      seen.add(cur);
      stack.push(...(requires.get(cur) ?? []));
    }
    return false;
  };

  const data: {
    skillId: string;
    requiresSkillId: string;
    requiredStatus: number;
  }[] = [];
  let skipped = 0;
  const byStage = new Map<string, string[]>();
  for (const s of skills)
    byStage.set(s.stageId, [...(byStage.get(s.stageId) ?? []), s.id]);
  for (const ids of byStage.values()) {
    for (let i = 1; i < ids.length; i++) {
      const [prev, cur] = [ids[i - 1], ids[i]];
      if (requires.get(cur)?.has(prev)) continue;
      if (dependsOn(prev, cur)) {
        skipped += 1;
        continue;
      }
      data.push({ skillId: cur, requiresSkillId: prev, requiredStatus: 3 });
      if (!requires.has(cur)) requires.set(cur, new Set());
      requires.get(cur)!.add(prev);
    }
  }
  if (data.length)
    await db.curriculumSkillPrerequisite.createMany({
      data,
      skipDuplicates: true,
    });
  return { created: data.length, skipped, removed };
}
