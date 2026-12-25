import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material';
import { AlertTriangle, Lock, Star } from 'lucide-react';
import AppDialog from '../../components/AppDialog';
import DialogHeaderWithClose from '../../components/DialogHeaderWithClose';
import type { Curriculum, StudentClassSkill, UpdateStudentClassSkillDto, UUID } from '../../api/types';
import { STATUS_LABELS, computeSkillLocks } from '../../utils/curriculumLocks';

// What was saved on the source student, keyed by curriculum item (record ids
// differ per student). Status is the server's result, so auto-master is included.
export interface TrackerTemplate {
  sourceId: UUID;
  sourceName: string;
  items: Record<UUID, { name: string; status?: number; note?: string }>;
}

type Category = 'apply' | 'regression' | 'blocked';

interface Row {
  curriculumSkillId: UUID;
  record: StudentClassSkill;
  name: string;
  isTrick: boolean;
  category: Category;
  /** Status to set, when it differs from the student's current one. */
  status?: number;
  currentStatus: number;
  /** Note to set (only with "copy notes"), when it differs. */
  note?: string;
  replacesNote: boolean;
  alreadyEdited: boolean;
  lockReasons?: string[];
}

interface Props {
  open: boolean;
  template: TrackerTemplate | null;
  targetName: string;
  skills: StudentClassSkill[];
  changes: Record<UUID, UpdateStudentClassSkillDto>;
  curriculum: Curriculum | null;
  onClose: () => void;
  onApply: (edits: Record<UUID, UpdateStudentClassSkillDto>) => void;
}

const statusLabel = (s: number) => STATUS_LABELS[s] ?? '—';

