import axiosInstance from './axiosInstance';
import type { Academy, AcademyProfile, UpdateAcademyDto } from './types';

export const getMyAcademy = (): Promise<Academy> =>
  axiosInstance.get('/academies/me').then((r) => r.data);

/** Name + logos for certificates (any member of the academy). */
export const getAcademyProfile = (): Promise<AcademyProfile> =>
  axiosInstance.get('/academies/me').then((r) => r.data);

export const updateMyAcademy = (data: UpdateAcademyDto): Promise<Academy> =>
  axiosInstance.patch('/academies/me', data).then((r) => r.data);
