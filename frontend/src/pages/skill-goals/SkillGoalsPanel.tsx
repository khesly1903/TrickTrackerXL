import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  ButtonBase,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Plus,
  Sparkles,
  Star,
  Target,
  X,
} from 'lucide-react';
import {
  assignSkillGoals,
  getSkillGoalMonth,
  getSkillGoalOverview,
  monthKeyOf,
  monthLabel,
  removeSkillGoal,
  shiftMonthKey,
  type SkillGoal,
  type SkillGoalMonth,
  type SkillGoalOverview,
  type SkillGoalTimelineEntry,
  type SkillGoalsScope,
} from '../../api/skillGoals.api';
import { useDateFormat } from '../../context/DateFormatContext';
import { useToast } from '../../context/ToastContext';
import AssignGoalsDialog from './AssignGoalsDialog';
import { GOLD, goalStatus } from './goalStatus';

interface Props {
  scope: SkillGoalsScope;
  studentClassId: string;
  // Family views are read-only; staff need the attendance permission.
  canEdit: boolean;
  // After goals were assigned/removed, so the host can refresh its 🎯 markers.
  onChanged?: () => void;
}

const StatusDot: React.FC<{ status: number; size?: number }> = ({ status, size = 10 }) => (
  <Box sx={{ width: size, height: size, borderRadius: '50%', bgcolor: goalStatus(status).color, flexShrink: 0 }} />
);

