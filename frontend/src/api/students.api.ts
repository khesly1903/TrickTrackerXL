import axiosInstance from './axiosInstance';
import type { Student, StudentInput } from './types';

export const listStudents = (params: { search?: string; includeArchived?: boolean } = {}): Promise<Student[]> =>
  axiosInstance.get('/students', { params }).then((r) => r.data);

/** squadXL-shaped search used by ported pickers (one page, server-side name search). */
export const filterStudents = async (query: string, _page = 1, limit = 20): Promise<{ data: Student[] }> => ({
  data: (await listStudents({ search: query })).slice(0, limit),
});

export const getStudent = (id: string): Promise<Student> =>
  axiosInstance.get(`/students/${id}`).then((r) => r.data);

export const createStudent = (data: StudentInput): Promise<Student> =>
  axiosInstance.post('/students', data).then((r) => r.data);

export const updateStudent = (id: string, data: StudentInput): Promise<Student> =>
  axiosInstance.patch(`/students/${id}`, data).then((r) => r.data);

export const deleteStudent = (id: string): Promise<void> =>
  axiosInstance.delete(`/students/${id}`).then(() => undefined);

export const createStudentLogin = (id: string, username: string, password: string): Promise<Student> =>
  axiosInstance.post(`/students/${id}/login`, { username, password }).then((r) => r.data);

export const resetStudentPassword = (id: string, password: string): Promise<void> =>
  axiosInstance.patch(`/students/${id}/login`, { password }).then(() => undefined);

export const removeStudentLogin = (id: string): Promise<Student> =>
  axiosInstance.delete(`/students/${id}/login`).then((r) => r.data);
