import type { MeasureUnit } from '../../api/types';

export const MEASURE_UNIT_SHORT: Record<MeasureUnit, string> = {
  SECONDS: 'sec',
  REPS: 'reps',
  METERS: 'm',
};

export const formatMeasure = (value: number, unit: MeasureUnit | null | undefined) =>
  unit ? `${value} ${MEASURE_UNIT_SHORT[unit]}` : `${value}`;

/** Keyboard-typed number ("12", "12.5", "12,5") → number; '' / invalid → undefined. */
export const parseMeasure = (text: string): number | undefined => {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$/.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

/** Keeps only what can still become a number while typing. */
export const sanitizeMeasureText = (text: string) =>
  text.replace(/[^\d.,]/g, '').replace(/([.,].*)[.,]/g, '$1');
