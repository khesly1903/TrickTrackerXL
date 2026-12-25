import React from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { CERTIFICATE_COLOR_SETS } from './certificateColorSets';

// Group name + its colours as a swatch strip (lowest → highest).
const ColorSetLabel: React.FC<{ setKey: string }> = ({ setKey }) => {
  const set = CERTIFICATE_COLOR_SETS[setKey];
  if (!set) return <>{setKey}</>;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Typography variant="body2" noWrap>
        {set.name}
      </Typography>
      <Box sx={{ display: 'flex', ml: 'auto' }}>
        {set.levels.map((l) => (
          <Tooltip key={l.label} title={l.label}>
            <Box
              sx={{
                width: 14,
                height: 14,
                bgcolor: l.color,
                border: '1px solid rgba(0,0,0,0.25)',
                '&:not(:first-of-type)': { ml: '-3px' },
                borderRadius: '50%',
              }}
            />
          </Tooltip>
        ))}
      </Box>
    </Box>
  );
};

export default ColorSetLabel;
