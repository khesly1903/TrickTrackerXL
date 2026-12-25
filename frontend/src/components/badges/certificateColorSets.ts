// Certificate colour groups — mirrors backend `src/badges/certificate-color-sets.ts`.
// A curriculum picks one group (certificates without a curriculum pick their own);
// each certificate picks a level. Levels run lowest → highest.

export interface CertificateColorLevel {
  label: string;
  color: string;
}

export const CERTIFICATE_COLOR_SETS: Record<string, { name: string; levels: CertificateColorLevel[] }> = {
  SOCCER: {
    name: 'Soccer',
    levels: [
      { label: 'Novice', color: '#C6C7C5' },
      { label: 'Advanced Beginner', color: '#FFFFFF' },
      { label: 'Competent', color: '#FCE852' },
      { label: 'Proficient', color: '#FBB005' },
      { label: 'Expert', color: '#F4820C' },
    ],
  },
  GENERIC: {
    name: 'Generic ribbons',
    levels: [
      { label: '5th Place', color: '#007917' },
      { label: '4th Place', color: '#F4A200' },
      { label: '3rd Place', color: '#EFECE8' },
      { label: '2nd Place', color: '#A60606' },
      { label: '1st Place', color: '#092EA1' },
    ],
  },
  GYMNASTICS_1: {
    name: 'Gymnastics 1',
    levels: [
      { label: 'Award 1 (Red)', color: '#E21D23' },
      { label: 'Award 2 (Orange)', color: '#F26F1A' },
      { label: 'Award 3 (Yellow)', color: '#F8C714' },
      { label: 'Award 4 (Green)', color: '#109C38' },
      { label: 'Award 5 (Blue)', color: '#243E95' },
      { label: 'Award 6 (Purple)', color: '#89288E' },
      { label: 'Award 7 (Magenta)', color: '#DF2489' },
    ],
  },
  GYMNASTICS_2: {
    name: 'Gymnastics 2',
    levels: [
      { label: 'Bronze', color: '#CD7F32' },
      { label: 'Silver', color: '#C0C0C0' },
      { label: 'Gold', color: '#FFD700' },
      { label: 'Platinum', color: '#E5E4E2' },
      { label: 'Sapphire', color: '#0F52BA' },
      { label: 'Diamond', color: '#B9F2FF' },
    ],
  },
  KARATE: {
    name: 'Karate belts',
    levels: [
      { label: 'White Belt', color: '#F8F9FA' },
      { label: 'Yellow Belt', color: '#FACC15' },
      { label: 'Orange Belt', color: '#F97316' },
      { label: 'Red Belt', color: '#DC2626' },
      { label: 'Green Belt', color: '#16A34A' },
      { label: 'Blue Belt', color: '#1557C0' },
      { label: 'Purple Belt', color: '#8B1FA9' },
      { label: 'Brown Belt', color: '#7A4B2A' },
      { label: 'Black Belt', color: '#181818' },
    ],
  },
};

export const CERTIFICATE_COLOR_SET_KEYS = Object.keys(CERTIFICATE_COLOR_SETS);

export const certificateLevel = (setKey: string | null | undefined, level: number | null | undefined) =>
  (setKey && level && CERTIFICATE_COLOR_SETS[setKey]?.levels[level - 1]) || null;

const luminance = (hex: string) => {
  const m = hex.replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Readable text colour on top of `hex`. */
export const textOn = (hex: string) => (luminance(hex) > 0.45 ? '#1f1f1f' : '#ffffff');

/** Very light colours (white, cream, platinum…) need an outline to show on paper. */
export const isPale = (hex: string) => luminance(hex) > 0.75;

/** Mix `hex` toward white (amount > 0) or black (amount < 0), amount in -1…1. */
export const shade = (hex: string, amount: number) => {
  const m = hex.replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m;
  const target = amount > 0 ? 255 : 0;
  const a = Math.abs(amount);
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16);
    return Math.round(v + (target - v) * a)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${ch.join('')}`;
};

/** Shine streak direction: 90° = vertical streaks (was 135°, diagonal). */
export const SHINE_ANGLE = 90;

/** Metallic "shine": light streaks over the colour, darker edges. Pale colours get a silvery sheen. */
export const shineGradient = (hex: string, angle = SHINE_ANGLE) =>
  `linear-gradient(${angle}deg, ${shineStops(hex).map(([o, c]) => `${c} ${o * 100}%`).join(', ')})`;

/** The shine's colour stops ([offset 0–1, colour]) — shared by CSS and SVG gradients. */
export const shineStops = (hex: string): [number, string][] => [
  [0, shade(hex, -0.28)],
  [0.18, shade(hex, 0.45)],
  [0.36, hex],
  [0.52, shade(hex, -0.18)],
  [0.7, shade(hex, 0.55)],
  [0.84, hex],
  [1, shade(hex, -0.3)],
];

/** Sash / Swoosh band with Shine: a softer version of the shine (half the contrast), run diagonally. */
export const bandShineStops = (hex: string): [number, string][] => [
  [0, shade(hex, -0.14)],
  [0.2, shade(hex, 0.2)],
  [0.4, hex],
  [0.55, shade(hex, -0.08)],
  [0.72, shade(hex, 0.24)],
  [0.86, hex],
  [1, shade(hex, -0.15)],
];

/** Sash / Swoosh band without shine: darker toward the page corner, so it isn't a flat block. */
export const bandDepthStops = (hex: string): [number, string][] => [
  [0, shade(hex, -0.32)],
  [0.55, hex],
  [1, shade(hex, 0.16)],
];

/** Hairline between the band and the stripe: a light shade of the stripe. */
export const bandHairline = (stripe: string) => shade(stripe, 0.6);

/** Metal finishes of the drawn seal, in picker order. Stored as `sealColor` (the base hex). */
export const SEAL_METALS = [
  { key: 'GOLD', label: 'Gold', base: '#c9a84c', hi: '#fff4c8', light: '#f0d67c', dark: '#8a6b1e', deep: '#5a440f' },
  { key: 'SILVER', label: 'Silver', base: '#a8a9ad', hi: '#ffffff', light: '#e4e6ea', dark: '#6b6d72', deep: '#424448' },
  { key: 'BRONZE', label: 'Bronze', base: '#b0793d', hi: '#ffdcb4', light: '#e2a86c', dark: '#784a1c', deep: '#4c2d0f' },
] as const;
export type SealMetal = (typeof SEAL_METALS)[number];

/** Metal for a stored `sealColor`; null / anything else = gold (the default). */
export const sealMetal = (hex?: string | null): SealMetal =>
  SEAL_METALS.find((m) => m.base.toLowerCase() === hex?.toLowerCase()) ?? SEAL_METALS[0];
