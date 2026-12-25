import axiosInstance from './axiosInstance';
import type { Instructor, InstructorInput } from './types';

export const listInstructors = (includeArchived = false): Promise<Instructor[]> =>
  axiosInstance.get('/instructors', { params: { includeArchived } }).then((r) => r.data);

export const getInstructor = (id: string): Promise<Instructor> =>
  axiosInstance.get(`/instructors/${id}`).then((r) => r.data);

export const createInstructor = (data: InstructorInput): Promise<Instructor> =>
  axiosInstance.post('/instructors', data).then((r) => r.data);

export const updateInstructor = (id: string, data: InstructorInput): Promise<Instructor> =>
  axiosInstance.patch(`/instructors/${id}`, data).then((r) => r.data);

export const deleteInstructor = (id: string): Promise<void> =>
  axiosInstance.delete(`/instructors/${id}`).then(() => undefined);

export const createInstructorLogin = (id: string, email: string, password: string): Promise<Instructor> =>
  axiosInstance.post(`/instructors/${id}/login`, { email, password }).then((r) => r.data);

export const resetInstructorPassword = (id: string, password: string): Promise<void> =>
  axiosInstance.patch(`/instructors/${id}/login`, { password }).then(() => undefined);

export const removeInstructorLogin = (id: string): Promise<Instructor> =>
  axiosInstance.delete(`/instructors/${id}/login`).then((r) => r.data);
