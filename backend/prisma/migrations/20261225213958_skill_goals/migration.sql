-- CreateTable
CREATE TABLE "StudentSkillGoal" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "studentClassId" TEXT NOT NULL,
    "monthKey" TEXT NOT NULL,
    "assignedById" TEXT,
    "assignedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMPTZ,
    "removedById" TEXT,

    CONSTRAINT "StudentSkillGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentSkillGoal_studentClassId_monthKey_idx" ON "StudentSkillGoal"("studentClassId", "monthKey");

-- CreateIndex
CREATE UNIQUE INDEX "StudentSkillGoal_skillId_monthKey_key" ON "StudentSkillGoal"("skillId", "monthKey");

-- AddForeignKey
ALTER TABLE "StudentSkillGoal" ADD CONSTRAINT "StudentSkillGoal_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "StudentClassSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;
