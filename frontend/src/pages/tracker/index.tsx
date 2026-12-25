import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Alert,
  TextField,
  InputAdornment,
  useTheme,
} from '@mui/material';
import { Clock, Users, Award, Layers, Star, Search, BookOpen, History, AlertCircle } from 'lucide-react';
import { listClasses, getClassTrackerStats } from '../../api/classes.api';
import type { ClassTrackerStats } from '../../api/classes.api';
import DistributionBar from './DistributionBar';
import { STALE_DAYS, daysSince, lastUpdateLabel } from './trackerProgress';
import type { ClassSummary as Class } from '../../api/types';
import TrackerDialog from './TrackerDialog';

// TrickTracker: one optional level number per class, no locations / dates / ages.
const classLevelLabel = (c: Class) => (c.levelNumber !== null ? `Level ${c.levelNumber}` : '');

const cardSx = {
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  borderRadius: '0.5rem',
  border: '1px solid',
  borderColor: 'divider',
  cursor: 'pointer',
  background: (theme: any) =>
    theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : 'white',
  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  '&:hover': {
    transform: 'translateY(-6px)',
    boxShadow: (theme: any) =>
      theme.palette.mode === 'dark'
        ? '0 20px 40px -12px rgba(0,0,0,0.5)'
        : '0 20px 40px -12px rgba(0,0,0,0.1)',
    borderColor: 'primary.main',
  },
};

const TrackerPage: React.FC = () => {
  const theme = useTheme();
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [stats, setStats] = useState<Record<string, ClassTrackerStats>>({});
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    // Admins: every active class; instructors: the classes they teach.
    Promise.all([listClasses(), getClassTrackerStats()])
      .then(([classData, statsData]) => {
        setClasses(classData.filter((p) => p.isActive));
        setStats(Object.fromEntries(statsData.map((s) => [s.classId, s])));
      })
      .catch(() => setError('Failed to load classes.'))
      .finally(() => setLoading(false));
  }, []);

  const refreshStats = () => {
    getClassTrackerStats()
      .then((statsData) => setStats(Object.fromEntries(statsData.map((s) => [s.classId, s]))))
      .catch(() => {});
  };

  const filteredClasses = classes.filter((cls) =>
    cls.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <Box>
      <TextField
        fullWidth
        variant="standard"
        placeholder="Search classes..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        InputProps={{
          disableUnderline: true,
          startAdornment: (
            <InputAdornment position="start">
              <Search size={18} />
            </InputAdornment>
          ),
        }}
        sx={{ px: '1rem', py: '0.75rem', mb: 2, borderBottom: 1, borderColor: 'divider' }}
      />

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: '4rem' }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : (
        <Grid container spacing={2}>
          {filteredClasses.map((cls) => {
            const stat = stats[cls.id];
            const skillRate = stat?.skillRate ?? null;
            const trickRate = stat?.trickRate ?? null;
            const stageCount = stat?.stageCount ?? 0;
            const skillCount = stat?.skillCount ?? 0;
            const trickCount = stat?.trickCount ?? 0;
            const curriculumName = stat?.curriculumName ?? null;
            const lastUpdatedAt = stat?.lastUpdatedAt ?? null;
            const unassessedCount = stat?.unassessedCount ?? 0;
            const isStale = !!lastUpdatedAt && daysSince(lastUpdatedAt) > STALE_DAYS;
            const hasItems = skillCount + trickCount > 0;
            const scheduleLabel = cls.scheduleText;
            const occupancyLabel = `${cls.studentCount}`;
            return (
            <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={cls.id}>
              <Card
                onClick={() => setSelectedClass(cls)}
                sx={cardSx}
              >
                <CardContent sx={{ flexGrow: 1, p: 3 }}>
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: '-0.02em', mb: 1.5 }}>
                        {cls.name}
                      </Typography>

                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                        {scheduleLabel && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Clock size={14} color={theme.palette.text.secondary} />
                            <Typography variant="caption" color="text.secondary">
                              {scheduleLabel}
                            </Typography>
                          </Box>
                        )}
                        {classLevelLabel(cls) && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Award size={14} color={theme.palette.text.secondary} />
                            <Typography variant="caption" color="text.secondary">
                              {classLevelLabel(cls)}
                            </Typography>
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <BookOpen size={14} color={theme.palette.text.secondary} />
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {curriculumName ?? 'No curriculum linked'}
                          </Typography>
                        </Box>
                        {curriculumName && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Layers size={14} color={theme.palette.text.secondary} />
                            <Typography variant="caption" color="text.secondary">
                              {stageCount} stage{stageCount !== 1 ? 's' : ''} · {skillCount} skill{skillCount !== 1 ? 's' : ''} · {trickCount} trick{trickCount !== 1 ? 's' : ''}
                            </Typography>
                          </Box>
                        )}
                        {hasItems && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <History size={14} color={isStale ? theme.palette.warning.main : theme.palette.text.secondary} />
                            <Typography
                              variant="caption"
                              color={isStale ? 'warning.main' : 'text.secondary'}
                              sx={{ fontWeight: isStale ? 700 : undefined }}
                            >
                              {lastUpdatedAt ? lastUpdateLabel(lastUpdatedAt) : 'Never assessed'}
                            </Typography>
                          </Box>
                        )}
                        {unassessedCount > 0 && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AlertCircle size={14} color={theme.palette.warning.main} />
                            <Typography variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>
                              {unassessedCount} student{unassessedCount !== 1 ? 's' : ''} not assessed
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
                      <Chip
                        label={
                          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 0.25 }}>
                            <Users size={12} />
                            <Typography sx={{ fontWeight: 700, fontSize: '0.65rem', lineHeight: 1.2 }}>
                              {occupancyLabel}
                            </Typography>
                          </Box>
                        }
                        variant="outlined"
                        sx={{ height: 'auto', '& .MuiChip-label': { px: 1, py: 0.25 } }}
                      />
                    </Box>
                  </Box>

                  {hasItems && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mt: 2 }}>
                      {skillCount > 0 && (
                        <DistributionBar label="Skills" rate={skillRate} dist={stat?.skillDistribution} />
                      )}
                      {trickCount > 0 && (
                        <DistributionBar
                          label={
                            <>
                              <Star size={11} fill="#C9A84C" color="#C9A84C" /> Tricks
                            </>
                          }
                          rate={trickRate}
                          dist={stat?.trickDistribution}
                        />
                      )}
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
            );
          })}
          {filteredClasses.length === 0 && (
            <Grid size={12}>
              <Alert severity="info">
                {search ? 'No classes match your search.' : 'No active classes found.'}
              </Alert>
            </Grid>
          )}
        </Grid>
      )}

      <TrackerDialog
        open={!!selectedClass}
        onClose={() => {
          setSelectedClass(null);
          refreshStats();
        }}
        cls={selectedClass}
      />
    </Box>
  );
};

export default TrackerPage;
