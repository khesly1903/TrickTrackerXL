import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DialogActions,
  Button,
  Box,
  Typography,
  Chip,
  CircularProgress,
  Alert,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  TextField,
  Divider,
  Stack,
  Tooltip,
  Collapse,
  ToggleButton,
  ToggleButtonGroup,
  IconButton,
  ButtonBase,
  Tabs,
  Tab,
  InputAdornment,
  MenuItem,
  DialogContent,
  alpha,
  // useTheme,
} from '@mui/material';
import AppDialog from '../../components/AppDialog';
import { Star, StickyNote, HelpCircle, History, ChevronDown, ChevronLeft, ChevronRight, Lock, Eye, Search, CopyPlus, Sparkles, Target, Layers } from 'lucide-react';
import { assignClassSkillGoals, getClassGoalMonth, monthKeyOf, monthLabel, type ClassGoalMonth } from '../../api/skillGoals.api';
import AssignGoalsDialog from '../skill-goals/AssignGoalsDialog';
import SkillGoalsPanel from '../skill-goals/SkillGoalsPanel';
import { getCurriculum } from '../../api/curricula.api';
import CurriculumMap from '../../components/curriculum/CurriculumMap';
import MeasureInput from '../../components/curriculum/MeasureInput';
import SkillProgressPopover, { type SkillProgressTarget } from '../../components/curriculum/SkillProgressPopover';
import { formatMeasure } from '../../components/curriculum/measure';
import { computeSkillLocks, prerequisiteOrder } from '../../utils/curriculumLocks';
import { getClass, getStudentTrackerStats } from '../../api/classes.api';
import type { StudentTrackerStats, TrackerStatusDistribution } from '../../api/classes.api';
import DistributionBar from './DistributionBar';
import StatusLegend from './StatusLegend';
import { STALE_DAYS, daysSince, lastUpdateLabel } from './trackerProgress';
import { getSkillsForEnrollment, updateSkill, getSkillHistory, checkEarnedBadges } from '../../api/studentClassSkills.api';
import BadgeEarnedDialog, { type EarnedBadges } from '../../components/badges/BadgeEarnedDialog';
import ApplyChangesDialog, { type TrackerTemplate } from './ApplyChangesDialog';
import type {
  ClassSummary as Class,
  StudentClass,
  StudentClassSkill,
  UpdateStudentClassSkillDto,
  SkillHistoryEntry,
  CurriculumStage,
  Curriculum,
  UUID,
} from '../../api/types';

const GOLD = '#C9A84C';
const STATUS_OPTIONS = [
  { value: 1, color: '#9e9e9e', label: 'Just started', short: 'Just started' },
  { value: 2, color: '#ffa726', label: 'Getting there', short: 'Getting there' },
  { value: 3, color: '#66bb6a', label: 'Mastered', short: 'Mastered' },
];
import ErrorSnackbar from '../../components/ErrorSnackbar';
import DialogHeaderWithClose from '../../components/DialogHeaderWithClose';
import ScrollableDialogContent from '../../components/ScrollableDialogContent';
import { useAuth } from '../../context/AuthContext';
import { useDateFormat } from '../../context/DateFormatContext';
import { useToast } from '../../context/ToastContext';

type View = 'students' | 'skills';
// "Stage 2", plus the stage's own name when it isn't just that ("Stage 2 · Beginner").
const stageLabel = (st: { name: string; number: number }) => {
  const base = `Stage ${st.number}`;
  const name = st.name.trim();
  return name && name.toLowerCase() !== base.toLowerCase() ? `${base} · ${name}` : base;
};

type StudentSort = 'name' | 'progress' | 'updated';

const studentName = (enr: StudentClass) =>
  enr.student ? `${enr.student.name} ${enr.student.surname}` : enr.studentId;

// One side of the footer student navigator: arrow + muted name. Keeps its width
// when there is no neighbour so the current student stays centred.
const StudentNavSide: React.FC<{
  direction: 'prev' | 'next';
  enrollment: StudentClass | null;
  disabled?: boolean;
  onClick: () => void;
}> = ({ direction, enrollment, disabled, onClick }) => {
  const name = enrollment ? studentName(enrollment) : '';
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <Tooltip title={enrollment ? `${direction === 'prev' ? 'Previous' : 'Next'}: ${name}` : ''}>
      <span style={{ visibility: enrollment ? 'visible' : 'hidden' }}>
        <ButtonBase
          disabled={!enrollment || disabled}
          onClick={onClick}
          sx={{
            display: 'flex',
            flexDirection: direction === 'prev' ? 'row' : 'row-reverse',
            alignItems: 'center',
            gap: 0.5,
            px: 1,
            py: 0.75,
            borderRadius: 1,
            width: { xs: 'auto', sm: 170 },
            // flex-start is the outer edge in both directions (row-reverse flips it).
            justifyContent: 'flex-start',
            color: 'text.secondary',
            transition: 'color 120ms, background-color 120ms',
            '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
            '&.Mui-disabled': { opacity: 0.5 },
          }}
        >
          <Icon size={18} style={{ flexShrink: 0 }} />
          <Typography
            variant="body2"
            noWrap
            sx={{
              color: 'inherit',
              display: { xs: 'none', sm: 'block' },
              minWidth: 0,
              textAlign: direction === 'prev' ? 'left' : 'right',
            }}
          >
            {name}
          </Typography>
        </ButtonBase>
      </span>
    </Tooltip>
  );
};

// Sort key for "lowest progress first": mean of the skill and trick rates that exist.
// Skills and tricks share the same status steps, so the per-student bar sums both.
const mergeDistributions = (a: TrackerStatusDistribution, b: TrackerStatusDistribution): TrackerStatusDistribution => ({
  unset: a.unset + b.unset,
  notYet: a.notYet + b.notYet,
  gettingThere: a.gettingThere + b.gettingThere,
  mastered: a.mastered + b.mastered,
});

const progressKey = (stat: StudentTrackerStats | undefined) => {
  const rates = [stat?.skillRate, stat?.trickRate].filter((r): r is number => r != null);
  return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : -1;
};

