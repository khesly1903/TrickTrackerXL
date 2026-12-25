import type { DatabaseService } from '../../database/database.service';

/** User ids → "First Last" for attribution in history / goal timelines. */
export async function resolveActorNames(
  prisma: DatabaseService,
  userIds: (string | null | undefined)[],
): Promise<Map<string, { name: string }>> {
  const ids = [...new Set(userIds.filter((id): id is string => !!id))];
  if (ids.length === 0) return new Map();
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, firstName: true, lastName: true },
  });
  return new Map(
    users.map((u) => [u.id, { name: `${u.firstName} ${u.lastName}`.trim() }]),
  );
}

/**
 * squadXL's tracker UI reads `updatedBy.name / surname` (an Instructor there);
 * here updatedBy is a User, so map its first/last name to that shape.
 */
export const UPDATED_BY_SELECT = {
  select: { id: true, firstName: true, lastName: true },
} as const;

export function toUpdatedBy(
  u: { id: string; firstName: string; lastName: string } | null,
) {
  return u ? { id: u.id, name: u.firstName, surname: u.lastName } : null;
}
