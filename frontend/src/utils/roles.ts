import type { Role } from '../api/types';

/** Home route of each portal. */
export const ROLE_HOME: Record<Role, string> = {
  ADMIN: '/admin',
  INSTRUCTOR: '/coach',
  STUDENT: '/student',
};

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  INSTRUCTOR: 'Instructor',
  STUDENT: 'Student',
};
