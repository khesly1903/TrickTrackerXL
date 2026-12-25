import axiosInstance from './axiosInstance';
import type { ClassDetail, ClassInput, ClassSummary, ClassTrackerStats, StudentTrackerStats } from './types';

export type { ClassTrackerStats, StudentTrackerStats, TrackerStatusDistribution } from './types';

export const listClasses = (includeArchived = false): Promise<ClassSummary[]> =>
  axiosInstance.get('/classes', { params: { includeArchived } }).then((r) => r.data);

export const getClass = (id: string): Promise<ClassDetail> =>
  axiosInstance.get(`/classes/${id}`).then((r) => r.data);

export const createClass = (data: ClassInput): Promise<ClassDetail> =>
  axiosInstance.post('/classes', data).then((r) => r.data);

export const updateClass = (id: string, data: ClassInput): Promise<ClassDetail> =>
  axiosInstance.patch(`/classes/${id}`, data).then((r) => r.data);

export const deleteClass = (id: string): Promise<void> =>
  axiosInstance.delete(`/classes/${id}`).then(() => undefined);

export const enrollStudents = (id: string, studentIds: string[]): Promise<ClassDetail> =>
  axiosInstance.post(`/classes/${id}/students`, { studentIds }).then((r) => r.data);

export const unenrollStudent = (id: string, studentId: string): Promise<void> =>
  axiosInstance.delete(`/classes/${id}/students/${studentId}`).then(() => undefined);

export const getClassTrackerStats = (): Promise<ClassTrackerStats[]> =>
  axiosInstance.get('/classes/tracker-stats').then((r) => r.data);

export const getStudentTrackerStats = (classId: string): Promise<StudentTrackerStats[]> =>
  axiosInstance.get(`/classes/${classId}/tracker-stats/students`).then((r) => r.data);
