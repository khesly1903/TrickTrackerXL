import { BadgeKind } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { difficultyColor } from './badge-difficulty';

/**
 * Certificate colour groups. A curriculum picks one group (certificates without a
 * curriculum pick their own); each certificate then picks a level of it. Levels run
 * lowest → highest. Mirrored in frontend `components/badges/certificateColorSets.ts`.
 */
export interface CertificateColorLevel {
  label: string;
  color: string;
}

export const CERTIFICATE_COLOR_SETS: Record<
  string,
  { name: string; levels: CertificateColorLevel[] }
> = {
  SOCCER: {
    name: 'Soccer',
    levels: [
      { label: 'Novice', color: '#C6C7C5' },
      { label: 'Advanced Beginner', color: '#FFFFFF' },
      { label: 'Competent', color: '#FCE852' },
      { label: 'Proficient', color: '#FBB005' },
      { label: 'Expert', color: '#F4820C' },
    ],
  },
  GENERIC: {
    name: 'Generic ribbons',
    levels: [
      { label: '5th Place', color: '#007917' },
      { label: '4th Place', color: '#F4A200' },
      { label: '3rd Place', color: '#EFECE8' },
      { label: '2nd Place', color: '#A60606' },
      { label: '1st Place', color: '#092EA1' },
    ],
  },
  GYMNASTICS_1: {
    name: 'Gymnastics 1',
    levels: [
      { label: 'Award 1 (Red)', color: '#E21D23' },
      { label: 'Award 2 (Orange)', color: '#F26F1A' },
      { label: 'Award 3 (Yellow)', color: '#F8C714' },
      { label: 'Award 4 (Green)', color: '#109C38' },
      { label: 'Award 5 (Blue)', color: '#243E95' },
      { label: 'Award 6 (Purple)', color: '#89288E' },
      { label: 'Award 7 (Magenta)', color: '#DF2489' },
    ],
  },
  GYMNASTICS_2: {
    name: 'Gymnastics 2',
    levels: [
      { label: 'Bronze', color: '#CD7F32' },
      { label: 'Silver', color: '#C0C0C0' },
      { label: 'Gold', color: '#FFD700' },
      { label: 'Platinum', color: '#E5E4E2' },
      { label: 'Sapphire', color: '#0F52BA' },
      { label: 'Diamond', color: '#B9F2FF' },
    ],
  },
  KARATE: {
    name: 'Karate belts',
    levels: [
      { label: 'White Belt', color: '#F8F9FA' },
      { label: 'Yellow Belt', color: '#FACC15' },
      { label: 'Orange Belt', color: '#F97316' },
      { label: 'Red Belt', color: '#DC2626' },
      { label: 'Green Belt', color: '#16A34A' },
      { label: 'Blue Belt', color: '#1557C0' },
      { label: 'Purple Belt', color: '#8B1FA9' },
      { label: 'Brown Belt', color: '#7A4B2A' },
      { label: 'Black Belt', color: '#181818' },
    ],
  },
};

export const CERTIFICATE_COLOR_SET_KEYS = Object.keys(CERTIFICATE_COLOR_SETS);

/** Level (1-based) of a group, or null when the group or level doesn't exist. */
export const certificateLevel = (
  setKey: string | null | undefined,
  level: number | null | undefined,
): CertificateColorLevel | null =>
  (setKey && level && CERTIFICATE_COLOR_SETS[setKey]?.levels[level - 1]) ||
  null;

/**
 * Display colour + level name of a definition. Certificates with a valid group level
 * take its colour; everything else keeps the difficulty colour.
 */
export const definitionColor = (def: {
  kind: BadgeKind;
  difficulty: number;
  colorLevel: number | null;
  colorSet: string | null;
  curriculumColorSet: string | null;
}) => {
  const level =
    def.kind === BadgeKind.CERTIFICATE
      ? certificateLevel(def.curriculumColorSet ?? def.colorSet, def.colorLevel)
      : null;
  return {
    color: level?.color ?? difficultyColor(def.difficulty),
    colorLabel: level?.label ?? null,
  };
};

type Db = Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * Freezes the colour + level name on awards given since the last call, so a later
 * group / level change doesn't recolour certificates already handed out.
 */
export const stampAwardColors = (db: Db) => db.$executeRaw`
  UPDATE "BadgeAward" a
  SET "color" = d."color", "colorLabel" = d."colorLabel"
  FROM "BadgeDefinition" d
  WHERE a."definitionId" = d."id" AND a."color" IS NULL`;
