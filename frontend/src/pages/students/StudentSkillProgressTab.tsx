import { useEffect, useState } from 'react';
import { Box, Card, CardContent, Chip, CircularProgress, Collapse, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Activity, ChevronDown, Layers, Star } from 'lucide-react';
import { getSkillsForEnrollment } from '../../api/studentClassSkills.api';
import type { Student, StudentClassSkill } from '../../api/types';
import DistributionBar from '../tracker/DistributionBar';
import StatusLegend from '../tracker/StatusLegend';
import { STATUS_SEGMENTS } from '../tracker/trackerProgress';

// Ported from squadXL pages/students/StudentSkillProgressTab.jsx (keep in sync).
// TrickTracker: no package lock, so every class is readable; progress is loaded
// per enrollment from the tracker endpoint.

type Skill = StudentClassSkill;

// Tracker status (0-3) → segment from the shared tracker palette.
const STATUS_KEY: Record<number, string> = { 0: 'unset', 1: 'notYet', 2: 'gettingThere', 3: 'mastered' };
const segmentFor = (status: number) =>
  STATUS_SEGMENTS.find((seg) => seg.key === (STATUS_KEY[status] || 'unset'))!;

const isTrick = (sk: Skill) => sk.curriculumSkill?.type === 'TRICK';

const distributionOf = (list: Skill[]) => {
  const d = { unset: 0, notYet: 0, gettingThere: 0, mastered: 0 };
  for (const sk of list) d[(STATUS_KEY[sk.status] || 'unset') as keyof typeof d] += 1;
  return d;
};

const rate = (list: Skill[]) =>
  list.length ? Math.round((list.filter((sk) => sk.status === 3).length / list.length) * 100) : null;

function ItemTile({ sk }: { sk: Skill }) {
  const seg = segmentFor(sk.status);
  const assessed = seg.key !== 'unset';
  return (
    <Tooltip title={seg.label} placement="top">
      <Box
        sx={(theme) => ({
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          minWidth: 0,
          px: 1.25,
          py: 0.875,
          borderRadius: '0.5rem',
          border: 1,
          borderColor: assessed ? alpha(seg.color, 0.45) : 'divider',
          borderStyle: assessed ? 'solid' : 'dashed',
          bgcolor: assessed ? alpha(seg.color, theme.palette.mode === 'dark' ? 0.16 : 0.1) : 'transparent',
        })}
      >
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: assessed ? seg.color : 'action.disabled' }} />
        <Typography
          variant="body2"
          noWrap
          sx={{ flex: 1, minWidth: 0, fontWeight: 600, color: assessed ? 'text.primary' : 'text.secondary' }}
        >
          {sk.curriculumSkill?.name || '—'}
        </Typography>
        {isTrick(sk) && <Star size={13} style={{ flexShrink: 0, opacity: 0.6 }} />}
      </Box>
    </Tooltip>
  );
}

function ItemGroup({ label, items }: { label: string; items: Skill[] }) {
  if (items.length === 0) return null;
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(11rem, 1fr))', gap: 0.75 }}>
        {items.map((sk) => (
          <ItemTile key={sk.id} sk={sk} />
        ))}
      </Box>
    </Box>
  );
}

function StageSection({ name, number, list }: { name: string; number: number; list: Skill[] }) {
  const mastered = list.filter((sk) => sk.status === 3).length;
  const pct = Math.round((mastered / list.length) * 100);
  return (
    <Box sx={{ py: 2, '&:not(:first-of-type)': { borderTop: 1, borderColor: 'divider' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
        <Layers size={14} style={{ opacity: 0.6 }} />
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
          <Box component="span" sx={{ fontWeight: 800, textTransform: 'uppercase', mr: 0.5 }}>
            Stage {number}:
          </Box>
          {name}
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: pct === 100 ? '#66bb6a' : 'text.secondary' }}>
          {mastered}/{list.length} mastered
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        <ItemGroup label="Skills" items={list.filter((sk) => !isTrick(sk))} />
        <ItemGroup label="Tricks" items={list.filter(isTrick)} />
      </Box>
    </Box>
  );
}

function ClassProgressCard({ studentClassId, className }: { studentClassId: string; className: string }) {
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let alive = true;
    getSkillsForEnrollment(studentClassId)
      .then((rows) => alive && setSkills(rows))
      .catch(() => alive && setSkills([]));
    return () => {
      alive = false;
    };
  }, [studentClassId]);

  if (skills === null) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress size={20} />
      </Box>
    );
  }
  if (skills.length === 0) {
    return (
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '0.75rem', px: 2, py: 1.5 }}>
        <Typography fontWeight={700}>{className}</Typography>
        <Typography variant="body2" color="text.secondary">
          No curriculum linked to this class yet.
        </Typography>
      </Box>
    );
  }

  // Rows come back in curriculum order (stage, then item).
  const stageMap = new Map<string, Skill[]>();
  for (const sk of skills) {
    const key = sk.curriculumSkill?.stage?.id ?? '—';
    stageMap.set(key, [...(stageMap.get(key) ?? []), sk]);
  }
  const stages = [...stageMap.values()];
  const skillItems = skills.filter((sk) => !isTrick(sk));
  const trickItems = skills.filter(isTrick);
  const mastered = skills.filter((sk) => sk.status === 3).length;

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '0.75rem', overflow: 'hidden', bgcolor: 'background.paper' }}>
      <Box
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        sx={{ p: 2, bgcolor: 'action.hover', cursor: 'pointer', userSelect: 'none', '&:hover': { bgcolor: 'action.selected' } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700} noWrap sx={{ flex: 1, minWidth: 0 }}>
            {className}
          </Typography>
          <Chip
            label={`${mastered}/${skills.length} mastered`}
            sx={{ height: '1.6rem', fontSize: '0.75rem', fontWeight: 700, bgcolor: alpha('#66bb6a', 0.15), color: '#388e3c' }}
          />
          <Box sx={{ display: 'flex', color: 'text.secondary', transition: 'transform 0.2s', transform: expanded ? 'rotate(180deg)' : 'none' }}>
            <ChevronDown size={18} />
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: trickItems.length ? '1fr 1fr' : '1fr' }, gap: 2 }}>
          {skillItems.length > 0 && (
            <DistributionBar
              label={
                <>
                  <Activity size={12} /> Skills · {skillItems.length}
                </>
              }
              rate={rate(skillItems)}
              dist={distributionOf(skillItems)}
            />
          )}
          {trickItems.length > 0 && (
            <DistributionBar
              label={
                <>
                  <Star size={12} /> Tricks · {trickItems.length}
                </>
              }
              rate={rate(trickItems)}
              dist={distributionOf(trickItems)}
            />
          )}
        </Box>
      </Box>
      <Collapse in={expanded} unmountOnExit>
        <Box sx={{ px: 2 }}>
          {stages.map((list, i) => (
            <StageSection key={list[0].curriculumSkill?.stage?.id ?? i} name={list[0].curriculumSkill?.stage?.name ?? '—'} number={i + 1} list={list} />
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}

/** Student page: skill progress per active class (click a class to see every item). */
export default function StudentSkillProgressTab({ classes }: { classes: Student['classes'] }) {
  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
          <Activity size={16} />
          <Typography variant="h6" sx={{ flex: 1 }}>
            Skill progress
          </Typography>
          {classes.length > 0 && <StatusLegend />}
        </Box>
        {classes.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Not in any class yet, so no skills are tracked.
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {classes.map((c) => (
              <ClassProgressCard key={c.studentClassId} studentClassId={c.studentClassId} className={c.name} />
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
