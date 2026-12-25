import React from 'react';
import { Box } from '@mui/material';
import type { CertificateCornerStyle } from '../../api/types';
import { bandDepthStops, bandHairline, bandShineStops, shade } from './certificateColorSets';
import { SHEET_WIDE_STYLES } from './certificateCornerStyles';

// Leaves along one stem: [x, y, angle] for the top-left corner's vertical branch.
const LAUREL_LEAVES: [number, number, number][] = [
  [17, 26, 35],
  [5, 34, -35],
  [17, 44, 35],
  [5, 52, -35],
  [17, 62, 35],
  [5, 70, -35],
];

// Sash: dark band across the page corner with a coloured stripe (polygons in a 100×100 box).
const SASH_DARK = '#1f1f1f';
const SASH_BAND = '0,0 100,0 0,100';
const SASH_STRIPE = '46,0 60,0 0,60 0,46';
// The stripe grown by a hair on each side: drawn under it as the light edge line.
const SASH_STRIPE_EDGE = '44.6,0 61.4,0 0,61.4 0,44.6';

/** Band fill, diagonal from the page corner (top-left = 0,0): soft shine (Shine on) or a depth shade. */
const BandGradient: React.FC<{ id: string; color: string; shine?: boolean }> = ({ id, color, shine }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    {(shine ? bandShineStops(color) : bandDepthStops(color)).map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
  </linearGradient>
);

/** One corner ornament, drawn for the top-left corner in a 100×100 box. */
const CornerArt: React.FC<{ style: CertificateCornerStyle; color: string; band?: string | null; shine?: boolean }> = ({
  style,
  color,
  band,
  shine,
}) => {
  const gid = `band${React.useId().replace(/:/g, '')}`;
  if (style === 'SASH') {
    return (
      <g transform="scale(0.8)">
        <defs><BandGradient id={gid} color={band || SASH_DARK} shine={shine} /></defs>
        <polygon points={SASH_BAND} fill={`url(#${gid})`} />
        <polygon points={SASH_STRIPE_EDGE} fill={bandHairline(color)} />
        <polygon points={SASH_STRIPE} fill={color} />
      </g>
    );
  }
  if (style === 'SWOOSH') {
    return (
      <g>
        <defs><BandGradient id={gid} color={band || SASH_DARK} shine={shine} /></defs>
        <path d={swooshDark(100, 100, 0, 0, 78)} fill={`url(#${gid})`} />
        <path d={swooshStripe(100, 100, 0, 0, 78)} fill="none" stroke={bandHairline(color)} strokeWidth={2.4} />
        <path d={swooshStripe(100, 100, 0, 0, 78)} fill={color} />
      </g>
    );
  }
  if (style === 'STEPPED') {
    return (
      <g fill="none" stroke={color} strokeLinecap="square">
        <path d={steppedCorner(8, 12)} strokeWidth={3} />
        <path d={steppedCorner(17, 12)} strokeWidth={1.4} />
        <rect x={10} y={10} width={8} height={8} fill={color} stroke="none" transform="rotate(45 14 14)" />
      </g>
    );
  }
  if (style === 'NOTCHED') {
    return (
      <g fill="none" stroke={color} strokeLinecap="square">
        <path d={notchedCorner(8, 30, 6)} strokeWidth={3} />
        <path d={notchedCorner(20, 22, 4)} strokeWidth={1.4} />
      </g>
    );
  }
  if (style === 'LAUREL') {
    return (
      <g fill={color} stroke={color}>
        <path d="M11 14 V80 M14 11 H80" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        {LAUREL_LEAVES.map(([x, y, a], i) => (
          <React.Fragment key={i}>
            <ellipse cx={x} cy={y} rx={7} ry={2.8} transform={`rotate(${a + 90} ${x} ${y})`} stroke="none" />
            {/* Mirror onto the horizontal branch. */}
            <ellipse cx={y} cy={x} rx={7} ry={2.8} transform={`rotate(${-a} ${y} ${x})`} stroke="none" />
          </React.Fragment>
        ))}
        <circle cx={11} cy={11} r={5} stroke="none" />
        <circle cx={11} cy={11} r={8.5} fill="none" strokeWidth={1} />
        <circle cx={11} cy={84} r={2.2} stroke="none" />
        <circle cx={84} cy={11} r={2.2} stroke="none" />
      </g>
    );
  }
  if (style === 'DECO') {
    return (
      <g fill="none" stroke={color} strokeLinecap="square">
        <path d="M4 78 V4 H78" strokeWidth={2.6} />
        <path d="M11 60 V11 H60" strokeWidth={1.4} />
        <path d="M18 42 V18 H42" strokeWidth={1} />
        <path d="M52 18 A34 34 0 0 1 18 52" strokeWidth={0.9} />
        {[22, 45, 68].map((deg) => {
          const r = (deg * Math.PI) / 180;
          return (
            <line key={deg} x1={18} y1={18} x2={18 + 30 * Math.cos(r)} y2={18 + 30 * Math.sin(r)} strokeWidth={0.9} />
          );
        })}
        <path d="M18 10 L26 18 L18 26 L10 18 Z" fill={color} stroke="none" />
        <rect x={74} y={1.5} width={5} height={5} fill={color} stroke="none" transform="rotate(45 76.5 4)" />
        <rect x={1.5} y={74} width={5} height={5} fill={color} stroke="none" transform="rotate(45 4 76.5)" />
      </g>
    );
  }
  // FLOURISH: classic bracket with scrolls and a leaf.
  return (
    <g fill="none" stroke={color} strokeLinecap="round">
      <path d="M7 58 V7 H58" strokeWidth={2.4} />
      <path d="M15 42 V15 H42" strokeWidth={1} />
      <path d="M7 58 C7 74 22 80 28 70 C32 63 24 57 19 63" strokeWidth={1.8} />
      <path d="M58 7 C74 7 80 22 70 28 C63 32 57 24 63 19" strokeWidth={1.8} />
      <path d="M22 22 C34 25 41 33 46 46 C33 41 25 34 22 22 Z" fill={color} stroke="none" />
      <path d="M15 42 C15 50 20 53 24 50" strokeWidth={1} />
      <path d="M42 15 C50 15 53 20 50 24" strokeWidth={1} />
      <circle cx={7} cy={7} r={4} fill={color} stroke="none" />
    </g>
  );
};

/**
 * Top-left corner of a notched frame line at `inset`: a short step, then a concave
 * quarter circle of radius `r` (swatch only, open ends).
 */
const notchedCorner = (inset: number, r: number, step: number) => {
  const i = inset;
  return `M${i} 100 V${i + r + step} H${i + step} A${r} ${r} 0 0 0 ${i + r + step} ${i + step} V${i} H100`;
};

/**
 * A full notched frame line (mm), clockwise, for a w×h box: at each corner a step of
 * `step`, then a concave quarter circle of radius `r` centred `step` in from the corner.
 */
const notchedFrame = (w: number, h: number, i: number, r: number, step: number) => {
  const a = r + step;
  const arc = (x: number, y: number) => `A${r} ${r} 0 0 0 ${x} ${y}`;
  return [
    `M${i + a} ${i} H${w - i - a}`,
    `V${i + step} ${arc(w - i - step, i + a)} H${w - i}`,
    `V${h - i - a} H${w - i - step} ${arc(w - i - a, h - i - step)} V${h - i}`,
    `H${i + a} V${h - i - step} ${arc(i + step, h - i - a)} H${i}`,
    `V${i + a} H${i + step} ${arc(i + a, i + step)} Z`,
  ].join(' ');
};

// Swoosh: curved dark wave + coloured stripe sweeping across a corner. Drawn for the
// top-left corner of a w×h box (ox, oy = that corner), size `s`.
const swooshDark = (_w: number, _h: number, ox: number, oy: number, s: number) =>
  `M${ox} ${oy} H${ox + s} Q${ox + s * 0.3} ${oy + s * 0.22} ${ox} ${oy + s * 0.82} Z`;
const swooshStripe = (_w: number, _h: number, ox: number, oy: number, s: number) =>
  `M${ox + s * 1.08} ${oy} Q${ox + s * 0.36} ${oy + s * 0.3} ${ox} ${oy + s * 0.98} V${oy + s * 0.88} ` +
  `Q${ox + s * 0.31} ${oy + s * 0.25} ${ox + s * 0.97} ${oy} Z`;

/** Swoosh waves over the top-left and bottom-right page corners (w×h mm sheet). */
export const CertificateSwoosh: React.FC<{ width: number; height: number; size: number; color: string; band?: string | null; shine?: boolean }> = ({
  width,
  height,
  size,
  color,
  band,
  shine,
}) => {
  const id = React.useId().replace(/:/g, '');
  const stripe = shine ? `url(#${id}-stripe)` : color;
  const corner = (
    <>
      <path d={swooshDark(width, height, 0, 0, size)} fill={`url(#${id}-band)`} />
      {/* Hairline: stroke under the stripe, only its outer half shows. */}
      <path d={swooshStripe(width, height, 0, 0, size)} fill="none" stroke={bandHairline(color)} strokeWidth={size * 0.03} />
      <path d={swooshStripe(width, height, 0, 0, size)} fill={stripe} />
    </>
  );
  return (
    <Box
      component="svg"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
    >
      <defs>
        <BandGradient id={`${id}-band`} color={band || SASH_DARK} shine={shine} />
        {shine && (
          <linearGradient id={`${id}-stripe`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={shade(color, 0.45)} />
            <stop offset="0.5" stopColor={color} />
            <stop offset="1" stopColor={shade(color, -0.25)} />
          </linearGradient>
        )}
      </defs>
      {corner}
      <g transform={`rotate(180 ${width / 2} ${height / 2})`}>{corner}</g>
    </Box>
  );
};

/** Top-left corner of a stepped (two-step, inward) frame line at `inset` (swatch only). */
const steppedCorner = (i: number, s: number) =>
  `M${i} 100 V${i + 2 * s} H${i + s} V${i + s} H${i + 2 * s} V${i} H100`;

/** A full stepped frame line (mm), clockwise, for a w×h box: two square steps per corner. */
const steppedFrame = (w: number, h: number, i: number, s: number) =>
  [
    `M${i + 2 * s} ${i} H${w - i - 2 * s}`,
    `V${i + s} H${w - i - s} V${i + 2 * s} H${w - i}`,
    `V${h - i - 2 * s} H${w - i - s} V${h - i - s} H${w - i - 2 * s} V${h - i}`,
    `H${i + 2 * s} V${h - i - s} H${i + s} V${h - i - 2 * s} H${i}`,
    `V${i + 2 * s} H${i + s} V${i + s} H${i + 2 * s} Z`,
  ].join(' ');

/** Double stepped frame line with a diamond in each corner, filling a positioned w×h (mm) container. */
export const SteppedFrame: React.FC<{ width: number; height: number; color: string; step: number }> = ({
  width,
  height,
  color,
  step,
}) => {
  const d = 2.2 + step / 2;
  return (
    <Box
      component="svg"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <path d={steppedFrame(width, height, 2.2, step)} fill="none" stroke={color} strokeWidth={0.9} />
      <path d={steppedFrame(width, height, 4.4, step)} fill="none" stroke={color} strokeWidth={0.35} />
      {[
        [d, d],
        [width - d, d],
        [d, height - d],
        [width - d, height - d],
      ].map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x - 1.4}
          y={y - 1.4}
          width={2.8}
          height={2.8}
          fill={color}
          transform={`rotate(45 ${x} ${y})`}
        />
      ))}
    </Box>
  );
};

