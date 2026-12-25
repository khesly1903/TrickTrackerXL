import api from './axiosInstance';
import type { BadgeAward, StudentClassSkill, UpdateStudentClassSkillDto, SkillHistoryEntry, UUID } from './types';

// `readOnly` is kept for squadXL call-site compatibility (no package lock here).
export const getSkillsForEnrollment = (
  studentClassId: UUID,
  _readOnly = false,
): Promise<StudentClassSkill[]> =>
  api.get(`/student-class-skills/enrollment/${studentClassId}`).then((r) => r.data);

export const populateEnrollmentSkills = (
  studentClassId: UUID,
): Promise<{ message: string; count: number }> =>
  api
    .post(`/student-class-skills/populate/${studentClassId}`)
    .then((r) => r.data);

export const updateSkill = (
  id: UUID,
  data: UpdateStudentClassSkillDto,
): Promise<StudentClassSkill> =>
  api.patch(`/student-class-skills/${id}`, data).then((r) => r.data);

export const getSkillHistory = (id: UUID): Promise<SkillHistoryEntry[]> =>
  api.get(`/student-class-skills/${id}/history`).then((r) => r.data);

export interface BadgeCheckResult {
  studentAwards: BadgeAward[];
  /** Always empty in TrickTracker (no instructor badges); kept for squadXL's dialog. */
  instructorAwards: BadgeAward[];
}

// Evaluates badges now; returns what the student earned since `since`.
export const checkEarnedBadges = (studentClassId: UUID, since: string): Promise<BadgeCheckResult> =>
  api.post('/student-class-skills/badge-check', { studentClassId, since }).then((r) => r.data);
