import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  DialogActions,
  DialogContent,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import AppDialog from '../../../components/AppDialog';
import { Link as RouterLink } from 'react-router-dom';
import { Star } from 'lucide-react';
import DialogHeaderWithClose from '../../../components/DialogHeaderWithClose';
import {
  getClassCurriculumImpact,
  getCurricula,
  setClassCurriculum,
} from '../../../api/curricula.api';
import type { ClassCurriculumImpact, Curriculum } from '../../../api/types';

const GOLD = '#C9A84C';

// ─── Confirm dialog ───────────────────────────────────────────────────────────

interface ConfirmProps {
  open: boolean;
  classId: string;
  className: string;
  /** Curriculum the class would switch to (null = unlink). */
  next: Pick<Curriculum, 'id' | 'name'> | null;
  onClose: () => void;
  onDone: (curriculumId: string | null) => void;
}

// Linking is meant to happen once. A first link only seeds progress rows; replacing
// or unlinking deletes every student's skill progress + history in this class, so
// that path makes the user type the class name.
export const ConfirmCurriculumChangeDialog: React.FC<ConfirmProps> = ({
  open,
  classId,
  className,
  next,
  onClose,
  onDone,
}) => {
  const [impact, setImpact] = useState<ClassCurriculumImpact | null>(null);
  const [typed, setTyped] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setImpact(null);
    setTyped('');
    setError(null);
    getClassCurriculumImpact(classId)
      .then(setImpact)
      .catch(() => setError('Failed to load what this change affects.'));
  }, [open, classId]);

  const replacing = !!impact?.curriculumId;
  // Typing the class name is only demanded when there is real progress to lose.
  const needsTyping = replacing && (impact?.progressCount ?? 0) > 0;
  const canConfirm = !!impact && (!needsTyping || typed.trim() === className.trim());

  const handleConfirm = async () => {
    setSaving(true);
    setError(null);
    try {
      await setClassCurriculum(classId, next?.id ?? null);
      onDone(next?.id ?? null);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err?.response?.data?.message ?? 'Failed to change the curriculum.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogHeaderWithClose onClose={onClose}>
        {replacing ? 'Change curriculum' : 'Link curriculum'}
      </DialogHeaderWithClose>
      <DialogContent>
        {!impact && !error && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={24} />
          </Box>
        )}
        {impact && !replacing && (
          <Alert severity="warning">
            <strong>{next?.name}</strong> will be linked to <strong>{className}</strong>
            {impact.activeEnrollmentCount > 0 &&
              ` and its skills added for ${impact.activeEnrollmentCount} enrolled student(s)`}
            . This is meant to be set once: changing it later deletes all skill progress of this class.
          </Alert>
        )}
        {impact && replacing && (
          <>
            <Alert severity="error" sx={{ mb: 2 }}>
              {next ? (
                <>Switching <strong>{className}</strong> to <strong>{next.name}</strong> </>
              ) : (
                <>Unlinking the curriculum from <strong>{className}</strong> </>
              )}
              permanently deletes all skill progress and history in this class
              {impact.progressCount > 0
                ? ` — ${impact.progressCount} progress record(s) across ${impact.studentsWithProgress} student(s).`
                : ' (no student has progress yet).'}{' '}
              {next && 'Every enrolled student starts the new curriculum from zero.'} This cannot be undone.
              Earned badges and certificates are kept.
            </Alert>
            {needsTyping && (
              <TextField
                fullWidth
                label={`Type "${className}" to confirm`}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoFocus
              />
            )}
          </>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={replacing ? 'error' : 'primary'}
          onClick={handleConfirm}
          disabled={!canConfirm || saving}
          startIcon={saving ? <CircularProgress size={14} /> : undefined}
        >
          {replacing ? (next ? 'Delete progress & switch' : 'Delete progress & unlink') : 'Link'}
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

// ─── Read-only tree preview ───────────────────────────────────────────────────

export const CurriculumPreview: React.FC<{ curriculum: Curriculum }> = ({ curriculum }) => {
  if (curriculum.stages.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        This curriculum has no stages yet.
      </Typography>
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      {curriculum.stages.map((stage) => (
        <Box key={stage.id}>
          <Typography variant="subtitle2" fontWeight={700}>
            {stage.name}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
            {(stage.skills ?? []).length === 0 && (
              <Typography variant="caption" color="text.secondary">
                No skills yet.
              </Typography>
            )}
            {(stage.skills ?? []).map((sk) => {
              const isTrick = sk.type === 'TRICK';
              return (
                <Chip
                  key={sk.id}
                  label={sk.name}
                  variant="outlined"
                  icon={isTrick ? <Star size={12} fill={GOLD} color={GOLD} /> : undefined}
                  sx={isTrick ? { borderColor: GOLD, color: GOLD, '& .MuiChip-icon': { color: GOLD } } : undefined}
                />
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

// ─── Picker ───────────────────────────────────────────────────────────────────

interface PickerProps {
  value: string | null;
  /** Create mode: local state only. Edit mode (classId set): called once the server change succeeded. */
  onChange: (curriculumId: string | null) => void;
  /** Edit mode — changes are applied right away, after confirmation. */
  classId?: string;
  className?: string;
}

const NONE = '__none__';

const CurriculumPicker: React.FC<PickerProps> = ({ value, onChange, classId, className }) => {
  const [curricula, setCurricula] = useState<Curriculum[] | null>(null);
  const [pending, setPending] = useState<Curriculum | null | undefined>(undefined);

  useEffect(() => {
    // Inactive ones stay listed so a class already on one still shows it.
    getCurricula(true)
      .then(setCurricula)
      .catch(() => setCurricula([]));
  }, []);

  const selected = curricula?.find((c) => c.id === value) ?? null;
  const options = (curricula ?? []).filter((c) => c.isActive || c.id === value);

  const handleSelect = (raw: string) => {
    const id = raw === NONE ? null : raw;
    if (id === value) return;
    if (!classId) {
      onChange(id);
      return;
    }
    setPending(id ? (curricula?.find((c) => c.id === id) ?? null) : null);
  };

  return (
    <Box>
      <TextField
        select
        fullWidth
        label="Curriculum"
        value={curricula ? (value ?? NONE) : NONE}
        onChange={(e) => handleSelect(e.target.value)}
        disabled={!curricula}
        helperText={
          <>
            Stages, skills and tricks come from the curriculum.{' '}
            <RouterLink to="/admin/curricula">Manage curricula</RouterLink>
          </>
        }
      >
        <MenuItem value={NONE}>
          <em>No curriculum</em>
        </MenuItem>
        {options.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.name}
            <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
              {c.stageCount} stage(s) · {c.skillCount} skill(s) · {c.trickCount} trick(s)
            </Typography>
          </MenuItem>
        ))}
      </TextField>

      {!classId && value && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          The curriculum is set once. Changing it later deletes all skill progress of this class.
        </Alert>
      )}
      {classId && value && (
        <Alert severity="warning" sx={{ mt: 1.5 }}>
          Changing the curriculum deletes all skill progress of this class.
        </Alert>
      )}

      {selected && (
        <Box sx={{ mt: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: '0.75rem' }}>
          <CurriculumPreview curriculum={selected} />
        </Box>
      )}

      {classId && (
        <ConfirmCurriculumChangeDialog
          open={pending !== undefined}
          classId={classId}
          className={className ?? ''}
          next={pending ?? null}
          onClose={() => setPending(undefined)}
          onDone={(id) => {
            setPending(undefined);
            onChange(id);
          }}
        />
      )}
    </Box>
  );
};

export default CurriculumPicker;
