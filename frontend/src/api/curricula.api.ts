import api from './axiosInstance';
import type {
  ClassCurriculumImpact,
  CreateCurriculumSkillDto,
  CreateCurriculumStageDto,
  Curriculum,
  CurriculumLibraryItem,
  CurriculumLockMode,
  UUID,
} from './types';

export const getCurricula = (includeInactive = false): Promise<Curriculum[]> =>
  api.get('/curricula', { params: { includeInactive } }).then((r) => r.data);

export const getCurriculum = (id: UUID): Promise<Curriculum> =>
  api.get(`/curricula/${id}`).then((r) => r.data);

export const createCurriculum = (data: {
  name: string;
  description?: string;
}): Promise<Curriculum> => api.post('/curricula', data).then((r) => r.data);

export const updateCurriculum = (
  id: UUID,
  data: {
    name?: string;
    description?: string;
    isActive?: boolean;
    lockMode?: CurriculumLockMode;
    certificateColorSet?: string | null;
  },
): Promise<Curriculum> =>
  api.patch(`/curricula/${id}`, data).then((r) => r.data);

export const deleteCurriculum = (id: UUID): Promise<void> =>
  api.delete(`/curricula/${id}`).then((r) => r.data);

// ─── Stages ────────────────────────────────────────────────────────────────

export const addCurriculumStage = (
  curriculumId: UUID,
  data: CreateCurriculumStageDto,
): Promise<Curriculum> =>
  api.post(`/curricula/${curriculumId}/stages`, data).then((r) => r.data);

export const updateCurriculumStage = (
  stageId: UUID,
  data: Partial<CreateCurriculumStageDto> & { unlockPercent?: number },
): Promise<Curriculum> =>
  api.patch(`/curricula/stages/${stageId}`, data).then((r) => r.data);

export const reorderCurriculumStages = (
  curriculumId: UUID,
  ids: UUID[],
): Promise<Curriculum> =>
  api.put(`/curricula/${curriculumId}/stages/order`, { ids }).then((r) => r.data);

export interface CurriculumItemImpact {
  studentRecordCount: number;
  progressCount: number;
}

export const getStageImpact = (stageId: UUID): Promise<CurriculumItemImpact> =>
  api.get(`/curricula/stages/${stageId}/impact`).then((r) => r.data);

export const deleteCurriculumStage = (
  stageId: UUID,
): Promise<{ archived: boolean; curriculum: Curriculum }> =>
  api.delete(`/curricula/stages/${stageId}`).then((r) => r.data);

// ─── Skills ────────────────────────────────────────────────────────────────

// Every live item in the academy (all curricula), for "add skill" suggestions.
export const getCurriculumItemLibrary = (): Promise<CurriculumLibraryItem[]> =>
  api.get('/curricula/item-library').then((r) => r.data);

export const addCurriculumSkills = (
  stageId: UUID,
  skills: CreateCurriculumSkillDto[],
): Promise<{
  addedCount: number;
  skippedCount: number;
  propagatedToEnrollments: number;
  curriculum: Curriculum;
}> =>
  api.post(`/curricula/stages/${stageId}/skills`, { skills }).then((r) => r.data);

export const updateCurriculumSkill = (
  skillId: UUID,
  data: Partial<CreateCurriculumSkillDto>,
): Promise<Curriculum> =>
  api.patch(`/curricula/skills/${skillId}`, data).then((r) => r.data);

export const reorderCurriculumSkills = (
  stageId: UUID,
  ids: UUID[],
): Promise<Curriculum> =>
  api.put(`/curricula/stages/${stageId}/skills/order`, { ids }).then((r) => r.data);

export const getSkillImpact = (skillId: UUID): Promise<CurriculumItemImpact> =>
  api.get(`/curricula/skills/${skillId}/impact`).then((r) => r.data);

export const deleteCurriculumSkill = (
  skillId: UUID,
): Promise<{ archived: boolean; curriculum: Curriculum }> =>
  api.delete(`/curricula/skills/${skillId}`).then((r) => r.data);

// ─── Class ↔ curriculum ────────────────────────────────────────────────────

export const getClassCurriculumImpact = (
  classId: UUID,
): Promise<ClassCurriculumImpact> =>
  api.get(`/classes/${classId}/curriculum-impact`).then((r) => r.data);

export const setClassCurriculum = (
  classId: UUID,
  curriculumId: UUID | null,
): Promise<{ wipedRows: number }> =>
  api.patch(`/classes/${classId}/curriculum`, { curriculumId }).then((r) => r.data);
