import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

/** Label / value pairs on a profile card. Empty values show a dash. */
export default function DetailRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 3, rowGap: 1.25 }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {value || '—'}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
