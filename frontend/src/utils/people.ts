import dayjs from 'dayjs';
import type { PersonRef } from '../api/types';

export const fullName = (p: Pick<PersonRef, 'name' | 'surname'>) => `${p.name} ${p.surname}`;

export const initials = (p: Pick<PersonRef, 'name' | 'surname'>) =>
  `${p.name[0] ?? ''}${p.surname[0] ?? ''}`.toUpperCase();

/** Whole years from an ISO date of birth, or null. */
export const ageFromDob = (dob: string | null) => (dob ? dayjs().diff(dayjs(dob.slice(0, 10)), 'year') : null);

export const formatDate = (iso: string | null) => (iso ? dayjs(iso).format('D MMM YYYY') : '—');

/** "" → null so the backend clears the column. */
export const orNull = (v: string) => (v.trim() ? v.trim() : null);

/** Readable random password: 10 chars, always a letter and a digit. */
export function generatePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const pool = letters + digits;
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 8 }, () => pick(pool))];
  return chars.sort(() => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 - 0.5).join('');
}