/** Double notched frame line filling a positioned w×h (mm) container. */
export const NotchedFrame: React.FC<{ width: number; height: number; color: string; notch: number }> = ({
  width,
  height,
  color,
  notch,
}) => (
  <Box
    component="svg"
    viewBox={`0 0 ${width} ${height}`}
    aria-hidden
    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
  >
    <path d={notchedFrame(width, height, 2.2, notch, 2.2)} fill="none" stroke={color} strokeWidth={0.9} />
    <path d={notchedFrame(width, height, 4.4, notch + 2.2, 0)} fill="none" stroke={color} strokeWidth={0.35} />
  </Box>
);

/** Dark band + coloured stripe across the top-left and bottom-right page corners. */
export const CertificateSash: React.FC<{ color: string; band?: string | null; shine?: boolean; background?: string; size: string }> = ({
  color,
  band,
  shine,
  background,
  size,
}) => (
  <>
    {(['top-left', 'bottom-right'] as const).map((corner) => {
      const flip = corner === 'bottom-right';
      const pos = flip ? { bottom: 0, right: 0 } : { top: 0, left: 0 };
      const clip = (pts: string) =>
        `polygon(${pts
          .split(' ')
          .map((pt) => {
            const [x, y] = pt.split(',').map(Number);
            return flip ? `${100 - x}% ${100 - y}%` : `${x}% ${y}%`;
          })
          .join(', ')})`;
      return (
        <React.Fragment key={corner}>
          <Box
            sx={{
              position: 'absolute',
              ...pos,
              width: size,
              height: size,
              // Diagonal from the page corner: soft shine, or darker toward the corner.
              background: `linear-gradient(${flip ? 315 : 135}deg, ${(shine ? bandShineStops : bandDepthStops)(band || SASH_DARK)
                .map(([o, c]) => `${c} ${o * 100}%`)
                .join(', ')})`,
              clipPath: clip(SASH_BAND),
              zIndex: 1,
            }}
          />
          <Box
            sx={{ position: 'absolute', ...pos, width: size, height: size, bgcolor: bandHairline(color), clipPath: clip(SASH_STRIPE_EDGE), zIndex: 1 }}
          />
          <Box
            sx={{
              position: 'absolute',
              ...pos,
              width: size,
              height: size,
              background: background ?? color,
              clipPath: clip(SASH_STRIPE),
              zIndex: 1,
            }}
          />
        </React.Fragment>
      );
    })}
  </>
);

