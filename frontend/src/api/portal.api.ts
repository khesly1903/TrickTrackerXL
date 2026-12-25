import axiosInstance from './axiosInstance';
import type { BadgeAward, CertificateData, PortalSkillHistoryEntry, PortalStudentData } from './types';

// Student-portal routes (backend lands in phase 6). Same names as squadXL's
// portal.api so ported badge components work unchanged.

export const getMyBadges = (): Promise<BadgeAward[]> =>
  axiosInstance.get('/portal/me/badges').then((r) => r.data);

// squadXL's family view of one child; TrickTracker has no parent logins, so a
// student only ever sees their own badges.
export const getStudentBadges = (_studentId: string): Promise<BadgeAward[]> => getMyBadges();

export const getMyCertificate = (awardId: string): Promise<CertificateData> =>
  axiosInstance.get(`/portal/badges/${awardId}/certificate`).then((r) => r.data);

export const getStudentPortal = (): Promise<PortalStudentData> =>
  axiosInstance.get('/portal/student/me').then((r) => r.data);

export const getMySkillHistory = (skillId: string): Promise<PortalSkillHistoryEntry[]> =>
  axiosInstance.get(`/portal/skills/${skillId}/history`).then((r) => r.data);
