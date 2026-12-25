import React from 'react';
import { Box, Typography, Tooltip } from '@mui/material';
import type { TrackerStatusDistribution } from '../../api/classes.api';
import { STATUS_SEGMENTS } from './trackerProgress';

// Without a label the header shows two figures instead: "% attempted" (complete) and "% mastered".
const DistributionBar: React.FC<{
  label?: React.ReactNode;
  rate: number | null;
  dist: TrackerStatusDistribution | undefined;
}> = ({ label, rate, dist }) => {
  const total = dist ? dist.unset + dist.notYet + dist.gettingThere + dist.mastered : 0;
  // "Complete" = the filled part of the bar: any item with a status, not only Mastered.
  const complete = total > 0 ? Math.round(((total - dist!.unset) / total) * 100) : null;
  const mastered = total > 0 ? Math.round((dist!.mastered / total) * 100) : null;
  return (
    <Tooltip
      title={
        total > 0 ? (
          <Box>
            {STATUS_SEGMENTS.map((seg) => (
              <Box key={seg.key}>
                {seg.label}: {dist![seg.key]}
              </Box>
            ))}
            {rate !== null && <Box sx={{ mt: 0.5 }}>{rate}% mastered</Box>}
          </Box>
        ) : (
          'No items yet'
        )
      }
    >
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
          {label !== undefined ? (
            <>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                {label}
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                {complete !== null ? `${complete}% complete` : '—'}
              </Typography>
            </>
          ) : (
            <>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                {complete !== null ? `${complete}% attempted` : '—'}
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700, color: '#66bb6a' }}>
                {mastered !== null ? `${mastered}% mastered` : '—'}
              </Typography>
            </>
          )}
        </Box>
        <Box
          sx={{
            display: 'flex',
            height: 8,
            borderRadius: 4,
            overflow: 'hidden',
            bgcolor: 'action.hover',
          }}
        >
          {total > 0 &&
            STATUS_SEGMENTS.filter((seg) => seg.key !== 'unset').map((seg) =>
              dist![seg.key] > 0 ? (
                <Box key={seg.key} sx={{ width: `${(dist![seg.key] / total) * 100}%`, bgcolor: seg.color }} />
              ) : null,
            )}
        </Box>
      </Box>
    </Tooltip>
  );
};

export default DistributionBar;
