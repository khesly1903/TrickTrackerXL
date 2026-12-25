import React from 'react';
import { Box, Typography } from '@mui/material';
import { STATUS_SEGMENTS } from './trackerProgress';

// Colour key for the DistributionBar segments, listed from least to most progress.
const StatusLegend: React.FC = () => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5 }}>
    {[...STATUS_SEGMENTS].reverse().filter((seg) => seg.key !== 'unset').map((seg) => (
      <Box key={seg.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Box
          sx={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: seg.color,
          }}
        />
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          {seg.label}
        </Typography>
      </Box>
    ))}
  </Box>
);

export default StatusLegend;
