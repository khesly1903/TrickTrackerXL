import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import { AlertCircle, Award, Check, GraduationCap, History, School, UserRoundCog, UsersRound } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Loading from '../../components/Loading';
import BadgeMedal from '../../components/badges/BadgeMedal';
import { awardContext } from '../../components/badges/badgeUtils';
import DistributionBar from '../tracker/DistributionBar';
import { STALE_DAYS, daysSince, lastUpdateLabel } from '../tracker/trackerProgress';
import { listClasses, getClassTrackerStats } from '../../api/classes.api';
import { listStudents } from '../../api/students.api';
import { listInstructors } from '../../api/instructors.api';
import { getCurricula } from '../../api/curricula.api';
import { getBadgeAwards } from '../../api/badges.api';
import type { BadgeAward, ClassSummary, ClassTrackerStats } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { useDateFormat } from '../../context/DateFormatContext';

interface DashboardData {
  classes: ClassSummary[];
  stats: Record<string, ClassTrackerStats>;
  studentCount: number;
  instructorCount: number;
  curriculumCount: number;
  awards: BadgeAward[];
}

function StatTile({ icon, label, value, to }: { icon: ReactNode; label: string; value: number; to: string }) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardActionArea onClick={() => navigate(to)} sx={{ p: 2.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ color: 'text.secondary', mb: 1 }}>
          {icon}
          <Typography variant="body2" fontWeight={600}>
            {label}
          </Typography>
        </Stack>
        <Typography variant="h4">{value}</Typography>
      </CardActionArea>
    </Card>
  );
}

