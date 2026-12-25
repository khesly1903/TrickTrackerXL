import React from 'react';
import { Box, Tooltip, Typography, alpha } from '@mui/material';
import type { BadgeKind, BadgeShape } from '../../api/types';
import { BADGE_ICONS, SHAPE_CLIP } from './badgeUtils';
import { isPale, shineGradient } from './certificateColorSets';

interface Props {
  icon: string;
  color: string;
  kind?: BadgeKind;
  shape?: BadgeShape;
  /** Uploaded artwork; replaces the icon. */
  imageData?: string | null;
  /** contain: show the whole picture (logos); cover: fill the shape (default). */
  fit?: 'cover' | 'contain';
  size?: number;
  /** Shown under the medal. */
  label?: string;
  /** Filled ribbon line (placeholders already resolved). */
  ribbon?: string;
  caption?: string;
  tooltip?: React.ReactNode;
  muted?: boolean;
  /** Metallic gradient instead of a flat colour. */
  shine?: boolean;
  onClick?: () => void;
}

// Badge medal in the designer's shape.
const BadgeMedal: React.FC<Props> = ({
  icon,
  color,
  kind = 'BADGE',
  shape,
  imageData,
  fit = 'cover',
  size = 56,
  label,
  ribbon,
  caption,
  tooltip,
  muted,
  shine,
  onClick,
}) => {
  const Icon = BADGE_ICONS[icon] ?? BADGE_ICONS.award;
  const cert = kind === 'CERTIFICATE';
  const effective: BadgeShape = shape ?? (cert ? 'SQUARE' : 'CIRCLE');
  const clip = SHAPE_CLIP[effective];
  // Certificates and uploaded artwork print clean: no glow, no inner edge.
  const plain = cert || !!imageData;
  const medal = (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        filter: `${muted ? 'grayscale(1) ' : ''}${plain ? '' : `drop-shadow(0 0 3px ${alpha(color, 0.45)})`}` || undefined,
        opacity: muted ? 0.5 : 1,
      }}
    >
      <Box
        sx={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          // Dark icon on very light colours (white belt, platinum…).
          color: isPale(color) ? '#3a3a3a' : '#fff',
          background: imageData
            ? 'transparent'
            : shine
              ? shineGradient(color)
              : `linear-gradient(145deg, ${alpha(color, 0.8)}, ${color})`,
          boxShadow: shine && !plain ? 'inset 0 0 0 1px rgba(255,255,255,0.45)' : undefined,
          borderRadius: effective === 'CIRCLE' ? '50%' : effective === 'SQUARE' ? '0.6rem' : 0,
          clipPath: clip,
          overflow: 'hidden',
        }}
      >
        {imageData ? (
          <Box component="img" src={imageData} alt="" sx={{ width: '100%', height: '100%', objectFit: fit }} />
        ) : (
          <Icon size={size * (effective === 'STAR' ? 0.36 : 0.5)} />
        )}
      </Box>
    </Box>
  );
  const body = (
    <Box
      onClick={onClick}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: label ? Math.max(size + 32, 96) : size,
        textAlign: 'center',
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      {medal}
      {ribbon && (
        <Box
          sx={{
            mt: 0.75,
            px: 1,
            py: 0.125,
            borderRadius: '0.3rem',
            bgcolor: color,
            color: '#fff',
            fontSize: '0.62rem',
            fontWeight: 700,
            lineHeight: 1.4,
            maxWidth: '100%',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {ribbon}
        </Box>
      )}
      {label && (
        <Typography variant="caption" fontWeight={700} sx={{ mt: 0.75, lineHeight: 1.2 }}>
          {label}
        </Typography>
      )}
      {caption && (
        <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2, fontSize: '0.68rem' }}>
          {caption}
        </Typography>
      )}
    </Box>
  );
  return tooltip ? <Tooltip title={tooltip}>{body}</Tooltip> : body;
};

export default BadgeMedal;
