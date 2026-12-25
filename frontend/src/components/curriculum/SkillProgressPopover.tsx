import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Lock, Star } from 'lucide-react';
import type { MeasureUnit } from '../../api/types';
import MeasureInput from './MeasureInput';
import { formatMeasure } from './measure';

const GOLD = '#C9A84C';
const OPTIONS = [
  { value: 1, color: '#9e9e9e', label: 'Just started' },
  { value: 2, color: '#ffa726', label: 'Getting there' },
  { value: 3, color: '#66bb6a', label: 'Mastered' },
];

export interface SkillProgressTarget {
  /** StudentClassSkill id — what gets saved. */
  recordId: string;
  name: string;
  isTrick: boolean;
  savedStatus: number;
  /** Starting point (saved status, or an unsaved change from the list view). */
  status: number;
  lockReasons?: string[];
  /** STRICT + locked: can't go above the saved status. */
  blockedAboveSaved?: boolean;
  measure?: { unit: MeasureUnit; target: number | null; best: number | null };
}

interface Props {
  anchor: { top: number; left: number } | null;
  target: SkillProgressTarget | null;
  disabled?: boolean;
  onClose: () => void;
  onSave: (recordId: string, dto: { status: number; value?: number }) => Promise<void>;
}

// Quick edit for one item from a student's progress map: pick the progress,
// record a result for measured items, save just this item.
const SkillProgressPopover: React.FC<Props> = ({ anchor, target, disabled, onClose, onSave }) => (
  <Popover
    open={!!anchor && !!target}
    onClose={onClose}
    anchorReference="anchorPosition"
    anchorPosition={anchor ?? undefined}
    transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    slotProps={{ paper: { sx: { width: 300, borderRadius: '0.75rem' } } }}
  >
    {/* Remounted per item so the draft starts fresh. */}
    {target && <Body key={target.recordId} target={target} disabled={disabled} onClose={onClose} onSave={onSave} />}
  </Popover>
);

const Body: React.FC<{
  target: SkillProgressTarget;
  disabled?: boolean;
  onClose: () => void;
  onSave: Props['onSave'];
}> = ({ target, disabled, onClose, onSave }) => {
  const [status, setStatus] = useState(target.status);
  const [value, setValue] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const m = target.measure;
  const reachesTarget = m?.target != null && value !== undefined && value >= m.target;
  const canAutoMaster = reachesTarget && !target.blockedAboveSaved && target.savedStatus < 3;

  const changeValue = (v: number | undefined) => {
    setValue(v);
    // Reaching the target selects Mastered; dropping back restores the start.
    if (m?.target != null && !target.blockedAboveSaved && target.savedStatus < 3) {
      if (v !== undefined && v >= m.target) setStatus(3);
      else if (status === 3 && target.status < 3) setStatus(target.status);
    }
  };

  const dirty = status !== target.savedStatus || value !== undefined;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave(target.recordId, { status, ...(value !== undefined && { value }) });
      onClose();
    } catch (e) {
      const msg = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Failed to save.'));
      setSaving(false);
    }
  };

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          {target.isTrick && <Star size={15} fill={GOLD} color={GOLD} />}
          <Typography variant="subtitle1" fontWeight={800} sx={{ lineHeight: 1.3 }}>
            {target.name}
          </Typography>
        </Box>
        {!!target.lockReasons?.length && (
          <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, color: target.blockedAboveSaved ? 'text.secondary' : 'warning.main' }}>
            <Lock size={13} style={{ marginTop: 2, flexShrink: 0 }} />
            <Typography variant="caption">
              {target.blockedAboveSaved ? 'Locked — ' : 'Locked (can still be updated) — '}
              {target.lockReasons.join('; ')}
            </Typography>
          </Box>
        )}
      </Box>

      <Box>
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          PROGRESS
        </Typography>
        <ToggleButtonGroup
          orientation="vertical"
          exclusive
          fullWidth
          value={status}
          disabled={disabled || saving}
          // Clicking the selected status again clears it (unassessed).
          onChange={(_e, v: number | null) => setStatus(v ?? 0)}
          sx={{ mt: 0.5 }}
        >
          {OPTIONS.map((o) => (
            <ToggleButton
              key={o.value}
              value={o.value}
              disabled={target.blockedAboveSaved && o.value > target.savedStatus}
              sx={{ justifyContent: 'flex-start', gap: 1.25, textTransform: 'none', py: 0.75 }}
            >
              <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: o.color, flexShrink: 0 }} />
              {o.label}
              {o.value === target.savedStatus && (
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                  current
                </Typography>
              )}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {m && (
        <>
          <Divider />
          <Box>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              NEW RESULT
            </Typography>
            <Box sx={{ mt: 0.75 }}>
              <MeasureInput unit={m.unit} best={m.best} value={value} disabled={disabled || saving} onChange={changeValue} compact />
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Best: {m.best != null ? formatMeasure(m.best, m.unit) : '—'}
              {m.target != null && ` · Target: ${formatMeasure(m.target, m.unit)}`}
            </Typography>
            {canAutoMaster && (
              <Typography variant="caption" sx={{ display: 'block', color: '#43a047', fontWeight: 600 }}>
                Target reached — will be marked Mastered
              </Typography>
            )}
          </Box>
        </>
      )}

      {error && <Alert severity="error">{error}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={save}
          disabled={disabled || !dirty || saving}
          startIcon={saving ? <CircularProgress size={14} /> : undefined}
        >
          Save
        </Button>
      </Box>
    </Box>
  );
};

export default SkillProgressPopover;