/** First steps while the academy is still empty. */
function SetupChecklist({ data }: { data: DashboardData }) {
  const navigate = useNavigate();
  const steps = [
    { done: data.curriculumCount > 0, label: 'Create a curriculum with stages, skills and tricks', to: '/admin/curricula' },
    { done: data.instructorCount > 0, label: 'Add your instructors and give them a login', to: '/admin/instructors' },
    { done: data.classes.length > 0, label: 'Create a class and link its curriculum', to: '/admin/classes' },
    { done: data.studentCount > 0, label: 'Add students and enroll them in a class', to: '/admin/students' },
  ];
  if (steps.every((s) => s.done)) return null;
  return (
    <Card sx={{ mb: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Get started
        </Typography>
        <Stack spacing={1}>
          {steps.map((s) => (
            <Stack key={s.label} direction="row" spacing={1.5} alignItems="center">
              <Box
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: s.done ? 'success.main' : 'action.hover',
                  color: '#fff',
                  flexShrink: 0,
                }}
              >
                {s.done && <Check size={14} />}
              </Box>
              <Typography sx={{ flex: 1, color: s.done ? 'text.secondary' : 'text.primary', textDecoration: s.done ? 'line-through' : 'none' }}>
                {s.label}
              </Typography>
              {!s.done && (
                <Button variant="outlined" onClick={() => navigate(s.to)}>
                  Open
                </Button>
              )}
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function AdminHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { formatDate } = useDateFormat();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    Promise.all([listClasses(), getClassTrackerStats(), listStudents(), listInstructors(), getCurricula(), getBadgeAwards({})])
      .then(([classes, stats, students, instructors, curricula, awards]) =>
        setData({
          classes,
          stats: Object.fromEntries(stats.map((s) => [s.classId, s])),
          studentCount: students.length,
          instructorCount: instructors.length,
          curriculumCount: curricula.length,
          awards,
        }),
      )
      .catch(() =>
        setData({ classes: [], stats: {}, studentCount: 0, instructorCount: 0, curriculumCount: 0, awards: [] }),
      );
  }, []);

  if (!data) return <Loading />;

  // Classes needing attention first: never-assessed students, then stale trackers.
  const attention = (c: ClassSummary) => {
    const s = data.stats[c.id];
    const stale = !!s?.lastUpdatedAt && daysSince(s.lastUpdatedAt) > STALE_DAYS;
    return (s?.unassessedCount ? 2 : 0) + (stale ? 1 : 0);
  };
  const classes = [...data.classes].sort((a, b) => attention(b) - attention(a) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title={`Welcome, ${user?.firstName}`} subtitle={user?.academyName} />
      <SetupChecklist data={data} />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, mb: 3 }}>
        <StatTile icon={<UsersRound size={16} />} label="Students" value={data.studentCount} to="/admin/students" />
        <StatTile icon={<School size={16} />} label="Classes" value={data.classes.length} to="/admin/classes" />
        <StatTile icon={<UserRoundCog size={16} />} label="Instructors" value={data.instructorCount} to="/admin/instructors" />
        <StatTile icon={<Award size={16} />} label="Badges earned" value={data.awards.length} to="/admin/curricula" />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Class progress
            </Typography>
            {classes.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No active classes yet.
              </Typography>
            ) : (
              <Stack spacing={2.5}>
                {classes.map((c) => {
                  const s = data.stats[c.id];
                  const hasItems = !!s && s.skillCount + s.trickCount > 0;
                  const stale = !!s?.lastUpdatedAt && daysSince(s.lastUpdatedAt) > STALE_DAYS;
                  return (
                    <Box key={c.id} onClick={() => navigate(`/admin/classes/${c.id}`)} sx={{ cursor: 'pointer' }}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }} flexWrap="wrap" useFlexGap>
                        <Typography fontWeight={700} sx={{ flex: 1, minWidth: 0 }} noWrap>
                          {c.name}
                        </Typography>
                        {c.levelNumber !== null && <Chip label={`Level ${c.levelNumber}`} variant="outlined" />}
                        <Chip label={`${c.studentCount} students`} variant="outlined" />
                      </Stack>
                      {hasItems ? (
                        <>
                          <DistributionBar
                            rate={null}
                            dist={{
                              unset: s.skillDistribution.unset + s.trickDistribution.unset,
                              notYet: s.skillDistribution.notYet + s.trickDistribution.notYet,
                              gettingThere: s.skillDistribution.gettingThere + s.trickDistribution.gettingThere,
                              mastered: s.skillDistribution.mastered + s.trickDistribution.mastered,
                            }}
                          />
                          <Stack direction="row" spacing={2} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: stale ? 'warning.main' : 'text.secondary' }}>
                              <History size={13} />
                              <Typography variant="caption" fontWeight={stale ? 700 : 400}>
                                {s.lastUpdatedAt ? lastUpdateLabel(s.lastUpdatedAt) : 'Never assessed'}
                              </Typography>
                            </Stack>
                            {s.unassessedCount > 0 && (
                              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: 'warning.main' }}>
                                <AlertCircle size={13} />
                                <Typography variant="caption" fontWeight={700}>
                                  {s.unassessedCount} not assessed
                                </Typography>
                              </Stack>
                            )}
                          </Stack>
                        </>
                      ) : (
                        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: 'text.secondary' }}>
                          <GraduationCap size={13} />
                          <Typography variant="caption">
                            {c.curriculum ? 'Curriculum has no items yet' : 'No curriculum linked'}
                          </Typography>
                        </Stack>
                      )}
                    </Box>
                  );
                })}
              </Stack>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>
              Recently earned
            </Typography>
            {data.awards.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No badges earned yet. They're awarded automatically as skills are tracked.
              </Typography>
            ) : (
              <List disablePadding>
                {data.awards.slice(0, 8).map((a) => (
                  <ListItem
                    key={a.id}
                    disableGutters
                    onClick={() => a.student && navigate(`/admin/students/${a.student.id}`)}
                    sx={{ cursor: a.student ? 'pointer' : 'default' }}
                  >
                    <ListItemAvatar sx={{ minWidth: 52 }}>
                      <BadgeMedal
                        icon={a.definition.icon}
                        color={a.color ?? a.definition.color}
                        kind={a.definition.kind}
                        shape={a.definition.shape}
                        imageData={a.definition.imageData}
                        size={38}
                      />
                    </ListItemAvatar>
                    <ListItemText
                      primary={`${a.student ? `${a.student.name} ${a.student.surname}` : ''} · ${a.definition.name}`}
                      secondary={[awardContext(a), formatDate(a.awardedAt)].filter(Boolean).join(' · ')}
                      slotProps={{ primary: { fontWeight: 600, noWrap: true }, secondary: { noWrap: true } }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  );
}
