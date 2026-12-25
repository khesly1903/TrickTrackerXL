-- CreateEnum
CREATE TYPE "SkillType" AS ENUM ('SKILL', 'TRICK');

-- CreateEnum
CREATE TYPE "CurriculumLockMode" AS ENUM ('STRICT', 'SOFT', 'OFF');

-- CreateEnum
CREATE TYPE "MeasureUnit" AS ENUM ('SECONDS', 'REPS', 'METERS');

-- AlterTable
ALTER TABLE "Class" ADD COLUMN     "curriculumId" TEXT;

-- CreateTable
CREATE TABLE "Curriculum" (
    "id" TEXT NOT NULL,
    "academyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lockMode" "CurriculumLockMode" NOT NULL DEFAULT 'SOFT',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Curriculum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumStage" (
    "id" TEXT NOT NULL,
    "curriculumId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMPTZ,
    "unlockPercent" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CurriculumStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumSkill" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "SkillType" NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMPTZ,
    "measureUnit" "MeasureUnit",
    "targetValue" DOUBLE PRECISION,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CurriculumSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumSkillPrerequisite" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "requiresSkillId" TEXT NOT NULL,
    "requiredStatus" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CurriculumSkillPrerequisite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentClassSkill" (
    "id" TEXT NOT NULL,
    "studentClassId" TEXT NOT NULL,
    "curriculumSkillId" TEXT NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "bestValue" DOUBLE PRECISION,
    "bestValueAt" TIMESTAMPTZ,
    "achievedAt" TIMESTAMPTZ,
    "updatedById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StudentClassSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentClassSkillHistory" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "fromStatus" INTEGER,
    "toStatus" INTEGER NOT NULL,
    "note" TEXT,
    "value" DOUBLE PRECISION,
    "updatedById" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentClassSkillHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Curriculum_academyId_idx" ON "Curriculum"("academyId");

-- CreateIndex
CREATE INDEX "CurriculumStage_curriculumId_idx" ON "CurriculumStage"("curriculumId");

-- CreateIndex
CREATE INDEX "CurriculumSkill_stageId_idx" ON "CurriculumSkill"("stageId");

-- CreateIndex
CREATE INDEX "CurriculumSkillPrerequisite_requiresSkillId_idx" ON "CurriculumSkillPrerequisite"("requiresSkillId");

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumSkillPrerequisite_skillId_requiresSkillId_key" ON "CurriculumSkillPrerequisite"("skillId", "requiresSkillId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentClassSkill_studentClassId_curriculumSkillId_key" ON "StudentClassSkill"("studentClassId", "curriculumSkillId");

-- CreateIndex
CREATE INDEX "StudentClassSkillHistory_skillId_idx" ON "StudentClassSkillHistory"("skillId");

-- AddForeignKey
ALTER TABLE "Class" ADD CONSTRAINT "Class_curriculumId_fkey" FOREIGN KEY ("curriculumId") REFERENCES "Curriculum"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Curriculum" ADD CONSTRAINT "Curriculum_academyId_fkey" FOREIGN KEY ("academyId") REFERENCES "Academy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumStage" ADD CONSTRAINT "CurriculumStage_curriculumId_fkey" FOREIGN KEY ("curriculumId") REFERENCES "Curriculum"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumSkill" ADD CONSTRAINT "CurriculumSkill_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "CurriculumStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumSkillPrerequisite" ADD CONSTRAINT "CurriculumSkillPrerequisite_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "CurriculumSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumSkillPrerequisite" ADD CONSTRAINT "CurriculumSkillPrerequisite_requiresSkillId_fkey" FOREIGN KEY ("requiresSkillId") REFERENCES "CurriculumSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentClassSkill" ADD CONSTRAINT "StudentClassSkill_studentClassId_fkey" FOREIGN KEY ("studentClassId") REFERENCES "StudentClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentClassSkill" ADD CONSTRAINT "StudentClassSkill_curriculumSkillId_fkey" FOREIGN KEY ("curriculumSkillId") REFERENCES "CurriculumSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentClassSkill" ADD CONSTRAINT "StudentClassSkill_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentClassSkillHistory" ADD CONSTRAINT "StudentClassSkillHistory_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "StudentClassSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentClassSkillHistory" ADD CONSTRAINT "StudentClassSkillHistory_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