const ItemName: React.FC<{ item: { name: string; type: 'SKILL' | 'TRICK' } | null }> = ({ item }) =>
  item ? (
    <Box component="span" sx={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      {item.type === 'TRICK' && <Star size={12} fill={GOLD} color={GOLD} />}
      {item.name}
    </Box>
  ) : (
    <Box component="span" sx={{ fontStyle: 'italic' }}>
      Removed item
    </Box>
  );

// Monthly plan & history for one enrollment — the "Monthly plan" tab of the trackers.
const SkillGoalsPanel: React.FC<Props> = ({ scope, studentClassId, canEdit, onChanged }) => {
  const { formatDate, formatDateTime } = useDateFormat();
  const { showToast } = useToast();
  const currentMonth = monthKeyOf();
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<SkillGoalMonth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [busyGoal, setBusyGoal] = useState<string | null>(null);
  const [overviewData, setOverviewData] = useState<SkillGoalOverview | null>(null);
  const overview = overviewData?.months ?? [];
  const minMonth = overviewData?.minMonth ?? data?.minMonth;
  const maxMonth = overviewData?.maxMonth ?? data?.maxMonth;
  const stripRef = useRef<HTMLDivElement>(null);

  const loadOverview = useCallback(() => {
    getSkillGoalOverview(scope, studentClassId)
      .then((o) => {
        setOverviewData(o);
        // Class ended / not started yet: open on the nearest month in range.
        setMonth((m) => (m < o.minMonth ? o.minMonth : m > o.maxMonth ? o.maxMonth : m));
      })
      .catch(() => setOverviewData(null));
  }, [scope, studentClassId]);
  useEffect(loadOverview, [loadOverview]);

  // Keep the selected month tile in view.
  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>(`[data-month="${month}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [month, overview]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getSkillGoalMonth(scope, studentClassId, month)
      .then(setData)
      .catch(() => setError('Failed to load the monthly plan.'))
      .finally(() => setLoading(false));
  }, [scope, studentClassId, month]);

  useEffect(load, [load]);

  const editable = canEdit && scope !== 'family';
  // Past months are closed; planning ahead is allowed.
  const canPlan = editable && !!data && !data.monthClosed;
  const staffScope = scope === 'family' ? null : scope;

  const assign = async (ids: string[], targetMonth = month) => {
    if (!staffScope) return;
    try {
      const res = await assignSkillGoals(staffScope, studentClassId, targetMonth, ids);
      showToast(`${res.assigned} goal${res.assigned !== 1 ? 's' : ''} set for ${monthLabel(targetMonth)}`);
      if (targetMonth === month) load();
      else setMonth(targetMonth);
      loadOverview();
      onChanged?.();
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to assign goals.', 'error');
      throw err;
    }
  };

  const remove = async (goal: SkillGoal) => {
    if (!staffScope) return;
    setBusyGoal(goal.id);
    try {
      await removeSkillGoal(staffScope, goal.id);
      load();
      loadOverview();
      onChanged?.();
    } catch {
      showToast('Failed to remove the goal.', 'error');
    } finally {
      setBusyGoal(null);
    }
  };

  const unfinished = data?.monthClosed ? data.goals.filter((g) => !g.achieved) : [];
  const nextMonth = shiftMonthKey(month, 1);

  // Timeline grouped by calendar day, newest first (server already sorted).
  const days = useMemo(() => {
    const groups: { day: string; entries: SkillGoalTimelineEntry[] }[] = [];
    for (const e of data?.timeline ?? []) {
      const day = new Date(e.at).toDateString();
      const last = groups[groups.length - 1];
      if (last?.day === day) last.entries.push(e);
      else groups.push({ day, entries: [e] });
    }
    return groups;
  }, [data]);

  const s = data?.summary;
  const goalPct = s && s.goalsTotal > 0 ? Math.round((s.goalsAchieved / s.goalsTotal) * 100) : 0;

  return (
    <Box>
      {/* Month switcher */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 2 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            border: 1,
            borderColor: 'divider',
            borderRadius: 2,
            px: 0.5,
          }}
        >
          <IconButton
            size="small"
            disabled={!!minMonth && month <= minMonth}
            onClick={() => setMonth(shiftMonthKey(month, -1))}
          >
            <ChevronLeft size={18} />
          </IconButton>
          <Typography sx={{ fontWeight: 700, minWidth: '9.5rem', textAlign: 'center' }}>{monthLabel(month)}</Typography>
          <IconButton size="small" disabled={!!maxMonth && month >= maxMonth} onClick={() => setMonth(nextMonth)}>
            <ChevronRight size={18} />
          </IconButton>
        </Box>
        {month !== currentMonth && (!minMonth || currentMonth >= minMonth) && (!maxMonth || currentMonth <= maxMonth) && (
          <Button variant="text" onClick={() => setMonth(currentMonth)}>
            This month
          </Button>
        )}
      </Box>

      {/* Month strip: every month since enrollment (max 12) at a glance */}
      {overview.length > 1 && (
        <Box
          ref={stripRef}
          sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 1, mb: 2, scrollbarWidth: 'thin' }}
        >
          {overview.map((m) => {
            const selected = m.monthKey === month;
            const [y, mo] = m.monthKey.split('-').map(Number);
            const short = new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'short' });
            const pct = m.goalsTotal ? (m.goalsAchieved / m.goalsTotal) * 100 : 0;
            const tooltip = [
              monthLabel(m.monthKey),
              m.goalsTotal ? `Goals ${m.goalsAchieved}/${m.goalsTotal}` : 'No goals',
              `${m.newlyMastered} newly mastered`,
              `${m.updates} update${m.updates !== 1 ? 's' : ''}`,
            ].join(' · ');
            return (
              <Tooltip key={m.monthKey} title={tooltip}>
                <ButtonBase
                  data-month={m.monthKey}
                  onClick={() => setMonth(m.monthKey)}
                  sx={{
                    flexShrink: 0,
                    width: 76,
                    p: 1,
                    borderRadius: 2,
                    border: 1,
                    borderColor: selected ? 'primary.main' : 'divider',
                    bgcolor: selected ? 'action.selected' : 'transparent',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 0.5,
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                    {short}
                    {(mo === 1 || m === overview[0]) && (
                      <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}> {String(y).slice(2)}</Box>
                    )}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                    {m.goalsTotal ? `${m.goalsAchieved}/${m.goalsTotal}` : '—'}
                  </Typography>
                  <Box sx={{ height: 4, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden' }}>
                    <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: '#66bb6a' }} />
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2, fontSize: '0.68rem' }}>
                    {m.newlyMastered > 0 ? `+${m.newlyMastered} mastered` : `${m.updates} upd.`}
                  </Typography>
                </ButtonBase>
              </Tooltip>
            );
          })}
        </Box>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading && !data ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : data ? (
        <Box sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity 150ms' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, gap: 2, mb: 2 }}>
            {/* Goals */}
            <Card variant="outlined" sx={{ borderRadius: '0.75rem' }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Target size={20} />
                  <Typography variant="h6" fontWeight={700} sx={{ flex: 1 }}>
                    Goals for {monthLabel(month)}
                  </Typography>
                  {canPlan && (
                    <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setAssignOpen(true)}>
                      Assign
                    </Button>
                  )}
                </Box>

                {data.goals.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <Target size={32} style={{ opacity: 0.4 }} />
                    <Typography sx={{ mt: 1 }}>No goals for this month.</Typography>
                    {canPlan && (
                      <Typography variant="body2">
                        Pick the skills or tricks {data.enrollment.studentName.split(' ')[0]} should master by the end of the month.
                      </Typography>
                    )}
                  </Box>
                ) : (
                  <Stack divider={<Divider flexItem />}>
                    {data.goals.map((g) => {
                      const st = goalStatus(g.statusAtMonthEnd);
                      return (
                        <Box key={g.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25 }}>
                          {g.achieved ? (
                            <CheckCircle2 size={20} color="#66bb6a" style={{ flexShrink: 0 }} />
                          ) : (
                            <StatusDot status={g.statusAtMonthEnd} size={12} />
                          )}
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography noWrap>
                              <ItemName item={g} />
                            </Typography>
                            <Typography variant="caption" color="text.secondary" noWrap component="div">
                              {g.stageName} · set by {g.assignedBy} on {formatDate(g.assignedAt)}
                            </Typography>
                          </Box>
                          {data.monthClosed && !g.achieved ? (
                            <Tooltip title={g.statusAtMonthEnd ? `Ended the month at "${st.label}"` : 'Ended the month without an assessment'}>
                              <Chip label="Not achieved" variant="outlined" color="warning" size="small" />
                            </Tooltip>
                          ) : !!g.statusAtMonthEnd && (
                            <Chip
                              label={st.label}
                              size="small"
                              sx={{ bgcolor: `${st.color}22`, color: 'text.primary', fontWeight: 600 }}
                            />
                          )}
                          {canPlan && (
                            <Tooltip title="Remove goal">
                              <span>
                                <IconButton size="small" disabled={busyGoal === g.id} onClick={() => remove(g)}>
                                  <X size={16} />
                                </IconButton>
                              </span>
                            </Tooltip>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                )}

                {editable && unfinished.length > 0 && (!maxMonth || nextMonth <= maxMonth) && (
                  <Alert
                    severity="info"
                    icon={<CopyPlus size={18} />}
                    sx={{ mt: 1.5 }}
                    action={
                      <Button color="inherit" onClick={() => assign(unfinished.map((g) => g.skillId), nextMonth).catch(() => {})}>
                        Carry over
                      </Button>
                    }
                  >
                    {unfinished.length} goal{unfinished.length !== 1 ? 's were' : ' was'} not achieved. Carry{' '}
                    {unfinished.length !== 1 ? 'them' : 'it'} over to {monthLabel(nextMonth)}?
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* Month summary */}
            <Card variant="outlined" sx={{ borderRadius: '0.75rem' }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                  Month summary
                </Typography>
                <Box sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.5 }}>
                    <Typography variant="body2" color="text.secondary">
                      Goals achieved
                    </Typography>
                    <Typography fontWeight={800}>
                      {s!.goalsAchieved}/{s!.goalsTotal}
                    </Typography>
                  </Box>
                  <Box sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover', overflow: 'hidden' }}>
                    <Box sx={{ width: `${goalPct}%`, height: '100%', bgcolor: '#66bb6a', transition: 'width 200ms' }} />
                  </Box>
                </Box>
                <Stack spacing={1.25}>
                  {[
                    { icon: <Sparkles size={16} />, label: 'Newly mastered', value: s!.newlyMastered },
                    { icon: <Target size={16} />, label: 'Tracker updates', value: s!.updates },
                  ].map((row) => (
                    <Box key={row.label} sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                      {row.icon}
                      <Typography variant="body2" sx={{ flex: 1 }}>
                        {row.label}
                      </Typography>
                      <Typography fontWeight={700} color="text.primary">
                        {row.value}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Box>

          {/* History */}
          <Card variant="outlined" sx={{ borderRadius: '0.75rem' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
                History — {monthLabel(month)}
              </Typography>
              {days.length === 0 ? (
                <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                  Nothing happened this month.
                </Typography>
              ) : (
                <Stack spacing={2.5}>
                  {days.map((d) => (
                    <Box key={d.day}>
                      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                        {formatDate(d.entries[0].at, { includeWeekday: true })}
                      </Typography>
                      <Stack spacing={1.25} sx={{ borderLeft: 2, borderColor: 'divider', pl: 2, ml: 0.75 }}>
                        {d.entries.map((e) => (
                          <Box key={e.id} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
                            <Box sx={{ mt: 0.5 }}>
                              {e.kind === 'status' ? (
                                <StatusDot status={e.toStatus} />
                              ) : (
                                <Target size={14} color={e.kind === 'goalAssigned' ? GOLD : '#9e9e9e'} />
                              )}
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2">
                                <ItemName item={e.item} />{' '}
                                {e.kind === 'status' ? (
                                  <Box component="span" sx={{ color: 'text.secondary' }}>
                                    {e.fromStatus !== null ? `${goalStatus(e.fromStatus).label} → ` : ''}
                                    <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                                      {goalStatus(e.toStatus).label}
                                    </Box>
                                  </Box>
                                ) : (
                                  <Box component="span" sx={{ color: 'text.secondary' }}>
                                    {e.kind === 'goalAssigned' ? 'set as a goal for ' : 'removed from the goals for '}
                                    {monthLabel(e.monthKey)}
                                  </Box>
                                )}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {e.actor} · {formatDateTime(e.at)}
                              </Typography>
                              {e.kind === 'status' && e.note && (
                                <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic', mt: 0.25 }}>
                                  “{e.note}”
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>

          <AssignGoalsDialog
            open={assignOpen}
            onClose={() => setAssignOpen(false)}
            title={`Assign goals for ${monthLabel(month)}`}
            subtitle={data.enrollment.studentName}
            items={data.skills}
            assignedIds={new Set(data.goals.map((g) => g.skillId))}
            onAssign={(ids) => assign(ids)}
          />
        </Box>
      ) : null}
    </Box>
  );
};

export default SkillGoalsPanel;
