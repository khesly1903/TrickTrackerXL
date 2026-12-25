import api from './axiosInstance';
import type { BadgeAward, BadgeDefinition, BadgeImage, BadgeDefinitionInput, CertificateData, UUID } from './types';

export const getBadges = (): Promise<BadgeDefinition[]> => api.get('/badges').then((r) => r.data);

export const createBadge = (data: BadgeDefinitionInput): Promise<BadgeDefinition> =>
  api.post('/badges', data).then((r) => r.data);

export const updateBadge = (id: UUID, data: Partial<BadgeDefinitionInput>): Promise<BadgeDefinition> =>
  api.patch(`/badges/${id}`, data).then((r) => r.data);

export const deleteBadge = (id: UUID): Promise<void> => api.delete(`/badges/${id}`).then((r) => r.data);

export const getBadgeAwards = (filter: {
  studentId?: UUID;
  contactId?: UUID;
  instructorId?: UUID;
  definitionId?: UUID;
  includeRevoked?: boolean;
}): Promise<BadgeAward[]> => api.get('/badges/awards', { params: filter }).then((r) => r.data);

export const awardBadge = (
  definitionId: UUID,
  data: { studentId: UUID; studentClassId?: UUID; stageId?: UUID },
): Promise<BadgeAward> => api.post(`/badges/${definitionId}/awards`, data).then((r) => r.data);

export const revokeAward = (awardId: UUID): Promise<BadgeAward> =>
  api.patch(`/badges/awards/${awardId}/revoke`).then((r) => r.data);

export const restoreAward = (awardId: UUID): Promise<BadgeAward> =>
  api.patch(`/badges/awards/${awardId}/restore`).then((r) => r.data);

export const evaluateBadgeMonth = (
  monthKey?: string,
): Promise<{ monthKey: string; parentAwards: number; instructorAwards: number }> =>
  api.post('/badges/evaluate-month', monthKey ? { monthKey } : {}).then((r) => r.data);

export const getAwardCertificate = (awardId: UUID): Promise<CertificateData> =>
  api.get(`/badges/awards/${awardId}/certificate`).then((r) => r.data);

export const getBadgeImages = (): Promise<BadgeImage[]> => api.get('/badges/images').then((r) => r.data);

export const addBadgeImage = (imageData: string): Promise<BadgeImage> =>
  api.post('/badges/images', { imageData }).then((r) => r.data);

export const removeBadgeImage = (id: UUID): Promise<void> => api.delete(`/badges/images/${id}`).then((r) => r.data);