/** The ornament in all four corners of a positioned container (mirrored per corner). */
const CertificateCorners: React.FC<{ style: CertificateCornerStyle; color: string; size?: string; inset?: string }> = ({
  style,
  color,
  size = '24mm',
  inset = '1.6mm',
}) =>
  // Sash and notched frames span the sheet, drawn by CertificateSheet itself.
  SHEET_WIDE_STYLES.includes(style) ? null : (
  <>
    {(
      [
        { top: inset, left: inset, t: 'none' },
        { top: inset, right: inset, t: 'scaleX(-1)' },
        { bottom: inset, left: inset, t: 'scaleY(-1)' },
        { bottom: inset, right: inset, t: 'scale(-1, -1)' },
      ] as const
    ).map(({ t, ...pos }, i) => (
      <Box
        key={i}
        component="svg"
        viewBox="0 0 100 100"
        aria-hidden
        sx={{ position: 'absolute', ...pos, width: size, height: size, transform: t, pointerEvents: 'none' }}
      >
        <CornerArt style={style} color={color} />
      </Box>
    ))}
  </>
);

/** Small swatch of one ornament, for pickers. */
export const CornerSwatch: React.FC<{ style: CertificateCornerStyle; color: string; band?: string | null; shine?: boolean; size?: number }> = ({
  style,
  color,
  band,
  shine,
  size = 36,
}) => (
  <Box component="svg" viewBox="0 0 100 100" aria-hidden sx={{ width: size, height: size, display: 'block' }}>
    <CornerArt style={style} color={color} band={band} shine={shine} />
  </Box>
);

export default CertificateCorners;
