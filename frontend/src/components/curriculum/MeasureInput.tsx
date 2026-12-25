import React, { useState } from 'react';
import { Box, InputAdornment, TextField, Typography } from '@mui/material';
import type { MeasureUnit } from '../../api/types';
import { MEASURE_UNIT_SHORT, formatMeasure, parseMeasure, sanitizeMeasureText } from './measure';

interface Props {
  unit: MeasureUnit;
  best: number | null;
  /** Pending (unsaved) value. */
  value: number | undefined;
  disabled?: boolean;
  /** No label / best caption — the row shows the best value itself. */
  compact?: boolean;
  /** Row-height input that lines up with the tracker's status buttons. */
  dense?: boolean;
  onChange: (v: number | undefined) => void;
}

// Record a measurement (e.g. handstand hold) for a measured curriculum item.
const MeasureInput: React.FC<Props> = ({ unit, best, value, disabled, compact, dense, onChange }) => {
  // Raw text so "12." / "12," survive while typing; a cleared value from the
  // parent (after save) empties it.
  const [text, setText] = useState('');
  const shown = parseMeasure(text) === value ? text : value != null ? String(value) : '';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <TextField
        label={compact ? undefined : 'Record'}
        placeholder={compact ? 'New record' : undefined}
        value={shown}
        disabled={disabled}
        onChange={(e) => {
          const next = sanitizeMeasureText(e.target.value);
          setText(next);
          onChange(parseMeasure(next));
        }}
        slotProps={{
          htmlInput: { inputMode: 'decimal', autoComplete: 'off' },
          input: { endAdornment: <InputAdornment position="end">{MEASURE_UNIT_SHORT[unit]}</InputAdornment> },
        }}
        sx={{
          width: compact ? '100%' : '8.5rem',
          ...(dense && {
            '& .MuiInputBase-root': { fontSize: '0.75rem', borderRadius: '0.5rem', pr: 1 },
            '& .MuiInputBase-input': { py: '0.4rem', px: 1 },
            '& .MuiInputAdornment-root p': { fontSize: '0.75rem' },
          }),
        }}
      />
      {!compact && (
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          Best: {best != null ? formatMeasure(best, unit) : '—'}
        </Typography>
      )}
    </Box>
  );
};

export default MeasureInput;
