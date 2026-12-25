import React, { useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { CalendarRange, CheckCircle2, Star, Target } from 'lucide-react';
import AppDialog from '../../components/AppDialog';
import DialogHeaderWithClose from '../../components/DialogHeaderWithClose';
import ScrollableDialogContent from '../../components/ScrollableDialogContent';
import { getSkillGoalMonth, monthKeyOf, monthLabel, type SkillGoalMonth } from '../../api/skillGoals.api';
import { GOLD, goalStatus } from './goalStatus';
import SkillGoalsPanel from './SkillGoalsPanel';

// Student / parent skills page: this month's goals + the full plan & history in a dialog.
const FamilyGoalsCard: React.FC<{ studentClassId: string }> = ({ studentClassId }) => {
  const [historyOpen, setHistoryOpen] = useState(false);
  const month = monthKeyOf();
  const [data, setData] = useState<SkillGoalMonth | null>(null);

  useEffect(() => {
    setData(null);
    getSkillGoalMonth('family', studentClassId, month)
      .then(setData)
      .catch(() => setData(null));
  }, [studentClassId, month]);

  if (!data) return null;
  return (
    <Card variant="outlined" sx={{ borderRadius: '0.75rem', mb: 2 }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: data.goals.length ? 1.5 : 0, flexWrap: 'wrap' }}>
          <Target size={18} color={GOLD} />
          <Typography fontWeight={700} sx={{ flex: 1 }}>
            Goals for {monthLabel(month)}
            {data.goals.length > 0 && (
              <Typography component="span" color="text.secondary" sx={{ ml: 1 }}>
                {data.summary.goalsAchieved}/{data.summary.goalsTotal} mastered
              </Typography>
            )}
          </Typography>
          <Button variant="text" startIcon={<CalendarRange size={16} />} onClick={() => setHistoryOpen(true)}>
            Monthly plan & history
          </Button>
        </Box>
        {data.goals.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No goals set for this month yet.
          </Typography>
        ) : (
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {data.goals.map((g) => {
              const st = goalStatus(g.currentStatus);
              return (
                <Chip
                  key={g.id}
                  variant="outlined"
                  icon={
                    g.currentStatus === 3 ? (
                      <CheckCircle2 size={14} color="#66bb6a" />
                    ) : g.type === 'TRICK' ? (
                      <Star size={12} fill={GOLD} color={GOLD} />
                    ) : (
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: st.color, ml: '8px !important' }} />
                    )
                  }
                  label={g.currentStatus ? `${g.name} · ${st.label}` : g.name}
                />
              );
            })}
          </Stack>
        )}
      </CardContent>
      {/* View-only, so a backdrop click may close it. */}
      <AppDialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="md" fullWidth closeOnBackdrop>
        <DialogHeaderWithClose onClose={() => setHistoryOpen(false)}>
          {data.enrollment.studentName} — Monthly plan & history
        </DialogHeaderWithClose>
        <ScrollableDialogContent>
          <SkillGoalsPanel scope="family" studentClassId={studentClassId} canEdit={false} />
        </ScrollableDialogContent>
      </AppDialog>
    </Card>
  );
};

export default FamilyGoalsCard;
