export type Role = 'ADMIN' | 'INSTRUCTOR' | 'STUDENT';

export interface AuthUser {
  id: string;
  role: Role;
  academyId: string;
  academyName: string;
  firstName: string;
  lastName: string;
  email: string | null;
  username: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface LoginDto {
  identifier: string;
  password: string;
}

export interface RegisterDto {
  academyName: string;
  timezone?: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface Academy {
  id: string;
  name: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  timezone: string;
  createdAt: string;
}

export type UpdateAcademyDto = Partial<Pick<Academy, 'name' | 'timezone' | 'logoUrl' | 'logoDarkUrl'>>;

export interface PersonRef {
  id: string;
  name: string;
  surname: string;
}

export interface ClassRef {
  id: string;
  name: string;
  levelNumber: number | null;
}

export interface Student extends PersonRef {
  dob: string | null;
  isActive: boolean;
  phone: string | null;
  email: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  notes: string | null;
  createdAt: string;
  login: { username: string; lastLoginAt: string | null } | null;
  classes: (ClassRef & { isActive: boolean; enrolledAt: string; studentClassId: string })[];
}

export type StudentInput = Partial<Pick<Student, 'name' | 'surname' | 'dob' | 'phone' | 'email' | 'guardianName' | 'guardianPhone' | 'notes' | 'isActive'>>;

export interface Instructor extends PersonRef {
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  login: { email: string; lastLoginAt: string | null } | null;
  classes: ClassRef[];
}

export type InstructorInput = Partial<Pick<Instructor, 'name' | 'surname' | 'phone' | 'email' | 'isActive'>>;

export interface ClassSummary extends ClassRef {
  scheduleText: string | null;
  curriculum: { id: string; name: string; isActive: boolean } | null;
  isActive: boolean;
  createdAt: string;
  instructors: PersonRef[];
  studentCount: number;
}

export interface ClassDetail extends ClassSummary {
  students: (PersonRef & { dob: string | null; isActive: boolean; studentClassId: string; enrolledAt: string })[];
}

export interface ClassInput {
  name?: string;
  levelNumber?: number | null;
  scheduleText?: string | null;
  instructorIds?: string[];
  isActive?: boolean;
}

// ─── Curriculum (ported from squadXL — keep in sync) ───────────────────────

export type UUID = string;

export type SkillType = 'SKILL' | 'TRICK';

export type CurriculumLockMode = 'STRICT' | 'SOFT' | 'OFF';

export type MeasureUnit = 'SECONDS' | 'REPS' | 'METERS';

export interface CurriculumPrerequisite {
  id: UUID;
  requiresSkillId: UUID;
  requiredStatus: number;
}

export interface CurriculumSkill {
  id: UUID;
  stageId: UUID;
  name: string;
  type: SkillType;
  description?: string | null;
  order: number;
  /** "This item needs requiresSkillId at requiredStatus (2 Getting there / 3 Mastered)". */
  prerequisites?: CurriculumPrerequisite[];
  /** Set = measured item; trackers record values in this unit. */
  measureUnit?: MeasureUnit | null;
  /** Measured items: recording a value ≥ this marks the item Mastered. */
  targetValue?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CurriculumStage {
  id: UUID;
  curriculumId: UUID;
  name: string;
  description?: string | null;
  order: number;
  /** % of the previous stage's items that must be Mastered to unlock (0 = always open). */
  unlockPercent: number;
  skills?: CurriculumSkill[];
  createdAt: string;
  updatedAt: string;
}

export interface Curriculum {
  id: UUID;
  name: string;
  description?: string | null;
  isActive: boolean;
  /** STRICT blocks raising locked items, SOFT only warns, OFF ignores the rules. */
  lockMode: CurriculumLockMode;
  /** Certificate colour group (key of CERTIFICATE_COLOR_SETS); certificates pick a level of it. */
  certificateColorSet?: string | null;
  stages: CurriculumStage[];
  classes?: (ClassRef & { isActive: boolean })[];
  stageCount?: number;
  skillCount?: number;
  trickCount?: number;
  createdAt: string;
  updatedAt: string;
}

/** A live skill/trick anywhere in the academy, for add-item suggestions. */
export interface CurriculumLibraryItem {
  name: string;
  type: SkillType;
  description?: string | null;
  measureUnit?: MeasureUnit | null;
  targetValue?: number | null;
  curriculumId: UUID;
  curriculumName: string;
  stageId: UUID;
  stageName: string;
  /** Position of the stage in its curriculum (1 = first live stage). */
  stageNumber: number;
}

export interface ClassCurriculumImpact {
  curriculumId: UUID | null;
  activeEnrollmentCount: number;
  progressCount: number;
  studentsWithProgress: number;
}

export interface CreateCurriculumSkillDto {
  name: string;
  type: SkillType;
  description?: string;
  measureUnit?: MeasureUnit | null;
  /** Measured items: recording a value ≥ this marks the item Mastered. */
  targetValue?: number | null;
}

export interface CreateCurriculumStageDto {
  name: string;
  description?: string;
}

// ─── Tracker + monthly goals (ported from squadXL — keep in sync) ──────────

export interface StudentClassSkill {
  id: UUID;
  studentClassId: UUID;
  curriculumSkillId: UUID;
  status: number;
  note?: string | null;
  updatedById?: string | null;
  /** squadXL shape: here it's the User who saved it, as { name, surname }. */
  updatedBy?: { id: UUID; name: string; surname: string } | null;
  achievedAt?: string | null;
  /** Measured items: best recorded value. */
  bestValue?: number | null;
  bestValueAt?: string | null;
  createdAt: string;
  updatedAt: string;
  curriculumSkill?: CurriculumSkill & { stage?: CurriculumStage };
}

export interface UpdateStudentClassSkillDto {
  status?: number;
  note?: string;
  /** Measured items only. */
  value?: number;
}

export interface SkillHistoryEntry {
  id: UUID;
  skillId: UUID;
  fromStatus: number | null;
  toStatus: number;
  note?: string | null;
  value?: number | null;
  updatedById?: string | null;
  updatedBy?: { id: UUID; name: string; surname: string } | null;
  createdAt: string;
}

export type SkillGoalsScope = 'admin' | 'instructor' | 'family';

export type SkillGoalItem = { name: string; type: 'SKILL' | 'TRICK'; stageName: string };

export interface SkillGoal extends SkillGoalItem {
  id: string;
  skillId: string;
  curriculumSkillId: string;
  currentStatus: number;
  statusAtMonthEnd: number;
  achieved: boolean;
  assignedAt: string;
  assignedBy: string;
}

export interface SkillGoalPickerItem extends SkillGoalItem {
  id: string;
  curriculumSkillId: string;
  stageOrder: number;
  order: number;
  status: number;
}

export interface SkillGoalMonth {
  enrollment: {
    id: string;
    isActive: boolean;
    studentId: string;
    studentName: string;
    className: string;
  };
  monthKey: string;
  // Navigable range: enrollment month → at most 3 months ahead.
  minMonth: string;
  maxMonth: string;
  monthClosed: boolean;
  goals: SkillGoal[];
  timeline: SkillGoalTimelineEntry[];
  summary: {
    goalsTotal: number;
    goalsAchieved: number;
    updates: number;
    newlyMastered: number;
  };
  skills: SkillGoalPickerItem[];
}

export type SkillGoalTimelineEntry =
  | {
      id: string;
      kind: 'status';
      at: string;
      item: SkillGoalItem | null;
      fromStatus: number | null;
      toStatus: number;
      note: string | null;
      value: number | null;
      actor: string;
    }
  | {
      id: string;
      kind: 'goalAssigned' | 'goalRemoved';
      at: string;
      item: SkillGoalItem | null;
      monthKey: string;
      actor: string;
    };

export interface SkillGoalMonthOverview {
  monthKey: string;
  goalsTotal: number;
  goalsAchieved: number;
  updates: number;
  newlyMastered: number;
}

export interface SkillGoalOverview {
  minMonth: string;
  maxMonth: string;
  months: SkillGoalMonthOverview[];
}

export type ClassGoalMonth = Record<string, { curriculumSkillIds: string[]; total: number; achieved: number }>;

export interface TrackerStatusDistribution {
  unset: number;
  notYet: number;
  gettingThere: number;
  mastered: number;
}

export interface ClassTrackerStats {
  classId: UUID;
  skillRate: number | null;
  trickRate: number | null;
  skillDistribution: TrackerStatusDistribution;
  trickDistribution: TrackerStatusDistribution;
  lastUpdatedAt: string | null;
  unassessedCount: number;
  lockedCount: number;
  curriculumName: string | null;
  stageCount: number;
  skillCount: number;
  trickCount: number;
}

export interface StudentTrackerStats {
  studentClassId: UUID;
  skillRate: number | null;
  trickRate: number | null;
  skillDistribution: TrackerStatusDistribution;
  trickDistribution: TrackerStatusDistribution;
  lastUpdatedAt: string | null;
  /** First stage with anything not Mastered yet; null = nothing assessed. */
  currentStage: { id: UUID; name: string; number: number } | null;
  /** Always false in TrickTracker (no packages); kept for the ported UI. */
  trackerLocked: boolean;
  packageEndedAt: string | null;
}

/** An enrollment as the tracker uses it (squadXL shape, minus location / pricing). */
export interface StudentClass {
  id: UUID;
  studentId: UUID;
  isActive: boolean;
  enrolledAt?: string;
  student?: { id: UUID; name: string; surname: string };
  class?: { id: UUID; name: string };
}

// ─── Badges + certificates (ported from squadXL — keep in sync). The unions keep
// squadXL's full set so ported components compile; the backend only accepts
// STUDENT audience, STAGE/CLASS/GLOBAL scopes and the 4 skill goals.

export type BadgeAudience = "STUDENT" | "PARENT" | "INSTRUCTOR";

export type BadgeKind = "BADGE" | "CERTIFICATE";

export type BadgeScope = "STAGE" | "CLASS" | "GLOBAL" | "MONTH";

export type BadgeGoalType =
  | "MASTERED_PERCENT"
  | "SKILL_MASTERED"
  | "MIN_LEVEL"
  | "EVENT_ATTENDED"
  | "ATTENDANCE_PERCENT"
  | "ON_TIME_PAYMENT_PERCENT"
  | "STUDENTS_MASTERED_PERCENT"
  | "STUDENTS_EARNED_BADGE"
  | "SESSIONS_REPORTED_SAME_DAY"
  | "MEASUREMENT_AT_LEAST"
  | "PUNCTUALITY"
  | "STUDENTS_ASSESSED_PERCENT";

export interface BadgeGoalParams {
  percent?: number;
  itemType?: "ALL" | "SKILL" | "TRICK";
  withinDays?: number;
  perStage?: boolean;
  skillId?: UUID;
  level?: number;
  count?: number;
  /** ATTENDANCE_PERCENT range */
  min?: number;
  max?: number;
  graceDays?: number;
  /** Instructor goals: share of their students */
  studentPercent?: number;
  masteryPercent?: number;
  minStudents?: number;
  badgeId?: UUID;
  minLevel?: number;
  /** MEASUREMENT_AT_LEAST target */
  value?: number;
  /** PUNCTUALITY */
  onTimePercent?: number;
  maxAbsences?: number;
}

export interface BadgeGoal {
  id?: UUID;
  type: BadgeGoalType;
  params: BadgeGoalParams;
}

export type BadgeShape = "CIRCLE" | "SHIELD" | "HEXAGON" | "STAR" | "SQUARE";

export type CertificateCornerStyle = 'FLOURISH' | 'LAUREL' | 'DECO' | 'SASH' | 'NOTCHED' | 'SWOOSH' | 'STEPPED';

export type CertificateCornerSize = 'SMALL' | 'MEDIUM' | 'LARGE';

export type CertificateSlot = 'TOP_LEFT' | 'TOP_CENTER' | 'TOP_RIGHT' | 'BOTTOM_LEFT' | 'BOTTOM_CENTER' | 'BOTTOM_RIGHT';

/** Artwork in the academy's upload library (badges keep their own copy). */

export type CertificateMedalLogo = 'LIGHT' | 'DARK';

export interface BadgeDefinition {
  id: UUID;
  name: string;
  description?: string | null;
  audience: BadgeAudience;
  kind: BadgeKind;
  scope: BadgeScope;
  curriculumId?: UUID | null;
  curriculum?: { id: UUID; name: string } | null;
  icon: string;
  color: string;
  shape: BadgeShape;
  ribbonText?: string | null;
  /** Uploaded artwork (small data URL) replacing the icon. */
  imageData?: string | null;
  certificateText?: string | null;
  signerName?: string | null;
  signerTitle?: string | null;
  signer2Name?: string | null;
  signer2Title?: string | null;
  /** Ease of earning, 1 = easiest … 5 = hardest, 0 = not set (sorts last). Decides `color`. */
  difficulty: number;
  /** Certificates without a curriculum: their own colour group. */
  colorSet?: string | null;
  /** Certificates: level (1 = lowest) of the colour group; a valid level decides `color`. */
  colorLevel?: number | null;
  /** Name of that level (e.g. "Orange Belt"); null when no valid level. */
  colorLabel?: string | null;
  /** Certificates: metallic gradient instead of a flat colour. */
  shine?: boolean;
  /** Certificates: ribboned rosette seal on the bottom-right corner. */
  showSeal?: boolean;
  /** Seal metal as its base hex (gold / silver / bronze); null = gold. */
  sealColor?: string | null;
  /** Seal ribbon tails: 1–3 stripe colours (#rrggbb); [] = the seal metal. */
  sealRibbon?: string[];
  /** Seal picture from the uploads instead of the drawn rosette; null = rosette. */
  sealImage?: string | null;
  /** Certificates: corner ornament; null = none. */
  cornerStyle?: CertificateCornerStyle | null;
  /** Certificates: ornament size; null = MEDIUM. */
  cornerSize?: CertificateCornerSize | null;
  /** Sash / Swoosh band colour (#rrggbb); null = near-black. */
  cornerBandColor?: string | null;
  /** Certificates: print the medal (default true). */
  showMedal?: boolean;
  /** Certificates: where the medal sits; null = BOTTOM_CENTER. Shown items never share a slot. */
  medalPosition?: CertificateSlot | null;
  showDate?: boolean;
  /** null = BOTTOM_LEFT. */
  datePosition?: CertificateSlot | null;
  showSignature?: boolean;
  /** null = BOTTOM_RIGHT. */
  signaturePosition?: CertificateSlot | null;
  /** Two signers apart instead of stacked; only applies while the medal isn't in the bottom row. */
  signatureSplit?: boolean;
  /** Second signature's place when apart; null = first free bottom slot. */
  signature2Position?: CertificateSlot | null;
  /** Academy logo as the medal (linked, so a new logo shows up); null = icon / image. */
  medalLogo?: CertificateMedalLogo | null;
  isActive: boolean;
  goals: BadgeGoal[];
  awardCount?: number;
  createdAt: string;
}

export interface BadgeDefinitionInput {
  name: string;
  description?: string;
  audience: BadgeAudience;
  kind: BadgeKind;
  scope: BadgeScope;
  curriculumId?: UUID | null;
  icon: string;
  /** Ignored by the API — derived from difficulty; kept for templates/preview. */
  color?: string;
  shape?: BadgeShape;
  ribbonText?: string | null;
  imageData?: string | null;
  certificateText?: string | null;
  signerName?: string | null;
  signerTitle?: string | null;
  signer2Name?: string | null;
  signer2Title?: string | null;
  difficulty?: number;
  colorSet?: string | null;
  colorLevel?: number | null;
  shine?: boolean;
  showSeal?: boolean;
  sealColor?: string | null;
  sealRibbon?: string[];
  sealImage?: string | null;
  cornerStyle?: CertificateCornerStyle | null;
  cornerSize?: CertificateCornerSize | null;
  /** Sash / Swoosh band colour (#rrggbb); null = near-black. */
  cornerBandColor?: string | null;
  showMedal?: boolean;
  medalPosition?: CertificateSlot | null;
  showDate?: boolean;
  datePosition?: CertificateSlot | null;
  showSignature?: boolean;
  signaturePosition?: CertificateSlot | null;
  signatureSplit?: boolean;
  signature2Position?: CertificateSlot | null;
  medalLogo?: CertificateMedalLogo | null;
  goals: BadgeGoal[];
  isActive?: boolean;
}

export interface BadgeAward {
  id: UUID;
  definitionId: UUID;
  studentId: UUID;
  contextKey: string;
  classId?: UUID | null;
  className?: string | null;
  stageId?: UUID | null;
  stageName?: string | null;
  levelNumber?: number | null;
  monthKey?: string | null;
  recipientKey: string;
  contactId?: UUID | null;
  instructorId?: UUID | null;
  awardedAt: string;
  /** Null = earned automatically. */
  awardedById?: string | null;
  revokedAt?: string | null;
  /** Colour + level name frozen when awarded (prefer these over the definition's). */
  color?: string | null;
  colorLabel?: string | null;
  definition: Pick<
    BadgeDefinition,
    "id" | "name" | "description" | "kind" | "scope" | "icon" | "color" | "shape" | "ribbonText" | "imageData" | "sealImage"
  > &
    Partial<Pick<BadgeDefinition, "difficulty" | "colorLevel" | "colorLabel" | "shine" | "showSeal" | "sealColor" | "sealRibbon" | "cornerStyle" | "cornerSize" | "cornerBandColor" | "showMedal" | "medalPosition" | "showDate" | "datePosition" | "showSignature" | "signaturePosition" | "signatureSplit" | "signature2Position" | "medalLogo">> &
    Partial<Pick<BadgeDefinition, "certificateText" | "signerName" | "signerTitle" | "signer2Name" | "signer2Title">>;
  student?: { id: UUID; name: string; surname: string } | null;
  contact?: { id: UUID; name: string; surname: string } | null;
  instructor?: { id: UUID; name: string; surname: string } | null;
}

export interface BadgeImage {
  id: UUID;
  imageData: string;
  createdAt: string;
  /** How many badges/certificates use this picture (list only). */
  usedBy?: number;
}

export interface AcademyProfile {
  name: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  createdAt?: string;
}

/** Which academy logo a certificate uses as its medal. */

export interface CertificateData {
  award: BadgeAward;
  recipientName: string;
  academy: AcademyProfile | null;
}

/** Academy name and logos (readable by any member). */

// ─── Student portal (squadXL shapes, class instead of classLocation) ───────

export interface PortalSkillHistoryEntry {
  id: UUID;
  fromStatus: number | null;
  toStatus: number;
  note?: string | null;
  value?: number | null;
  createdAt: string;
  actor: string;
}

export interface PortalStudentClass {
  id: UUID;
  isActive: boolean;
  enrolledAt: string;
  class: {
    id: UUID;
    name: string;
    levelNumber: number | null;
    scheduleText: string | null;
    instructors: PersonRef[];
    curriculum: Curriculum | null;
  };
  studentClassSkills: Pick<
    StudentClassSkill,
    'id' | 'curriculumSkillId' | 'status' | 'note' | 'bestValue' | 'bestValueAt' | 'achievedAt' | 'updatedAt'
  >[];
}

export interface PortalStudentData {
  id: UUID;
  name: string;
  surname: string;
  studentClasses: PortalStudentClass[];
}
