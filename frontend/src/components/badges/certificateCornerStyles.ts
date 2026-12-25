import type { CertificateCornerSize, CertificateCornerStyle } from '../../api/types';

export const CORNER_STYLES: { value: CertificateCornerStyle; label: string }[] = [
  { value: 'FLOURISH', label: 'Flourish' },
  { value: 'LAUREL', label: 'Laurel' },
  { value: 'DECO', label: 'Deco' },
  { value: 'SASH', label: 'Sash' },
  { value: 'NOTCHED', label: 'Notched' },
  { value: 'SWOOSH', label: 'Swoosh' },
  { value: 'STEPPED', label: 'Stepped' },
];

export const CORNER_SIZES: { value: CertificateCornerSize; label: string; mm: number }[] = [
  { value: 'SMALL', label: 'Small', mm: 17 },
  { value: 'MEDIUM', label: 'Medium', mm: 24 },
  { value: 'LARGE', label: 'Large', mm: 32 },
];

export const cornerSizeMm = (size: CertificateCornerSize | null | undefined) =>
  (CORNER_SIZES.find((s) => s.value === size) ?? CORNER_SIZES[1]).mm;

/** Styles drawn across the sheet by CertificateSheet rather than as four corner ornaments. */
export const SHEET_WIDE_STYLES: CertificateCornerStyle[] = ['SASH', 'NOTCHED', 'SWOOSH', 'STEPPED'];