interface SkillsByStage {
  stage: CurriculumStage;
  skills: StudentClassSkill[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  cls: Class | null;
}

const TrackerDialog: React.FC<Props> = ({ open, onClose, cls }) => {
  const goalMonth = monthKeyOf();
  const [classGoals, setClassGoals] = useState<ClassGoalMonth>({});
  const [classAssignOpen, setClassAssignOpen] = useState(false);
  // Student view tabs: the tracker itself, or the month's goals + history.
  const [skillsTab, setSkillsTab] = useState<'tracker' | 'plan'>('tracker');
  // const theme = useTheme();
  // Admins and the class's instructors may track (the server enforces it).
  const { user } = useAuth();
  const canTakeAttendanceHere = user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR';
  const { formatDateTime } = useDateFormat();
  const { showToast } = useToast();
  const [view, setView] = useState<View>('students');
  const [enrollments, setEnrollments] = useState<StudentClass[]>([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState<StudentClass | null>(null);
  const [skillsByStage, setSkillsByStage] = useState<SkillsByStage[]>([]);
  const [changes, setChanges] = useState<Record<UUID, UpdateStudentClassSkillDto>>({});
  const [openNotes, setOpenNotes] = useState<Set<UUID>>(new Set());
  const [openHistory, setOpenHistory] = useState<Set<UUID>>(new Set());
  const [historyData, setHistoryData] = useState<Record<UUID, SkillHistoryEntry[]>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [skillsView, setSkillsView] = useState<'list' | 'map'>('list');
  const [mapEdit, setMapEdit] = useState<{ at: { top: number; left: number }; target: SkillProgressTarget } | null>(null);
  const [classLocationId, setClassLocationId] = useState<UUID | null>(null);
  const [studentStats, setStudentStats] = useState<Record<UUID, StudentTrackerStats>>({});
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<StudentSort>('name');
  // Navigation waiting on the unsaved-changes prompt.
  const [pendingNav, setPendingNav] = useState<(() => void) | null>(null);
  const [earned, setEarned] = useState<EarnedBadges | null>(null);
  const [skillFilter, setSkillFilter] = useState<'all' | 'open' | 'changed'>('all');
  const [collapsedStages, setCollapsedStages] = useState<Set<UUID>>(new Set());
  // Last saved student's changes, offered to the next student ("apply the same").
  const [template, setTemplate] = useState<TrackerTemplate | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  // Awards already celebrated this session, so a later save doesn't repeat them.
  const shownAwardIds = useRef<Set<UUID>>(new Set());

  // After a save: ask the server what was earned since the first saved record's
  // (server-side) updatedAt. Best effort — a failure never blocks the tracker.
  const announceEarnedBadges = async (enrollment: StudentClass, savedAt: string[]) => {
    if (!savedAt.length) return;
    const since = new Date(Math.min(...savedAt.map((t) => new Date(t).getTime())) - 1000).toISOString();
    try {
      const res = await checkEarnedBadges(enrollment.id, since);
      const fresh = (list: typeof res.studentAwards) => list.filter((a) => !shownAwardIds.current.has(a.id));
      const studentAwards = fresh(res.studentAwards);
      const instructorAwards = fresh(res.instructorAwards);
      if (!studentAwards.length && !instructorAwards.length) return;
      for (const a of [...studentAwards, ...instructorAwards]) shownAwardIds.current.add(a.id);
      setEarned({ studentName: studentName(enrollment), studentAwards, instructorAwards });
    } catch {
      // ignore
    }
  };

  const loadClassGoals = (locationId: UUID) =>
    getClassGoalMonth('admin', locationId, goalMonth)
      .then(setClassGoals)
      .catch(() => setClassGoals({}));

  const loadStudentStats = (locationId: UUID) =>
    getStudentTrackerStats(locationId)
      .then((data) => setStudentStats(Object.fromEntries(data.map((d) => [d.studentClassId, d]))))
      .catch(() => {});

  // Prerequisites / unlock rules live on the curriculum, not on the progress rows.
  const curriculumId = cls?.curriculum?.id;
  useEffect(() => {
    if (!open || !curriculumId) return;
    getCurriculum(curriculumId)
      .then(setCurriculum)
      .catch(() => setCurriculum(null));
  }, [open, curriculumId]);

  useEffect(() => {
    if (!open || !cls) return;
    setLoading(true);
    setError(null);
    // No locations in TrickTracker: the class itself holds the enrollments.
    setClassLocationId(cls.id);
    Promise.all([getClass(cls.id), loadStudentStats(cls.id), loadClassGoals(cls.id)])
      .then(([detail]) =>
        setEnrollments(
          detail.students.map((st) => ({
            id: st.studentClassId,
            studentId: st.id,
            isActive: true,
            enrolledAt: st.enrolledAt,
            student: { id: st.id, name: st.name, surname: st.surname },
          })),
        ),
      )
      .catch(() => setError('Failed to load students.'))
      .finally(() => setLoading(false));
  }, [open, cls]);

  const handleClose = () => {
    setView('students');
    setSearch('');
    setSort('name');
    setStudentStats({});
    setClassGoals({});
    setSkillsTab('tracker');
    setClassLocationId(null);
    setPendingNav(null);
    setSkillFilter('all');
    setCollapsedStages(new Set());
    setEarned(null);
    shownAwardIds.current = new Set();
    setTemplate(null);
    setApplyOpen(false);
    setSkillsView('list');
    setCurriculum(null);
    setSelectedEnrollment(null);
    setSkillsByStage([]);
    setChanges({});
    setOpenNotes(new Set());
    setOpenHistory(new Set());
    setHistoryData({});
    setError(null);
    onClose();
  };

  // silent: refresh in place (map quick edit) — no spinner, other unsaved edits kept.
  const handleSelectStudent = async (enrollment: StudentClass, silent = false) => {
    setSelectedEnrollment(enrollment);
    if (!silent) setLoading(true);
    setError(null);
    try {
      const skills = await getSkillsForEnrollment(enrollment.id, !!studentStats[enrollment.id]?.trackerLocked);
      const stageMap = new Map<string, SkillsByStage>();
      for (const skill of skills) {
        const stage = skill.curriculumSkill?.stage;
        if (!stage) continue;
        if (!stageMap.has(stage.id)) {
          stageMap.set(stage.id, { stage, skills: [] });
        }
        stageMap.get(stage.id)!.skills.push(skill);
      }
      const ordered = Array.from(stageMap.values()).sort(
        (a, b) => a.stage.order - b.stage.order,
      );
      setSkillsByStage(ordered);
      if (!silent) {
        setChanges({});
        setOpenNotes(new Set());
        // Finished stages start collapsed so the open work is on top.
        setCollapsedStages(
          new Set(ordered.filter((g) => g.skills.every((sk) => sk.status === 3)).map((g) => g.stage.id)),
        );
      }
      setView('skills');
    } catch {
      setError('Failed to load skills.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleHistory = async (skillId: UUID) => {
    const next = new Set(openHistory);
    if (next.has(skillId)) {
      next.delete(skillId);
      setOpenHistory(next);
      return;
    }
    next.add(skillId);
    setOpenHistory(next);
    if (!historyData[skillId]) {
      try {
        const data = await getSkillHistory(skillId);
        setHistoryData((prev) => ({ ...prev, [skillId]: data }));
      } catch {
        setHistoryData((prev) => ({ ...prev, [skillId]: [] }));
      }
    }
  };

  const allSkills = useMemo(() => skillsByStage.flatMap((g) => g.skills), [skillsByStage]);

  const STATUS_LABELS: Record<number, string> = {
    0: '—',
    1: 'Just started',
    2: 'Getting there',
    3: 'Mastered',
  };

  const handleSkillChange = (skillId: UUID, field: keyof UpdateStudentClassSkillDto, value: unknown) => {
    const saved = allSkills.find((sk) => sk.id === skillId);
    setChanges((prev) => {
      const entry: UpdateStudentClassSkillDto = { ...prev[skillId], [field]: value };
      // Back to the saved value → not a change any more.
      if (saved && field === 'status' && value === saved.status) delete entry.status;
      if (saved && field === 'note' && value === (saved.note ?? '')) delete entry.note;
      const next = { ...prev };
      if (Object.keys(entry).length === 0) delete next[skillId];
      else next[skillId] = entry;
      return next;
    });
  };

  // Reaching the target marks the item Mastered (still editable before saving);
  // dropping back under it restores the saved status. STRICT locks are respected.
  const handleValueChange = (skill: StudentClassSkill, v: number | undefined, isLocked: boolean) => {
    const target = skill.curriculumSkill?.targetValue;
    setChanges((prev) => {
      const next = { ...prev[skill.id], value: v };
      if (target != null && skill.status < 3 && !(strict && isLocked)) {
        if (v !== undefined && v >= target) next.status = 3;
        else if (next.status === 3) delete next.status;
      }
      return { ...prev, [skill.id]: next };
    });
  };

  // Includes unsaved changes, so locks react as the instructor clicks.
  const statusBySkillId = useMemo(
    () => new Map(allSkills.map((s) => [s.curriculumSkillId, changes[s.id]?.status ?? s.status])),
    [allSkills, changes],
  );
  // Saved best, or a higher value typed but not saved yet.
  const bestBySkillId = useMemo(
    () =>
      new Map(
        allSkills.flatMap((s) => {
          const best = Math.max(s.bestValue ?? -Infinity, changes[s.id]?.value ?? -Infinity);
          return Number.isFinite(best) ? [[s.curriculumSkillId, best] as [string, number]] : [];
        }),
      ),
    [allSkills, changes],
  );
  const locks = useMemo(
    () => (curriculum ? computeSkillLocks(curriculum.stages, statusBySkillId, curriculum.lockMode) : null),
    [curriculum, statusBySkillId],
  );
  const strict = curriculum?.lockMode === 'STRICT';

  const openMapEdit = (curriculumSkillId: string, at: { top: number; left: number }) => {
    const rec = allSkills.find((s) => s.curriculumSkillId === curriculumSkillId);
    if (!rec) return;
    const lock = locks?.get(curriculumSkillId);
    const unit = rec.curriculumSkill?.measureUnit;
    setMapEdit({
      at,
      target: {
        recordId: rec.id,
        name: rec.curriculumSkill?.name ?? '',
        isTrick: rec.curriculumSkill?.type === 'TRICK',
        savedStatus: rec.status,
        status: changes[rec.id]?.status ?? rec.status,
        lockReasons: lock?.locked ? lock.reasons : undefined,
        blockedAboveSaved: strict && !!lock?.locked,
        measure: unit ? { unit, target: rec.curriculumSkill?.targetValue ?? null, best: rec.bestValue ?? null } : undefined,
      },
    });
  };

  // Saving on a student makes their saved edits the template; saving again on
  // the same student adds to it, saving on another student starts a new one.
  const recordTemplate = (
    enrollment: StudentClass,
    saved: { before: StudentClassSkill; after: StudentClassSkill; dto: UpdateStudentClassSkillDto }[],
  ) => {
    const items: TrackerTemplate['items'] = {};
    for (const { before, after, dto } of saved) {
      const item: TrackerTemplate['items'][string] = { name: before.curriculumSkill?.name ?? '' };
      if (after.status !== before.status) item.status = after.status;
      if (dto.note !== undefined && dto.note !== (before.note ?? '')) item.note = dto.note;
      if (item.status !== undefined || item.note !== undefined) items[before.curriculumSkillId] = item;
    }
    if (Object.keys(items).length === 0) return;
    setTemplate((prev) =>
      prev?.sourceId === enrollment.id
        ? { ...prev, items: { ...prev.items, ...Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { ...prev.items[k], ...v }])) } }
        : { sourceId: enrollment.id, sourceName: studentName(enrollment), items },
    );
  };

  // Map quick edit saves just this item, then reloads the student.
  const saveMapEdit = async (recordId: string, dto: { status: number; value?: number }) => {
    const saved = await updateSkill(recordId, dto);
    const before = allSkills.find((sk) => sk.id === recordId);
    if (selectedEnrollment) {
      announceEarnedBadges(selectedEnrollment, [saved.updatedAt]);
      if (before) recordTemplate(selectedEnrollment, [{ before, after: saved, dto }]);
    }
    setChanges((prev) => {
      const next = { ...prev };
      delete next[recordId];
      return next;
    });
    setHistoryData((prev) => {
      const next = { ...prev };
      delete next[recordId];
      return next;
    });
    if (selectedEnrollment) await handleSelectStudent(selectedEnrollment, true);
    showToast('Saved');
  };

  // Saves pending edits; false if anything failed (error is shown).
  const saveChanges = async (): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      // One by one, prerequisites first — a STRICT curriculum checks each against
      // what is already saved.
      const depth = curriculum ? prerequisiteOrder(curriculum.stages) : new Map<string, number>();
      const curriculumSkillOf = new Map(allSkills.map((s) => [s.id, s.curriculumSkillId]));
      const ordered = Object.entries(changes).sort(
        ([a], [b]) => (depth.get(curriculumSkillOf.get(a) ?? '') ?? 0) - (depth.get(curriculumSkillOf.get(b) ?? '') ?? 0),
      );
      const savedAt: string[] = [];
      const savedRows: { before: StudentClassSkill; after: StudentClassSkill; dto: UpdateStudentClassSkillDto }[] = [];
      for (const [id, dto] of ordered) {
        const after = await updateSkill(id, dto);
        savedAt.push(after.updatedAt);
        const before = allSkills.find((sk) => sk.id === id);
        if (before) savedRows.push({ before, after, dto });
      }
      if (selectedEnrollment) {
        announceEarnedBadges(selectedEnrollment, savedAt);
        recordTemplate(selectedEnrollment, savedRows);
      }
      setChanges({});
      // Drop cached history so it's refetched with the new entries.
      setOpenHistory(new Set());
      setHistoryData({});
      showToast(`Saved ${ordered.length} change${ordered.length !== 1 ? 's' : ''}`);
      return true;
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Failed to save changes.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    // Stay on this student: reload so new best values / statuses show.
    if ((await saveChanges()) && selectedEnrollment) await handleSelectStudent(selectedEnrollment);
  };

  const changeCount = Object.keys(changes).length;

  const applyTemplateEdits = (edits: Record<UUID, UpdateStudentClassSkillDto>) => {
    setChanges((prev) => {
      const next = { ...prev };
      for (const [id, edit] of Object.entries(edits)) {
        const saved = allSkills.find((sk) => sk.id === id);
        const entry: UpdateStudentClassSkillDto = { ...next[id], ...edit };
        // Landing back on the saved value isn't a change.
        if (saved && entry.status === saved.status) delete entry.status;
        if (saved && entry.note !== undefined && entry.note === (saved.note ?? '')) delete entry.note;
        if (Object.keys(entry).length === 0) delete next[id];
        else next[id] = entry;
      }
      return next;
    });
    showToast(`Applied ${Object.keys(edits).length} change${Object.keys(edits).length !== 1 ? 's' : ''} — review and Save`);
  };
  // Locked trackers (walk-in / expired package) open read-only for staff.
  const readOnlyTracker = !!selectedEnrollment && !!studentStats[selectedEnrollment.id]?.trackerLocked;
  const canEditTracker = canTakeAttendanceHere && !readOnlyTracker;
  const canApplyTemplate =
    canEditTracker && !!template && !!selectedEnrollment && template.sourceId !== selectedEnrollment.id;

  const summaryDistribution = (type: 'SKILL' | 'TRICK') => {
    const d = { unset: 0, notYet: 0, gettingThere: 0, mastered: 0 };
    for (const sk of allSkills) {
      if ((sk.curriculumSkill?.type === 'TRICK') !== (type === 'TRICK')) continue;
      const st = changes[sk.id]?.status ?? sk.status;
      if (st === 3) d.mastered += 1;
      else if (st === 2) d.gettingThere += 1;
      else if (st === 1) d.notYet += 1;
      else d.unset += 1;
    }
    const total = d.unset + d.notYet + d.gettingThere + d.mastered;
    return { dist: d, total, rate: total > 0 ? Math.round((d.mastered / total) * 100) : null };
  };
  const skillSummary = summaryDistribution('SKILL');
  const trickSummary = summaryDistribution('TRICK');
  const masteredNow = skillSummary.dist.mastered + trickSummary.dist.mastered;
  const totalItems = skillSummary.total + trickSummary.total;

  // Runs nav now, or after the instructor decides what to do with unsaved edits.
  const guardUnsaved = (nav: () => void) => {
    if (changeCount > 0) setPendingNav(() => nav);
    else nav();
  };

  const backToStudents = () => {
    setView('students');
    setChanges({});
    setError(null);
    if (classLocationId) loadStudentStats(classLocationId);
  };

  const visibleEnrollments = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrollments.filter((e) => studentName(e).toLowerCase().includes(q));
    const byName = (a: StudentClass, b: StudentClass) => studentName(a).localeCompare(studentName(b));
    return list.sort((a, b) => {
      // Locked trackers (no active package) go last, whatever the sort.
      const lockedDiff = Number(!!studentStats[a.id]?.trackerLocked) - Number(!!studentStats[b.id]?.trackerLocked);
      if (lockedDiff) return lockedDiff;
      if (sort === 'progress') {
        return progressKey(studentStats[a.id]) - progressKey(studentStats[b.id]) || byName(a, b);
      }
      if (sort === 'updated') {
        // Never assessed first, then oldest update first.
        const ta = studentStats[a.id]?.lastUpdatedAt ? new Date(studentStats[a.id].lastUpdatedAt!).getTime() : 0;
        const tb = studentStats[b.id]?.lastUpdatedAt ? new Date(studentStats[b.id].lastUpdatedAt!).getTime() : 0;
        return ta - tb || byName(a, b);
      }
      return byName(a, b);
    });
  }, [enrollments, search, sort, studentStats]);

  // Prev / next follow the list order the instructor picked the student from.
  // The pager steps through open trackers only.
  const pageableEnrollments = visibleEnrollments.filter((e) => !studentStats[e.id]?.trackerLocked);
  const currentIndex = selectedEnrollment
    ? pageableEnrollments.findIndex((e) => e.id === selectedEnrollment.id)
    : -1;
  const prevEnrollment = currentIndex > 0 ? pageableEnrollments[currentIndex - 1] : null;
  const nextEnrollment =
    currentIndex >= 0 && currentIndex < pageableEnrollments.length - 1 ? pageableEnrollments[currentIndex + 1] : null;

  const dialogTitle = () => {
    if (view === 'students') return `${cls?.name ?? ''} — Students`;
    const s = selectedEnrollment?.student;
    return s ? `${s.name} ${s.surname} — Skill Tracker` : 'Skill Tracker';
  };

  const selectedGoalIds = new Set(
    (selectedEnrollment && classGoals[selectedEnrollment.id]?.curriculumSkillIds) || [],
  );

  const classGoalItems = (curriculum?.stages ?? []).flatMap((st) =>
    (st.skills ?? []).map((sk) => ({ id: sk.id, name: sk.name, type: sk.type, stageName: st.name })),
  );

  const assignClassGoals = async (ids: string[]) => {
    if (!classLocationId) return;
    try {
      const res = await assignClassSkillGoals('admin', classLocationId, goalMonth, ids);
      showToast(
        `Goals set for ${res.students} student${res.students !== 1 ? 's' : ''}` +
          (res.lockedStudents ? ` · ${res.lockedStudents} without a package skipped` : ''),
      );
      loadClassGoals(classLocationId);
    } catch (err: any) {
      showToast(err?.response?.data?.message ?? 'Failed to assign goals.', 'error');
      throw err;
    }
  };

  return (
    <AppDialog
      open={open}
      onClose={() => guardUnsaved(handleClose)}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { position: 'relative' } }}
    >
      {saving && (
        // Blocks edits while the changes are being written one by one.
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1.5,
            bgcolor: (t) => alpha(t.palette.background.paper, 0.7),
            backdropFilter: 'blur(2px)',
          }}
        >
          <CircularProgress />
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            Saving {changeCount} change{changeCount !== 1 ? 's' : ''}...
          </Typography>
        </Box>
      )}
      <DialogHeaderWithClose onClose={() => guardUnsaved(handleClose)} sx={{ fontWeight: 700 }}>
        {dialogTitle()}
      </DialogHeaderWithClose>
      {view === 'skills' && (
        <Tabs
          value={skillsTab}
          onChange={(_, v) => setSkillsTab(v)}
          sx={{ px: 3, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab value="tracker" label="Skill tracker" />
          <Tab
            value="plan"
            disabled={readOnlyTracker}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Target size={14} color={GOLD} />
                Monthly plan & history
                {selectedGoalIds.size > 0 && (
                  <Chip label={selectedGoalIds.size} size="small" sx={{ height: 18, fontSize: '0.7rem' }} />
                )}
              </Box>
            }
          />
        </Tabs>
      )}

      <ScrollableDialogContent sx={{
        minHeight: '24rem',
        overflowY: 'auto',
        overflowX: 'hidden',
        '&::-webkit-scrollbar': { display: 'none' },
        msOverflowStyle: 'none',
        scrollbarWidth: 'none',
      }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '16rem' }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {/* ── View 0: Students ── */}
            {view === 'students' && (
              <Box>
                {enrollments.length === 0 ? (
                  <Alert severity="info">No enrolled students for this location.</Alert>
                ) : (
                  <>
                    <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
                      <TextField
                        fullWidth
                        placeholder="Search students..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Search size={18} />
                            </InputAdornment>
                          ),
                        }}
                      />
                      <TextField
                        select
                        label="Sort by"
                        value={sort}
                        onChange={(e) => setSort(e.target.value as StudentSort)}
                        sx={{ minWidth: '13rem' }}
                      >
                        <MenuItem value="name">Name</MenuItem>
                        <MenuItem value="progress">Lowest progress</MenuItem>
                        <MenuItem value="updated">Least recently updated</MenuItem>
                      </TextField>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                      {canTakeAttendanceHere && classLocationId && (curriculum?.stages?.length ?? 0) > 0 && (
                        <Button
                          variant="outlined"
                          startIcon={<Target size={16} />}
                          onClick={() => setClassAssignOpen(true)}
                        >
                          Class goal for {monthLabel(goalMonth).split(' ')[0]}
                        </Button>
                      )}
                      <Box sx={{ ml: 'auto' }}>
                        <StatusLegend />
                      </Box>
                    </Box>
                    {visibleEnrollments.length === 0 ? (
                      <Alert severity="info">No students match your search.</Alert>
                    ) : (
                      <List disablePadding>
                        {/* Column titles; px matches ListItemButton, width matches the bar column. */}
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 2,
                            px: 2,
                            pb: 0.75,
                            borderBottom: 1,
                            borderColor: 'divider',
                          }}
                        >
                          <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                            Student details
                          </Typography>
                          <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5, width: '13rem', flexShrink: 0 }}>
                            Skills / Tricks
                          </Typography>
                        </Box>
                        {visibleEnrollments.map((enr) => {
                          const stat = studentStats[enr.id];
                          const lastUpdatedAt = stat?.lastUpdatedAt ?? null;
                          const isStale = !!lastUpdatedAt && daysSince(lastUpdatedAt) > STALE_DAYS;
                          const skillTotal = stat ? Object.values(stat.skillDistribution).reduce((x, y) => x + y, 0) : 0;
                          const trickTotal = stat ? Object.values(stat.trickDistribution).reduce((x, y) => x + y, 0) : 0;
                          const hasItems = skillTotal + trickTotal > 0;
                          const locked = !!stat?.trackerLocked;
                          return (
                            <ListItem key={enr.id} disablePadding divider>
                              <ListItemButton
                                onClick={() => !locked && handleSelectStudent(enr)}
                                disableRipple={locked}
                                sx={{ borderRadius: '0.5rem', gap: 2, ...(locked && { cursor: 'default', opacity: 0.85 }) }}
                              >
                                <ListItemText
                                  primary={studentName(enr)}
                                  primaryTypographyProps={{ fontSize: '1.05rem', fontWeight: 700 }}
                                  secondaryTypographyProps={{ component: 'div' }}
                                  secondary={
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                      {classGoals[enr.id] && (
                                        <Typography
                                          component="span"
                                          variant="caption"
                                          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.primary', fontWeight: 600 }}
                                        >
                                          <Target size={12} color={GOLD} />
                                          Goals this month {classGoals[enr.id].achieved}/{classGoals[enr.id].total}
                                        </Typography>
                                      )}
                                      {hasItems && !locked &&
                                        (lastUpdatedAt ? (
                                          <Typography
                                            component="span"
                                            variant="caption"
                                            color={isStale ? 'warning.main' : 'text.secondary'}
                                            sx={{ fontWeight: isStale ? 700 : undefined }}
                                          >
                                            {lastUpdateLabel(lastUpdatedAt)}
                                          </Typography>
                                        ) : (
                                          <Typography component="span" variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>
                                            Not assessed
                                          </Typography>
                                        ))}
                                      {stat?.currentStage && (
                                        <Typography
                                          component="span"
                                          variant="caption"
                                          color="text.secondary"
                                          sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                                        >
                                          <Layers size={12} />
                                          {stageLabel(stat.currentStage)}
                                        </Typography>
                                      )}
                                    </Box>
                                  }
                                />
                                {!enr.isActive && <Chip label="Inactive" size="small" variant="outlined" />}
                                {locked && (
                                  <Button
                                    size="small"
                                    startIcon={<Eye size={14} />}
                                    onClick={(e) => { e.stopPropagation(); handleSelectStudent(enr); }}
                                  >
                                    View progress
                                  </Button>
                                )}
                                {hasItems && !locked && (
                                  <Box sx={{ width: '13rem', flexShrink: 0 }}>
                                    <DistributionBar rate={null} dist={mergeDistributions(stat!.skillDistribution, stat!.trickDistribution)} />
                                  </Box>
                                )}
                              </ListItemButton>
                            </ListItem>
                          );
                        })}
                      </List>
                    )}
                  </>
                )}
              </Box>
            )}

            {/* ── View 2b: Monthly plan & history ── */}
            {view === 'skills' && skillsTab === 'plan' && selectedEnrollment && (
              <SkillGoalsPanel
                scope="admin"
                studentClassId={selectedEnrollment.id}
                canEdit={canEditTracker}
                onChanged={() => classLocationId && loadClassGoals(classLocationId)}
              />
            )}

            {/* ── View 2: Skill Tracker ── */}
            {view === 'skills' && skillsTab === 'tracker' && (
              <Box>
                {readOnlyTracker ? (
                  <Alert severity="info" icon={<Lock size={18} />} sx={{ mb: 2, py: 0.5 }}>
                    Read-only — this student has no active package. Add a monthly package to update the tracker.
                  </Alert>
                ) : !canEditTracker && (
                  <Alert severity="warning" sx={{ mb: 2, py: 0.5 }}>
                    You do not have permission to update this skill tracker. View only.
                  </Alert>
                )}

                {totalItems > 0 && (
                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                        <Typography variant="h6" fontWeight={800}>
                          {masteredNow}/{totalItems}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">mastered</Typography>
                      </Box>
                      <Box sx={{ ml: 'auto' }}>
                        <StatusLegend />
                      </Box>
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                      {skillSummary.total > 0 && (
                        <DistributionBar label="Skills" rate={skillSummary.rate} dist={skillSummary.dist} />
                      )}
                      {trickSummary.total > 0 && (
                        <DistributionBar
                          label={
                            <>
                              <Star size={11} fill={GOLD} color={GOLD} /> Tricks
                            </>
                          }
                          rate={trickSummary.rate}
                          dist={trickSummary.dist}
                        />
                      )}
                    </Box>
                  </Box>
                )}

                {canApplyTemplate && skillsByStage.length > 0 && (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      mb: 2,
                      px: 2,
                      py: 1.25,
                      borderRadius: '0.75rem',
                      border: '1px solid',
                      borderColor: (t) => alpha('#8b5cf6', t.palette.mode === 'dark' ? 0.45 : 0.3),
                      background: (t) =>
                        `linear-gradient(110deg, ${alpha('#8b5cf6', t.palette.mode === 'dark' ? 0.22 : 0.1)} 0%, ${alpha('#ec4899', t.palette.mode === 'dark' ? 0.16 : 0.07)} 55%, ${alpha('#f59e0b', t.palette.mode === 'dark' ? 0.14 : 0.06)} 100%)`,
                    }}
                  >
                    {/* Suggestion marker — "smart helper" look */}
                    <Box
                      sx={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 60%, #f59e0b 100%)',
                        boxShadow: '0 4px 12px -2px rgba(139,92,246,0.5)',
                      }}
                    >
                      <Sparkles size={18} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        variant="caption"
                        fontWeight={800}
                        sx={{
                          display: 'block',
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          background: 'linear-gradient(90deg, #8b5cf6, #ec4899)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                      >
                        Suggestion
                      </Typography>
                      <Typography variant="body2">
                        Apply the {Object.keys(template!.items).length} change
                        {Object.keys(template!.items).length !== 1 ? 's' : ''} you saved for <b>{template!.sourceName}</b>?
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      startIcon={<CopyPlus size={16} />}
                      onClick={() => setApplyOpen(true)}
                      sx={{
                        flexShrink: 0,
                        background: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
                        boxShadow: 'none',
                        '&:hover': { background: 'linear-gradient(135deg, #7c3aed 0%, #db2777 100%)', boxShadow: 'none' },
                      }}
                    >
                      Review &amp; apply
                    </Button>
                  </Box>
                )}

                {skillsByStage.length > 0 && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                    {([
                      ['all', 'All'],
                      ['open', 'Not mastered'],
                      ['changed', changeCount > 0 ? `Changed (${changeCount})` : 'Changed'],
                    ] as const).map(([value, label]) => (
                      <Chip
                        key={value}
                        label={label}
                        color={skillFilter === value ? 'primary' : 'default'}
                        variant={skillFilter === value ? 'filled' : 'outlined'}
                        onClick={() => setSkillFilter(value)}
                        disabled={skillsView === 'map'}
                      />
                    ))}
                    <Box sx={{ flex: 1 }} />
                    {curriculum && (
                      <ToggleButtonGroup exclusive value={skillsView} onChange={(_e, v) => v && setSkillsView(v)}>
                        <ToggleButton value="list">List</ToggleButton>
                        <ToggleButton value="map">Map</ToggleButton>
                      </ToggleButtonGroup>
                    )}
                  </Box>
                )}

                {skillsView === 'map' && curriculum ? (
                  <CurriculumMap
                    curriculum={curriculum}
                    statusBySkillId={statusBySkillId}
                    bestBySkillId={bestBySkillId}
                    onSkillClick={openMapEdit}
                    height={460}
                  />
                ) : skillsByStage.length === 0 ? (
                  <Alert severity="info">No skills found for this student&apos;s enrollment type (walk-in).</Alert>
                ) : (() => {
                  // "Not mastered" filters on the saved status so a row doesn't vanish mid-edit.
                  const visibleStages = skillsByStage
                    .map(({ stage, skills }) => ({
                      stage,
                      skills,
                      rows: skills.filter((sk) =>
                        skillFilter === 'open' ? sk.status !== 3 : skillFilter === 'changed' ? !!changes[sk.id] : true,
                      ),
                    }))
                    .filter((g) => g.rows.length > 0);
                  if (visibleStages.length === 0) {
                    return (
                      <Alert severity="info">
                        {skillFilter === 'open' ? 'Everything is mastered.' : 'No unsaved changes.'}
                      </Alert>
                    );
                  }
                  return (
                  <Stack spacing={2.5}>
                    {visibleStages.map(({ stage, skills, rows }) => {
                      const stageMastered = skills.filter((sk) => (changes[sk.id]?.status ?? sk.status) === 3).length;
                      const hasMeasured = skills.some((sk) => sk.curriculumSkill?.measureUnit);
                      // A filter overrides the collapse so matches are never hidden.
                      const collapsed = skillFilter === 'all' && collapsedStages.has(stage.id);
                      return (
                      <Box key={stage.id}>
                        <Box
                          onClick={() => setCollapsedStages((prev) => {
                            const next = new Set(prev);
                            if (next.has(stage.id)) next.delete(stage.id);
                            else next.add(stage.id);
                            return next;
                          })}
                          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', userSelect: 'none', pb: 1 }}
                        >
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography
                              variant="overline"
                              fontWeight={800}
                              sx={{ lineHeight: 1.4, letterSpacing: '0.06em', display: 'block' }}
                              noWrap
                            >
                              {stage.name}
                              <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1, fontWeight: 600, letterSpacing: 0 }}>
                                {stageMastered}/{skills.length}
                              </Typography>
                            </Typography>
                            {stage.description && !collapsed && (
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                {stage.description}
                              </Typography>
                            )}
                          </Box>
                          <Box sx={{ width: '6rem', height: 6, borderRadius: 3, bgcolor: 'action.hover', overflow: 'hidden', flexShrink: 0 }}>
                            <Box sx={{ width: `${skills.length ? (stageMastered / skills.length) * 100 : 0}%`, height: '100%', bgcolor: '#66bb6a' }} />
                          </Box>
                          <Box sx={{ display: 'flex', color: 'text.secondary', transition: 'transform 0.2s', transform: collapsed ? 'rotate(-90deg)' : 'none' }}>
                            <ChevronDown size={18} />
                          </Box>
                        </Box>
                        <Collapse in={!collapsed}>
                        <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                          {rows.map((skill) => {
                            const currentStatus = changes[skill.id]?.status ?? skill.status;
                            const currentNote = changes[skill.id]?.note ?? skill.note ?? '';
                            const isChanged = !!changes[skill.id];
                            const isTrick = skill.curriculumSkill?.type === 'TRICK';
                            const lock = locks?.get(skill.curriculumSkillId);
                            const isLocked = !!lock?.locked;
                            const measureUnit = skill.curriculumSkill?.measureUnit;
                            const targetValue = skill.curriculumSkill?.targetValue;
                            const noteOpen = openNotes.has(skill.id);
                            return (
                              <Box
                                key={skill.id}
                                sx={{
                                  borderBottom: 1,
                                  borderColor: 'divider',
                                  // Unsaved rows get an accent stripe.
                                  boxShadow: (t) => (isChanged ? `inset 3px 0 0 ${t.palette.primary.main}` : 'none'),
                                  bgcolor: isChanged ? 'action.hover' : 'transparent',
                                  transition: 'background-color 0.15s',
                                }}
                              >
                                <Box
                                  sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                      xs: '1fr auto',
                                      md: `minmax(0, 1fr) ${hasMeasured ? '7.5rem ' : ''}auto auto`,
                                    },
                                    alignItems: 'center',
                                    columnGap: 2,
                                    rowGap: 1,
                                    px: 1.5,
                                    py: 1,
                                  }}
                                >
                                  {/* Name, with best / target and the note underneath */}
                                  <Box sx={{ minWidth: 0, gridColumn: { xs: '1 / -1', md: 'auto' } }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                                      {isTrick && <Star size={14} fill={GOLD} color={GOLD} style={{ flexShrink: 0 }} />}
                                      <Typography
                                        variant="body2"
                                        fontWeight={600}
                                        sx={{ wordBreak: 'break-word', opacity: isLocked && strict ? 0.6 : 1 }}
                                      >
                                        {skill.curriculumSkill?.name}
                                      </Typography>
                                      {selectedGoalIds.has(skill.curriculumSkillId) && (
                                        <Tooltip title={`Goal for ${monthLabel(goalMonth)}`} placement="top" arrow>
                                          <Box sx={{ display: 'flex', flexShrink: 0 }}>
                                            <Target size={14} color={GOLD} />
                                          </Box>
                                        </Tooltip>
                                      )}
                                      {skill.curriculumSkill?.description && (
                                        <Tooltip title={skill.curriculumSkill.description} placement="top" arrow>
                                          <Box sx={{ display: 'flex', color: 'text.secondary', cursor: 'help', flexShrink: 0 }}>
                                            <HelpCircle size={14} />
                                          </Box>
                                        </Tooltip>
                                      )}
                                      {isLocked && (
                                        <Tooltip
                                          title={
                                            <span style={{ whiteSpace: 'pre-line' }}>
                                              {(strict ? 'Locked — ' : 'Locked (can still be updated) — ') + lock!.reasons.join('\n')}
                                            </span>
                                          }
                                          placement="top"
                                          arrow
                                        >
                                          <Box sx={{ display: 'flex', color: strict ? 'text.disabled' : 'warning.main', cursor: 'help', flexShrink: 0 }}>
                                            <Lock size={14} />
                                          </Box>
                                        </Tooltip>
                                      )}
                                    </Box>
                                    {measureUnit && (
                                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                        Best: {skill.bestValue != null ? formatMeasure(skill.bestValue, measureUnit) : '—'}
                                        {targetValue != null && ` · Target: ${formatMeasure(targetValue, measureUnit)}`}
                                      </Typography>
                                    )}
                                    {currentNote && !noteOpen && (
                                      <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        noWrap
                                        sx={{ display: 'block', fontStyle: 'italic' }}
                                      >
                                        &ldquo;{currentNote}&rdquo;
                                      </Typography>
                                    )}
                                  </Box>

                                  {/* Record column (kept as a spacer on unmeasured rows so columns line up) */}
                                  {hasMeasured && (
                                    <Box sx={{ display: { xs: measureUnit ? 'block' : 'none', md: 'block' } }}>
                                      {measureUnit && (
                                        <MeasureInput
                                          unit={measureUnit}
                                          best={skill.bestValue ?? null}
                                          value={changes[skill.id]?.value}
                                          disabled={!canEditTracker}
                                          onChange={(v) => handleValueChange(skill, v, isLocked)}
                                          compact
                                          dense
                                        />
                                      )}
                                    </Box>
                                  )}

                                  {/* Status — labelled segments; clicking the selected one clears it */}
                                  <Box
                                    sx={{
                                      display: 'flex',
                                      border: 1,
                                      borderColor: 'divider',
                                      borderRadius: '0.5rem',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    {STATUS_OPTIONS.map((opt, i) => {
                                      // STRICT: a locked item can't go above what is already saved.
                                      const blocked = strict && isLocked && opt.value > skill.status;
                                      const clickable = canEditTracker && !blocked;
                                      const selected = currentStatus === opt.value;
                                      return (
                                        <React.Fragment key={opt.value}>
                                        {/* Arrow between steps: Just started → Getting there → Mastered */}
                                        {i > 0 && (
                                          <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.disabled', flexShrink: 0 }}>
                                            <ChevronRight size={14} />
                                          </Box>
                                        )}
                                        <Tooltip title={blocked ? 'Locked' : selected ? 'Click again to clear' : ''} placement="top">
                                          <Box
                                            component="button"
                                            type="button"
                                            disabled={!clickable}
                                            onClick={() => handleSkillChange(skill.id, 'status', selected ? 0 : opt.value)}
                                            sx={{
                                              border: 0,
                                              px: 1.25,
                                              py: 0.75,
                                              font: 'inherit',
                                              fontSize: '0.75rem',
                                              fontWeight: selected ? 700 : 500,
                                              whiteSpace: 'nowrap',
                                              cursor: clickable ? 'pointer' : 'not-allowed',
                                              bgcolor: selected ? opt.color : 'transparent',
                                              color: selected ? '#fff' : blocked ? 'text.disabled' : 'text.secondary',
                                              transition: 'background-color 0.15s, color 0.15s',
                                              ...(clickable && !selected && { '&:hover': { bgcolor: 'action.hover', color: 'text.primary' } }),
                                            }}
                                          >
                                            {opt.short}
                                          </Box>
                                        </Tooltip>
                                        </React.Fragment>
                                      );
                                    })}
                                  </Box>

                                  {/* Note / history */}
                                  <Box sx={{ display: 'flex' }}>
                                    <Tooltip title={currentNote ? 'Edit note' : 'Add note'}>
                                      <IconButton
                                        color={noteOpen || currentNote ? 'primary' : 'default'}
                                        onClick={() => setOpenNotes((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(skill.id)) next.delete(skill.id);
                                          else next.add(skill.id);
                                          return next;
                                        })}
                                      >
                                        <StickyNote size={17} />
                                      </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Change history">
                                      <IconButton
                                        color={openHistory.has(skill.id) ? 'primary' : 'default'}
                                        onClick={() => handleToggleHistory(skill.id)}
                                      >
                                        <History size={17} />
                                      </IconButton>
                                    </Tooltip>
                                  </Box>
                                </Box>
                                {noteOpen && (
                                  <Box sx={{ px: 1.5, pb: 1.25 }}>
                                    <TextField
                                      placeholder="Add note..."
                                      multiline
                                      rows={2}
                                      fullWidth
                                      autoFocus
                                      value={currentNote}
                                      inputProps={{ maxLength: 256 }}
                                      InputProps={{ readOnly: !canEditTracker }}
                                      onChange={(e) => handleSkillChange(skill.id, 'note', e.target.value)}
                                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: '0.5rem' } }}
                                    />
                                  </Box>
                                )}
                                <Collapse in={openHistory.has(skill.id)}>
                                  <Box sx={{ px: 1.5, pb: 1.25 }}>
                                    <Divider sx={{ mb: 1 }} />
                                    {!historyData[skill.id] ? (
                                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
                                        <CircularProgress size={16} />
                                      </Box>
                                    ) : historyData[skill.id].length === 0 ? (
                                      <Typography variant="caption" color="text.secondary">
                                        No updates yet.
                                      </Typography>
                                    ) : (
                                      <Stack spacing={0.75}>
                                        {historyData[skill.id].map((entry) => {
                                          const who = entry.updatedBy
                                            ? `${entry.updatedBy.name} ${entry.updatedBy.surname}`.trim()
                                            : '—';
                                          const when = formatDateTime(entry.createdAt, { includeYear: true });
                                          const from = entry.fromStatus !== null
                                            ? (STATUS_LABELS[entry.fromStatus] ?? `${entry.fromStatus}`)
                                            : null;
                                          const to = STATUS_LABELS[entry.toStatus] ?? `${entry.toStatus}`;
                                          return (
                                            <Box key={entry.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Typography variant="caption" fontWeight={600}>
                                                  {who}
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
                                                  Recorded: {formatMeasure(entry.value, skill.curriculumSkill?.measureUnit)}
                                                </Typography>
                                              )}
                                              {entry.note && (
                                                <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                                                  &ldquo;{entry.note}&rdquo;
                                                </Typography>
                                              )}
                                              <Divider sx={{ mt: 0.5 }} />
                                            </Box>
                                          );
                                        })}
                                      </Stack>
                                    )}
                                  </Box>
                                </Collapse>
                              </Box>
                            );
                          })}
                        </Box>
                        </Collapse>
                      </Box>
                      );
                    })}
                  </Stack>
                  );
                })()}
              </Box>
            )}
          </>
        )}
      </ScrollableDialogContent>

      <SkillProgressPopover
        anchor={mapEdit?.at ?? null}
        target={mapEdit?.target ?? null}
        disabled={!canEditTracker}
        onClose={() => setMapEdit(null)}
        onSave={saveMapEdit}
      />

      {view === 'skills' && (
        <DialogActions
          sx={{ px: 3, py: 2, display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 1 }}
        >
          <Box sx={{ justifySelf: 'start' }}>
            <Button variant="outlined" onClick={() => guardUnsaved(backToStudents)}>
              Back
            </Button>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            <StudentNavSide
              direction="prev"
              enrollment={prevEnrollment}
              disabled={saving}
              onClick={() => prevEnrollment && guardUnsaved(() => handleSelectStudent(prevEnrollment))}
            />
            <Box sx={{ textAlign: 'center', px: 1.5, minWidth: 0, maxWidth: { xs: 160, sm: 240 } }}>
              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                {selectedEnrollment ? studentName(selectedEnrollment) : ''}
              </Typography>
              {currentIndex >= 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.2 }}>
                  {currentIndex + 1} / {visibleEnrollments.length}
                </Typography>
              )}
            </Box>
            <StudentNavSide
              direction="next"
              enrollment={nextEnrollment}
              disabled={saving}
              onClick={() => nextEnrollment && guardUnsaved(() => handleSelectStudent(nextEnrollment))}
            />
          </Box>
          <Box sx={{ justifySelf: 'end' }}>
            {canEditTracker && (
              <Button
                variant="contained"
                onClick={handleSave}
                disabled={saving || changeCount === 0}
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
              >
                {saving ? 'Saving...' : changeCount > 0 ? `Save (${changeCount} change${changeCount !== 1 ? 's' : ''})` : 'Save'}
              </Button>
            )}
          </Box>
        </DialogActions>
      )}
      <ErrorSnackbar error={error} onClose={() => setError(null)} />
      <AssignGoalsDialog
        open={classAssignOpen}
        onClose={() => setClassAssignOpen(false)}
        title={`Class goal for ${monthLabel(goalMonth)}`}
        subtitle={`Every active student in ${cls?.name ?? 'this class'}`}
        items={classGoalItems}
        assignedIds={new Set()}
        onAssign={assignClassGoals}
      />
      <ApplyChangesDialog
        open={applyOpen}
        template={template}
        targetName={selectedEnrollment ? studentName(selectedEnrollment) : ''}
        skills={allSkills}
        changes={changes}
        curriculum={curriculum}
        onClose={() => setApplyOpen(false)}
        onApply={applyTemplateEdits}
      />

      <AppDialog open={!!pendingNav} onClose={() => setPendingNav(null)} maxWidth="xs" fullWidth>
        <DialogHeaderWithClose onClose={() => setPendingNav(null)}>Unsaved changes</DialogHeaderWithClose>
        <DialogContent>
          <Typography variant="body2">
            You have {changeCount} unsaved change{changeCount !== 1 ? 's' : ''} for this student. Save them before leaving?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPendingNav(null)}>Cancel</Button>
          <Box sx={{ flex: 1 }} />
          <Button
            color="error"
            onClick={() => {
              const nav = pendingNav;
              setPendingNav(null);
              setChanges({});
              nav?.();
            }}
          >
            Discard
          </Button>
          {canEditTracker && (
            <Button
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
              onClick={async () => {
                const nav = pendingNav;
                if (await saveChanges()) {
                  setPendingNav(null);
                  nav?.();
                }
              }}
            >
              {saving ? 'Saving...' : 'Save & continue'}
            </Button>
          )}
        </DialogActions>
      </AppDialog>

      <BadgeEarnedDialog earned={earned} onClose={() => setEarned(null)} />
    </AppDialog>
  );
};

export default TrackerDialog;
