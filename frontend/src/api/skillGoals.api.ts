import api from './axiosInstance';
import type { ClassGoalMonth, SkillGoalMonth, SkillGoalOverview, SkillGoalsScope } from './types';

export type { ClassGoalMonth, SkillGoal, SkillGoalMonth, SkillGoalMonthOverview, SkillGoalOverview, SkillGoalTimelineEntry, SkillGoalsScope } from './types';


// Admins and instructors share one route (access is checked server-side); the
// student portal gets its own in phase 6.
const base = (scope: SkillGoalsScope) => (scope === 'family' ? '/portal/skill-goals' : '/student-skill-goals');

export const getSkillGoalMonth = (scope: SkillGoalsScope, studentClassId: string, month: string): Promise<SkillGoalMonth> =>
  api.get(`${base(scope)}/enrollment/${studentClassId}`, { params: { month } }).then((r) => r.data);

export const getSkillGoalOverview = (scope: SkillGoalsScope, studentClassId: string): Promise<SkillGoalOverview> =>
  api.get(`${base(scope)}/enrollment/${studentClassId}/overview`).then((r) => r.data);

export const assignSkillGoals = (
  scope: Exclude<SkillGoalsScope, 'family'>,
  studentClassId: string,
  monthKey: string,
  skillIds: string[],
): Promise<{ assigned: number }> =>
  api.post(`${base(scope)}/enrollment/${studentClassId}`, { monthKey, skillIds }).then((r) => r.data);

export const getClassGoalMonth = (
  scope: Exclude<SkillGoalsScope, 'family'>,
  classId: string,
  month: string,
): Promise<ClassGoalMonth> =>
  api.get(`${base(scope)}/class/${classId}`, { params: { month } }).then((r) => r.data);

export const assignClassSkillGoals = (
  scope: Exclude<SkillGoalsScope, 'family'>,
  classId: string,
  monthKey: string,
  curriculumSkillIds: string[],
): Promise<{ assigned: number; students: number; lockedStudents?: number }> =>
  api.post(`${base(scope)}/class/${classId}`, { monthKey, curriculumSkillIds }).then((r) => r.data);

export const removeSkillGoal = (scope: Exclude<SkillGoalsScope, 'family'>, goalId: string): Promise<void> =>
  api.delete(`${base(scope)}/${goalId}`).then((r) => r.data);

// "YYYY-MM" for the given date (local calendar month).
export const monthKeyOf = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const shiftMonthKey = (key: string, delta: number) => {
  const [y, m] = key.split('-').map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
};

export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};