const ApplyChangesDialog: React.FC<Props> = ({
  open,
  template,
  targetName,
  skills,
  changes,
  curriculum,
  onClose,
  onApply,
}) => {
  const [copyNotes, setCopyNotes] = useState(false);
  // Unchecked rows (forward changes start checked; regressions / already-edited start unchecked).
  const [selected, setSelected] = useState<Set<UUID> | null>(null);

  const recordBySkill = useMemo(() => new Map(skills.map((s) => [s.curriculumSkillId, s])), [skills]);

  // Rows before lock checks.
  const base = useMemo(() => {
    const rows: Omit<Row, 'category' | 'lockReasons'>[] = [];
    let same = 0;
    let unavailable = 0;
    for (const [curriculumSkillId, item] of Object.entries(template?.items ?? {})) {
      const record = recordBySkill.get(curriculumSkillId);
      if (!record) {
        unavailable += 1;
        continue;
      }
      const currentStatus = changes[record.id]?.status ?? record.status;
      const currentNote = changes[record.id]?.note ?? record.note ?? '';
      const status = item.status !== undefined && item.status !== currentStatus ? item.status : undefined;
      const note =
        copyNotes && item.note !== undefined && item.note !== currentNote ? item.note : undefined;
      if (status === undefined && note === undefined) {
        // Note-only items don't count as "same" while notes aren't being copied.
        if (item.status !== undefined || copyNotes) same += 1;
        continue;
      }
      rows.push({
        curriculumSkillId,
        record,
        name: record.curriculumSkill?.name ?? item.name,
        isTrick: record.curriculumSkill?.type === 'TRICK',
        status,
        currentStatus,
        note,
        replacesNote: note !== undefined && currentNote.trim() !== '',
        alreadyEdited: !!changes[record.id],
      });
    }
    return { rows, same, unavailable };
  }, [template, recordBySkill, changes, copyNotes]);

  const defaultChecked = (r: Omit<Row, 'category' | 'lockReasons'>) =>
    !r.alreadyEdited && !(r.status !== undefined && r.status < r.currentStatus);
  const isChecked = (id: UUID, r: Omit<Row, 'category' | 'lockReasons'>) =>
    selected ? selected.has(id) : defaultChecked(r);

  // Locks are judged on the projected statuses, so prerequisites applied in the
  // same batch unlock what depends on them (saving runs prerequisites first).
  const rows: Row[] = useMemo(() => {
    const projected = new Map(skills.map((s) => [s.curriculumSkillId, changes[s.id]?.status ?? s.status]));
    for (const r of base.rows) {
      if (r.status !== undefined && isChecked(r.curriculumSkillId, r)) projected.set(r.curriculumSkillId, r.status);
    }
    const strict = curriculum?.lockMode === 'STRICT';
    const locks = curriculum && strict ? computeSkillLocks(curriculum.stages, projected, curriculum.lockMode) : null;
    return base.rows.map((r) => {
      const lock = locks?.get(r.curriculumSkillId);
      // Same rule as the tracker row: STRICT + locked can't go above what is saved.
      const blocked = !!lock?.locked && r.status !== undefined && r.status > r.record.status;
      return {
        ...r,
        category: blocked ? 'blocked' : r.status !== undefined && r.status < r.currentStatus ? 'regression' : 'apply',
        lockReasons: blocked ? lock!.reasons : undefined,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, selected, skills, changes, curriculum]);

  const toggle = (id: UUID) => {
    const next = new Set(selected ?? base.rows.filter((r) => defaultChecked(r)).map((r) => r.curriculumSkillId));
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const applicable = rows.filter((r) => r.category !== 'blocked' && isChecked(r.curriculumSkillId, r));

  const handleClose = () => {
    setSelected(null);
    setCopyNotes(false);
    onClose();
  };

  const handleApply = () => {
    const edits: Record<UUID, UpdateStudentClassSkillDto> = {};
    for (const r of applicable) {
      edits[r.record.id] = {
        ...(r.status !== undefined && { status: r.status }),
        ...(r.note !== undefined && { note: r.note }),
      };
    }
    onApply(edits);
    handleClose();
  };

  const section = (title: string, list: Row[], tone?: 'warning' | 'disabled', hint?: string) =>
    list.length > 0 && (
      <Box sx={{ mb: 2 }}>
        <Typography
          variant="overline"
          fontWeight={800}
          color={tone === 'warning' ? 'warning.main' : tone === 'disabled' ? 'text.disabled' : 'text.secondary'}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75, lineHeight: 1.6 }}
        >
          {tone === 'warning' && <AlertTriangle size={14} />}
          {tone === 'disabled' && <Lock size={14} />}
          {title} ({list.length})
        </Typography>
        {hint && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            {hint}
          </Typography>
        )}
        <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
          {list.map((r) => (
            <Box
              key={r.curriculumSkillId}
              sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 0.5, borderBottom: 1, borderColor: 'divider' }}
            >
              <Checkbox
                checked={r.category !== 'blocked' && isChecked(r.curriculumSkillId, r)}
                disabled={r.category === 'blocked'}
                onChange={() => toggle(r.curriculumSkillId)}
                sx={{ mt: -0.5 }}
              />
              <Box sx={{ minWidth: 0, flex: 1, pt: 0.5 }}>
                <Typography variant="body2" fontWeight={600} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {r.isTrick && <Star size={13} fill="#C9A84C" color="#C9A84C" />}
                  {r.name}
                </Typography>
                {r.status !== undefined && (
                  <Typography variant="caption" color={r.category === 'regression' ? 'warning.main' : 'text.secondary'} sx={{ display: 'block' }}>
                    {statusLabel(r.currentStatus)} → <b>{statusLabel(r.status)}</b>
                    {r.category === 'regression' && ` — ${targetName} is already further along`}
                  </Typography>
                )}
                {r.note !== undefined && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontStyle: 'italic' }}>
                    Note: &ldquo;{r.note || '(cleared)'}&rdquo;
                    {r.replacesNote && (
                      <Typography component="span" variant="caption" color="warning.main" sx={{ fontStyle: 'normal', ml: 0.5 }}>
                        replaces their note
                      </Typography>
                    )}
                  </Typography>
                )}
                {r.alreadyEdited && (
                  <Typography variant="caption" color="info.main" sx={{ display: 'block' }}>
                    You already changed this for {targetName}
                  </Typography>
                )}
                {r.lockReasons && (
                  <Typography variant="caption" color="text.disabled" sx={{ display: 'block', whiteSpace: 'pre-line' }}>
                    Locked — {r.lockReasons.join('\n')}
                  </Typography>
                )}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    );

  const hasNotes = Object.values(template?.items ?? {}).some((i) => i.note !== undefined);

  return (
    <AppDialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogHeaderWithClose onClose={handleClose}>
        Apply changes from {template?.sourceName}
      </DialogHeaderWithClose>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Copies the statuses saved for {template?.sourceName} to {targetName}. Nothing is saved until you press Save.
          Measured values are never copied.
        </Typography>

        {hasNotes && (
          <FormControlLabel
            control={<Switch checked={copyNotes} onChange={(e) => { setCopyNotes(e.target.checked); setSelected(null); }} />}
            label="Also copy notes"
            sx={{ mb: 1.5 }}
          />
        )}

        {section('Will apply', rows.filter((r) => r.category === 'apply'))}
        {section(
          'Would move back',
          rows.filter((r) => r.category === 'regression'),
          'warning',
          `${targetName} is already further along on these. Tick only the ones you really want to lower.`,
        )}
        {section('Locked', rows.filter((r) => r.category === 'blocked'), 'disabled', 'Prerequisites aren’t met for this student yet.')}

        {rows.length === 0 && (
          <Typography variant="body2" sx={{ mb: 1 }}>
            Nothing to apply — {targetName} already matches.
          </Typography>
        )}
        {(base.same > 0 || base.unavailable > 0) && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {[
              base.same > 0 && `${base.same} already the same`,
              base.unavailable > 0 && `${base.unavailable} not available for ${targetName}`,
            ]
              .filter(Boolean)
              .join(' · ')}{' '}
            — skipped.
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>Cancel</Button>
        <Button variant="contained" disabled={applicable.length === 0} onClick={handleApply}>
          Apply {applicable.length > 0 ? `(${applicable.length})` : ''}
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

export default ApplyChangesDialog;
