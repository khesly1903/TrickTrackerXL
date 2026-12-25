import React, { useId } from 'react';
import { Box } from '@mui/material';
import { sealMetal } from './certificateColorSets';

const C = 50;
const polar = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)];
};
const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

// Pleated rosette edge: alternating outer / inner points around the centre.
const PLEATS = 36;
const ROSETTE = pts(Array.from({ length: PLEATS * 2 }, (_, i) => polar(i % 2 ? 41.5 : 46, (i / (PLEATS * 2)) * 360)));
// Flute lines from the bevel out to each pleat tip.
const FLUTES = Array.from({ length: PLEATS }, (_, i) => {
  const deg = (i / PLEATS) * 360;
  return { from: polar(37.5, deg), to: polar(45, deg), lit: i % 2 === 0 };
});
const BEADS = Array.from({ length: 44 }, (_, i) => polar(29.6, (i / 44) * 360));

const star = (cx: number, cy: number, r: number, inner = 0.42) =>
  pts(Array.from({ length: 10 }, (_, i) => {
    const rr = i % 2 ? r * inner : r;
    const a = (i / 10) * 2 * Math.PI;
    return [cx + rr * Math.sin(a), cy - rr * Math.cos(a)] as [number, number];
  }));

// Laurel leaves along the lower ring (left side; mirrored on the right).
const LEAVES = Array.from({ length: 6 }, (_, i) => {
  const deg = 200 + i * 17; // y-up degrees from 12 o'clock: 180 = bottom
  const [cx, cy] = polar(21.5, deg);
  // Along the arc, tips leaning outward.
  return { cx, cy, tilt: deg + 28 };
});
// Stem arc under the leaves (left; mirrored on the right).
const [sx0, sy0] = polar(19.8, 190);
const [sx1, sy1] = polar(19.8, 290);
const STEM = `M ${sx0.toFixed(2)} ${sy0.toFixed(2)} A 19.8 19.8 0 0 1 ${sx1.toFixed(2)} ${sy1.toFixed(2)}`;

// Ribbon tails; `across` = a line over the tail's width (left edge → right edge, square to its run).
const TAILS = [
  { points: '34,62 52,70 40,138 31,127 19,133', across: [25.5, 100, 46.4, 102.5] },
  { points: '66,62 48,70 60,138 69,127 81,133', across: [53.6, 102.5, 74.5, 100] },
];

/** Embossed: a light copy just below, the dark engraving on top. */
const Emboss: React.FC<{ light: string; dark: string; children: (fill: string) => React.ReactNode }> = ({ light, dark, children }) => (
  <>
    <g transform="translate(0 0.45)" opacity={0.85}>{children(light)}</g>
    <g>{children(dark)}</g>
  </>
);

/**
 * The academy seal: a pleated metal rosette (gold / silver / bronze) with an
 * embossed star and laurel, on two ribbon tails. 100×140 viewBox, sized by width.
 */
