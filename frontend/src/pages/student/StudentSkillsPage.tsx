import { useEffect, useState } from 'react';
import FamilyGoalsCard from '../skill-goals/FamilyGoalsCard';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Stack,
  CircularProgress,
  Alert,
  Divider,
  Tooltip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Collapse,
} from '@mui/material';
import { Star, HelpCircle, History } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { getStudentPortal } from '../../api/portal.api';
import type { PortalStudentData, PortalStudentClass, StudentClassSkill } from '../../api/types';

// Ported from squadXL's student-portal/skills.tsx (class instead of class
// location, no package lock, student sees only their own data).
import SkillHistoryPanel from '../portal-shared/SkillHistoryPanel';
import { formatMeasure } from '../../components/curriculum/measure';
import ProgressViewSwitch from '../../components/curriculum/ProgressViewSwitch';
import StudentBadgeShelf from '../../components/badges/StudentBadgeShelf';
import StatusDot from '../portal-shared/StatusDot';

function SkillRow({ skill }: { skill: StudentClassSkill & { curriculumSkill: any } }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const isTrick = skill.curriculumSkill?.type === 'TRICK';
  const hasRecord = !!skill.id;
  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: '0.5rem',
        borderColor: isTrick ? '#C9A84C' : undefined,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25 }}>
        <Chip
          label={skill.curriculumSkill?.type ?? 'SKILL'}
          size="small"
          icon={isTrick ? <Star size={10} fill="#C9A84C" color="#C9A84C" /> : undefined}
          variant="outlined"
          sx={{
            fontSize: '0.65rem',
            flexShrink: 0,
            height: '22px',
            width: '4.5rem',
            '& .MuiChip-label': { px: 0.5 },
            ...(isTrick ? {
              borderColor: '#C9A84C',
              color: '#C9A84C',
              '& .MuiChip-icon': { color: '#C9A84C' },
            } : {}),
          }}
        />

        {skill.curriculumSkill?.description && (
          <Tooltip title={skill.curriculumSkill.description} placement="top" arrow>
            <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary', cursor: 'help', flexShrink: 0 }}>
              <HelpCircle size={14} />
            </Box>
          </Tooltip>
        )}

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={700} sx={{ wordBreak: 'break-word' }}>
            {skill.curriculumSkill?.name}
            {skill.curriculumSkill?.measureUnit && skill.bestValue != null && (
              <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                Best: {formatMeasure(skill.bestValue, skill.curriculumSkill.measureUnit)}
              </Typography>
            )}
          </Typography>
          {skill.note && (
            <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic', display: 'block' }}>
              &ldquo;{skill.note}&rdquo;
            </Typography>
          )}
        </Box>

        {hasRecord && (
          <Tooltip title="Change history">
            <Box
              onClick={() => setHistoryOpen((v) => !v)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
                color: historyOpen ? 'primary.main' : 'text.disabled',
                flexShrink: 0,
              }}
            >
              <History size={16} />
            </Box>
          </Tooltip>
        )}

        <StatusDot status={skill.status} />
      </Box>

      {hasRecord && (
        <Collapse in={historyOpen}>
          <Box sx={{ px: 2, pb: 1.5 }}>
            <Divider sx={{ mb: 1 }} />
            {historyOpen && <SkillHistoryPanel skillId={skill.id} measureUnit={skill.curriculumSkill?.measureUnit} />}
          </Box>
        </Collapse>
      )}
    </Card>
  );
}

export default function StudentSkillsPage() {
  const [data, setData] = useState<PortalStudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [searchParams] = useSearchParams();

  useEffect(() => {
    getStudentPortal()
      .then((raw) => {
        const d = raw;
        setData(d);
        if (d.studentClasses.length > 0) {
          // Preselect the class passed from the My Classes card, if valid.
          const preselect = searchParams.get('classId');
          const match = preselect && d.studentClasses.find((c) => c.id === preselect);
          setSelectedClassId(match ? preselect! : d.studentClasses[0].id);
        }
      })
      .catch(() => setError('Failed to load skills.'))
      .finally(() => setLoading(false));
  }, [searchParams]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: '4rem' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  const classes = data?.studentClasses ?? [];
  const selected: PortalStudentClass | undefined = classes.find((p) => p.id === selectedClassId);

  const stages = selected?.class.curriculum?.stages ?? [];
  const skillMap = new Map(
    (selected?.studentClassSkills ?? []).map((s) => [s.curriculumSkillId, s])
  );

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: '0.5rem' }}>
        Hi, {data?.name}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: '2rem' }}>
        Your skills, skill map, badges and certificates.
      </Typography>

      {data?.id && (
        <Box sx={{ mb: 2 }}>
          <StudentBadgeShelf
            source="me"
            title="My badges & certificates"
            emptyText="No badges yet. Keep practising, they're awarded automatically."
          />
        </Box>
      )}

      {classes.length === 0 ? (
        <Alert severity="info">No classes found.</Alert>
      ) : (
        <>
          {classes.length > 1 && (
            <FormControl sx={{ mb: 2, minWidth: '16rem' }}>
              <InputLabel>Class</InputLabel>
              <Select
                value={selectedClassId}
                label="Class"
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {classes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.class.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          {selectedClassId && <FamilyGoalsCard studentClassId={selectedClassId} />}

          {stages.length === 0 ? (
            <Alert severity="info">No stages/skills defined for this class yet.</Alert>
          ) : (
            <ProgressViewSwitch
              curriculum={selected?.class.curriculum ?? undefined}
              statusBySkillId={new Map([...skillMap].map(([id, r]) => [id, r.status]))}
              bestBySkillId={new Map([...skillMap].flatMap(([id, r]) => (r.bestValue != null ? [[id, r.bestValue] as [string, number]] : [])))}
            >
            <Stack spacing={2}>
              {stages.map((stage) => (
                <Card key={stage.id} variant="outlined" sx={{ borderRadius: '0.75rem' }}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Typography variant="overline" color="primary" sx={{ fontWeight: 700, letterSpacing: '0.1em' }}>
                      {stage.name}
                    </Typography>
                    {stage.description && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                        {stage.description}
                      </Typography>
                    )}
                    <Divider sx={{ mb: 1.5, mt: 0.5 }} />
                    <Stack spacing={1}>
                      {(stage.skills ?? []).length === 0 ? (
                        <Typography variant="body2" color="text.secondary">No skills in this stage.</Typography>
                      ) : (
                        (stage.skills ?? []).map((skill) => {
                          const record = skillMap.get(skill.id);
                          const fakeRecord = {
                            ...skill,
                            id: record?.id ?? '',
                            studentClassId: selected?.id ?? '',
                            curriculumSkillId: skill.id,
                            status: record?.status ?? 0,
                            note: record?.note ?? null,
                            curriculumSkill: skill,
                          };
                          return <SkillRow key={skill.id} skill={fakeRecord as any} />;
                        })
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
            </ProgressViewSwitch>
          )}
        </>
      )}
    </Box>
  );
}
