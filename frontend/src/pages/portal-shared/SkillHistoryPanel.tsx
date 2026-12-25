import { useEffect, useState } from 'react';
import { Box, Typography, Stack } from '@mui/material';
import { getMySkillHistory } from '../../api/portal.api';
import type { MeasureUnit, PortalSkillHistoryEntry } from '../../api/types';
import { formatMeasure } from '../../components/curriculum/measure';
import { useDateFormat } from '../../context/DateFormatContext';

const STATUS_LABELS: Record<number, string> = {
  0: '—',
  1: 'Just started',
  2: 'Getting there',
  3: 'Mastered',
};

// Read-only skill-change history (who/when/from→to/note) for one skill
// record. Shared between the student's own view and a parent's per-child
// view — mirrors the instructor tracker's history panel, minus editing.
export default function SkillHistoryPanel({
  skillId,
  measureUnit,
}: {
  skillId: string;
  measureUnit?: MeasureUnit | null;
}) {
  const { formatDateTime } = useDateFormat();
  const [entries, setEntries] = useState<PortalSkillHistoryEntry[] | null>(null);

  useEffect(() => {
    setEntries(null);
    getMySkillHistory(skillId)
      .then(setEntries)
      .catch(() => setEntries([]));
  }, [skillId]);

  if (entries === null) {
    return (
      <Typography variant="caption" color="text.secondary">
        Loading…
      </Typography>
    );
  }

  if (entries.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary">
        No changes recorded yet.
      </Typography>
    );
  }

  return (
    <Stack spacing={0.75}>
      {entries.map((entry) => {
        const when = formatDateTime(entry.createdAt, { includeYear: true });
        const from =
          entry.fromStatus !== null
            ? STATUS_LABELS[entry.fromStatus] ?? `${entry.fromStatus}`
            : null;
        const to = STATUS_LABELS[entry.toStatus] ?? `${entry.toStatus}`;
        return (
          <Box key={entry.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="caption" fontWeight={600}>
                {entry.actor}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {when}
              </Typography>
            </Box>
            {from !== null && (
              <Typography variant="caption" color="text.secondary">
                {from} → {to}
              </Typography>
            )}
            {entry.value != null && (
              <Typography variant="caption" color="text.secondary">
                Recorded: {formatMeasure(entry.value, measureUnit)}
              </Typography>
            )}
            {entry.note && (
              <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                &ldquo;{entry.note}&rdquo;
              </Typography>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}