const CertificateSeal: React.FC<{ color?: string | null; ribbon?: string[] | null; width: string }> = ({ color, ribbon, width }) => {
  const id = useId().replace(/:/g, '');
  const m = sealMetal(color);
  // Custom ribbon: 1–3 hard-edged stripes along each tail; none = the metal.
  const stripes = (ribbon ?? []).slice(0, 3);
  const u = (name: string) => `url(#${id}-${name})`;
  return (
    <Box component="svg" viewBox="0 0 100 140" aria-hidden sx={{ width, display: 'block', overflow: 'visible' }}>
      <defs>
        {/* Vertical streaks, as the certificate shine. */}
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={m.dark} />
          <stop offset="0.22" stopColor={m.light} />
          <stop offset="0.42" stopColor={m.base} />
          <stop offset="0.62" stopColor={m.hi} />
          <stop offset="0.8" stopColor={m.base} />
          <stop offset="1" stopColor={m.dark} />
        </linearGradient>
        {/* Bevel: lit from above. */}
        <linearGradient id={`${id}-bevel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.5" stopColor={m.base} />
          <stop offset="1" stopColor={m.deep} />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.35" stopColor={m.light} />
          <stop offset="0.75" stopColor={m.base} />
          <stop offset="1" stopColor={m.dark} />
        </radialGradient>
        <linearGradient id={`${id}-ribbon`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={m.dark} />
          <stop offset="0.35" stopColor={m.base} />
          <stop offset="0.55" stopColor={m.light} />
          <stop offset="1" stopColor={m.dark} />
        </linearGradient>
        {/* Stripes run along each tail: the gradient crosses the tail's width (left → right). */}
        {TAILS.map((t, ti) => (
          <linearGradient key={ti} id={`${id}-stripes${ti}`} gradientUnits="userSpaceOnUse" x1={t.across[0]} y1={t.across[1]} x2={t.across[2]} y2={t.across[3]}>
            {stripes.flatMap((c, i) => [
              <stop key={`${i}a`} offset={i / stripes.length} stopColor={c} />,
              <stop key={`${i}b`} offset={(i + 1) / stripes.length} stopColor={c} />,
            ])}
          </linearGradient>
        ))}
        {/* Fabric fold shading over the stripes. */}
        <linearGradient id={`${id}-fold`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity={0.28} />
          <stop offset="0.5" stopColor="#fff" stopOpacity={0.18} />
          <stop offset="1" stopColor="#000" stopOpacity={0.28} />
        </linearGradient>
      </defs>

      {/* Ribbon tails behind the rosette, with V-cut ends. */}
      {TAILS.map((t, ti) => (
        <React.Fragment key={ti}>
          <polygon points={t.points} fill={stripes.length ? u(`stripes${ti}`) : u('ribbon')} />
          {stripes.length > 0 && <polygon points={t.points} fill={u('fold')} />}
          <polygon points={t.points} fill="none" stroke={stripes.length ? 'rgba(0,0,0,0.45)' : m.deep} strokeWidth={0.6} />
        </React.Fragment>
      ))}

      {/* Rosette with fluted pleats. */}
      <polygon points={ROSETTE} fill={u('rim')} stroke={m.dark} strokeWidth={0.5} strokeLinejoin="round" />
      {FLUTES.map((f, i) => (
        <line key={i} x1={f.from[0]} y1={f.from[1]} x2={f.to[0]} y2={f.to[1]}
          stroke={f.lit ? m.hi : m.deep} strokeWidth={0.5} opacity={f.lit ? 0.7 : 0.35} />
      ))}

      {/* Bevelled rim, groove, face. */}
      <circle cx={C} cy={C} r={37} fill={u('bevel')} stroke={m.dark} strokeWidth={0.4} />
      <circle cx={C} cy={C} r={33.6} fill={m.deep} />
      <circle cx={C} cy={C} r={32.8} fill={u('face')} />
      {BEADS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.75} fill={m.hi} stroke={m.dark} strokeWidth={0.2} />
      ))}
      <circle cx={C} cy={C} r={27} fill="none" stroke={m.dark} strokeWidth={0.5} opacity={0.6} />

      <Emboss light={m.hi} dark={m.dark}>
        {(fill) => (
          <>
            {/* Centre star and two small ones above it. */}
            <polygon points={star(C, 47, 11.5)} fill={fill} />
            <polygon points={star(39.5, 31.5, 2.6)} fill={fill} />
            <polygon points={star(60.5, 31.5, 2.6)} fill={fill} />
            <path d={STEM} fill="none" stroke={fill} strokeWidth={0.7} strokeLinecap="round" />
            <path d={STEM} transform="matrix(-1 0 0 1 100 0)" fill="none" stroke={fill} strokeWidth={0.7} strokeLinecap="round" />
            {LEAVES.map((l, i) => (
              <React.Fragment key={i}>
                <ellipse cx={l.cx} cy={l.cy} rx={3.4} ry={1.35} transform={`rotate(${l.tilt} ${l.cx} ${l.cy})`} fill={fill} />
                <ellipse cx={100 - l.cx} cy={l.cy} rx={3.4} ry={1.35} transform={`rotate(${-l.tilt} ${100 - l.cx} ${l.cy})`} fill={fill} />
              </React.Fragment>
            ))}
          </>
        )}
      </Emboss>
      {/* Star face catches the light. */}
      <polygon points={star(C, 47, 9.6)} fill={u('face')} opacity={0.9} />
    </Box>
  );
};

export default CertificateSeal;
