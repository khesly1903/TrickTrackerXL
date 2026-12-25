-- CreateEnum
CREATE TYPE "BadgeAudience" AS ENUM ('STUDENT');

-- CreateEnum
CREATE TYPE "BadgeKind" AS ENUM ('BADGE', 'CERTIFICATE');

-- CreateEnum
CREATE TYPE "BadgeScope" AS ENUM ('STAGE', 'CLASS', 'GLOBAL');

-- CreateEnum
CREATE TYPE "BadgeGoalType" AS ENUM ('MASTERED_PERCENT', 'SKILL_MASTERED', 'MIN_LEVEL', 'MEASUREMENT_AT_LEAST');

-- AlterTable
ALTER TABLE "Academy" ADD COLUMN     "logoDarkUrl" TEXT;

-- AlterTable
ALTER TABLE "Curriculum" ADD COLUMN     "certificateColorSet" TEXT;

-- CreateTable
CREATE TABLE "BadgeDefinition" (
    "id" TEXT NOT NULL,
    "academyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "audience" "BadgeAudience" NOT NULL DEFAULT 'STUDENT',
    "kind" "BadgeKind" NOT NULL DEFAULT 'BADGE',
    "scope" "BadgeScope" NOT NULL,
    "curriculumId" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'award',
    "color" TEXT NOT NULL DEFAULT '#C9A84C',
    "shape" TEXT NOT NULL DEFAULT 'CIRCLE',
    "ribbonText" TEXT,
    "imageData" TEXT,
    "certificateText" TEXT,
    "signerName" TEXT,
    "signerTitle" TEXT,
    "signer2Name" TEXT,
    "signer2Title" TEXT,
    "difficulty" INTEGER NOT NULL DEFAULT 0,
    "colorSet" TEXT,
    "colorLevel" INTEGER,
    "colorLabel" TEXT,
    "shine" BOOLEAN NOT NULL DEFAULT false,
    "cornerStyle" TEXT,
    "cornerSize" TEXT,
    "cornerBandColor" TEXT,
    "showSeal" BOOLEAN NOT NULL DEFAULT false,
    "sealColor" TEXT,
    "sealRibbon" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sealImage" TEXT,
    "showMedal" BOOLEAN NOT NULL DEFAULT true,
    "medalPosition" TEXT,
    "showDate" BOOLEAN NOT NULL DEFAULT true,
    "datePosition" TEXT,
    "showSignature" BOOLEAN NOT NULL DEFAULT true,
    "signaturePosition" TEXT,
    "signatureSplit" BOOLEAN NOT NULL DEFAULT false,
    "signature2Position" TEXT,
    "medalLogo" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "BadgeDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BadgeGoal" (
    "id" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "type" "BadgeGoalType" NOT NULL,
    "params" JSONB NOT NULL,

    CONSTRAINT "BadgeGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BadgeAward" (
    "id" TEXT NOT NULL,
    "academyId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "recipientKey" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "contextKey" TEXT NOT NULL,
    "classId" TEXT,
    "className" TEXT,
    "stageId" TEXT,
    "stageName" TEXT,
    "levelNumber" INTEGER,
    "awardedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "awardedById" TEXT,
    "revokedAt" TIMESTAMPTZ,
    "revokedById" TEXT,
    "metrics" JSONB,
    "color" TEXT,
    "colorLabel" TEXT,

    CONSTRAINT "BadgeAward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BadgeImage" (
    "id" TEXT NOT NULL,
    "academyId" TEXT NOT NULL,
    "imageData" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BadgeImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BadgeDefinition_academyId_idx" ON "BadgeDefinition"("academyId");

-- CreateIndex
CREATE INDEX "BadgeGoal_definitionId_idx" ON "BadgeGoal"("definitionId");

-- CreateIndex
CREATE INDEX "BadgeAward_studentId_idx" ON "BadgeAward"("studentId");

-- CreateIndex
CREATE INDEX "BadgeAward_academyId_idx" ON "BadgeAward"("academyId");

-- CreateIndex
CREATE UNIQUE INDEX "BadgeAward_definitionId_recipientKey_contextKey_key" ON "BadgeAward"("definitionId", "recipientKey", "contextKey");

-- CreateIndex
CREATE UNIQUE INDEX "BadgeImage_academyId_hash_key" ON "BadgeImage"("academyId", "hash");

-- AddForeignKey
ALTER TABLE "BadgeDefinition" ADD CONSTRAINT "BadgeDefinition_academyId_fkey" FOREIGN KEY ("academyId") REFERENCES "Academy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeDefinition" ADD CONSTRAINT "BadgeDefinition_curriculumId_fkey" FOREIGN KEY ("curriculumId") REFERENCES "Curriculum"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeGoal" ADD CONSTRAINT "BadgeGoal_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "BadgeDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "BadgeDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeImage" ADD CONSTRAINT "BadgeImage_academyId_fkey" FOREIGN KEY ("academyId") REFERENCES "Academy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
