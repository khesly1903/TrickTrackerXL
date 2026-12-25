import { Box, Tooltip } from '@mui/material';
import { STATUS_DOTS } from './skillStatus';

// Colored status indicator for a skill's progress. Shared across the
// student's own tracker view and the parent's per-child views. An unassessed
// skill (status 0) is an empty outlined dot with no label.
export default function StatusDot({ status }: { status: number }) {
  const dot = STATUS_DOTS.find((d) => d.value === status);
  const circle = (
    <Box
      sx={{
        width: 20,
        height: 20,
        borderRadius: '50%',
        backgroundColor: dot?.color ?? 'transparent',
        border: dot ? 0 : 1,
        borderColor: 'divider',
        flexShrink: 0,
      }}
    />
  );
  return dot ? <Tooltip title={dot.label} placement="top">{circle}</Tooltip> : circle;
}
