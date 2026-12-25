import React from 'react';
import { Box, ButtonBase, Link, Tooltip, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import type { AcademyProfile, BadgeShape, CertificateMedalLogo } from '../../api/types';
import BadgeMedal from './BadgeMedal';

interface Props {
  academy: AcademyProfile | null;
  value: CertificateMedalLogo | null;
  color: string;
  shape: BadgeShape;
  onChange: (logo: CertificateMedalLogo | null) => void;
}

const LOGOS: { value: CertificateMedalLogo; field: 'logoUrl' | 'logoDarkUrl'; label: string; bg: string }[] = [
  { value: 'LIGHT', field: 'logoUrl', label: 'Light', bg: '#ffffff' },
  { value: 'DARK', field: 'logoDarkUrl', label: 'Dark', bg: '#16181d' },
];

/** The academy's logos (from Settings) as medal choices; linked, so a new logo shows up. */
const AcademyLogoPicker: React.FC<Props> = ({ academy, value, color, shape, onChange }) => {
  const logos = LOGOS.filter((l) => academy?.[l.field]);
  const missing = value && academy && !academy[LOGOS.find((l) => l.value === value)!.field];

  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        Academy logo
      </Typography>
      {logos.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          No academy logo yet.{' '}
          <Link component={RouterLink} to="/settings" target="_blank" rel="noopener">
            Add one in Settings
          </Link>{' '}
          to use it as the medal.
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
          {logos.map((l) => {
            const selected = value === l.value;
            return (
              <Tooltip key={l.value} title={selected ? 'Click again to use the icon / image instead' : `${l.label} logo`}>
                <ButtonBase
                  onClick={() => onChange(selected ? null : l.value)}
                  aria-pressed={selected}
                  aria-label={`${l.label} academy logo`}
                  sx={{
                    flexDirection: 'column',
                    gap: 0.25,
                    p: 0.5,
                    borderRadius: '0.5rem',
                    border: 2,
                    borderColor: selected ? color : 'transparent',
                  }}
                >
                  {/* Shown on the background the logo is made for. */}
                  <Box sx={{ width: 48, height: 48, borderRadius: '0.4rem', bgcolor: l.bg, display: 'grid', placeItems: 'center', border: '1px solid', borderColor: 'divider' }}>
                    <BadgeMedal icon="award" color={color} shape={shape} imageData={academy![l.field]} fit="contain" size={40} />
                  </Box>
                  {/* Only label them when there's a choice. */}
                  {logos.length > 1 && (
                    <Typography variant="caption" sx={{ lineHeight: 1.2 }}>
                      {l.label}
                    </Typography>
                  )}
                </ButtonBase>
              </Tooltip>
            );
          })}
        </Box>
      )}
      {value === 'DARK' && !missing && (
        <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 0.5 }}>
          Made for dark backgrounds — check it shows up on the paper in the preview.
        </Typography>
      )}
      {missing && (
        <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 0.5 }}>
          The chosen logo was removed in Settings, so the icon / image is used.
        </Typography>
      )}
    </Box>
  );
};

export default AcademyLogoPicker;
