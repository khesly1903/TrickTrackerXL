import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  DialogActions,
  Divider,
  DialogContent,
  FormControlLabel,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  ButtonBase,
  Typography,
} from '@mui/material';
import AppDialog from '../../../components/AppDialog';
import { Copy, Pencil, Plus, Printer, RotateCcw, Trash2, Ban, FileText, Info } from 'lucide-react';
import DialogHeaderWithClose from '../../../components/DialogHeaderWithClose';
import BadgeMedal from '../../../components/badges/BadgeMedal';
import CertificateSeal from '../../../components/badges/CertificateSeal';

// Sash / Swoosh band presets (null = the default near-black).
const BAND_COLORS: { label: string; value: string | null }[] = [
  { label: 'Black (default)', value: null },
  { label: 'Navy', value: '#1a237e' },
  { label: 'Burgundy', value: '#6d1b2b' },
  { label: 'Forest green', value: '#1b4d2e' },
  { label: 'Gold', value: '#c9a84c' },
  { label: 'Silver', value: '#a8a9ad' },
];
import { SEAL_METALS, sealMetal } from '../../../components/badges/certificateColorSets';
import {
  BADGE_ICONS,
  DEFAULT_CERTIFICATE_TEXT,
  SHAPE_LABELS,
  awardContext,
  byDifficulty,
  difficultyColor,
  DIFFICULTY_COLORS,
  MAX_BADGE_DIFFICULTY,
  fillTemplate,
  type TemplateValues,
} from '../../../components/badges/badgeUtils';
import BadgeUploads from '../../../components/badges/BadgeUploads';
import AcademyLogoPicker from '../../../components/badges/AcademyLogoPicker';
import CertificateDialog from '../../../components/badges/CertificateDialog';
import BlankCertificateDialog from '../../../components/badges/BlankCertificateDialog';
import ScrollableDialogContent from '../../../components/ScrollableDialogContent';

// What placeholders look like in the designer preview.
const SAMPLE_VALUES: TemplateValues = { stage: 'Stage 2', level: 3, class: 'Tumbling', month: 'November 2026' };

// Seal colour presets; null = the certificate colour.
import { CertificatePreview, type CertificateSheetProps } from '../../../components/badges/CertificateSheet';
import ColorSetLabel from '../../../components/badges/ColorSetLabel';
import CertificateSlotPicker from '../../../components/badges/CertificateSlotPicker';
import {
  ALLOWED_SLOTS,
  DEFAULT_SLOTS,
  POSITION_FIELD,
  SHOW_FIELD,
  canSplitSignatures,
  resolveCertificateLayout,
  type CertificateItem,
  type ToggleableItem,
} from '../../../components/badges/certificateLayout';
import { CornerSwatch } from '../../../components/badges/CertificateCorners';
import { CORNER_SIZES, CORNER_STYLES } from '../../../components/badges/certificateCornerStyles';
import {
  CERTIFICATE_COLOR_SETS,
  CERTIFICATE_COLOR_SET_KEYS,
  certificateLevel,
  isPale,
  textOn,
} from '../../../components/badges/certificateColorSets';
import { getAcademyProfile } from '../../../api/academy.api';

type PreviewAcademy = AcademyProfile | null;

// What a certificate looks like when printed, filled with sample data.
const samplePreview = (
  c: Pick<
    BadgeDefinitionInput,
    'name' | 'certificateText' | 'signerName' | 'signerTitle' | 'signer2Name' | 'signer2Title' | 'icon' | 'kind' | 'shape' | 'imageData' | 'shine' | 'showSeal' | 'sealColor' | 'sealRibbon' | 'sealImage' | 'cornerStyle' | 'cornerSize' | 'cornerBandColor' | 'showMedal' | 'medalPosition' | 'showDate' | 'datePosition' | 'showSignature' | 'signaturePosition' | 'signatureSplit' | 'signature2Position' | 'medalLogo'
  >,
  color: string,
  colorLabel: string | null | undefined,
  academy: PreviewAcademy,
): CertificateSheetProps => ({
  academyName: academy?.name ?? 'Your Academy',
  academySince: academy?.createdAt,
  logoUrl: academy?.logoUrl,
  logoDarkUrl: academy?.logoDarkUrl,
  title: c.name || 'Certificate name',
  recipientName: 'Student Name',
  body: fillTemplate(c.certificateText || DEFAULT_CERTIFICATE_TEXT, {
    ...SAMPLE_VALUES,
    student: 'Student Name',
    badge: c.name || 'Certificate name',
    date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  }),
  context: `${SAMPLE_VALUES.class} · ${SAMPLE_VALUES.stage} · Level ${SAMPLE_VALUES.level}`,
  date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  color,
  colorLabel,
  signerName: c.signerName,
  signerTitle: c.signerTitle,
  signer2Name: c.signer2Name,
  signer2Title: c.signer2Title,
  shine: !!c.shine,
  seal: !!c.showSeal,
  sealColor: c.sealColor,
  sealRibbon: c.sealRibbon,
  sealImage: c.sealImage,
  cornerStyle: c.cornerStyle ?? null,
  cornerSize: c.cornerSize ?? null,
  cornerBandColor: c.cornerBandColor ?? null,
  layout: c,
  medal: { icon: c.icon, kind: c.kind, shape: c.shape ?? 'SQUARE', imageData: c.imageData, logo: c.medalLogo },
});

// Certificates sort by colour level (null last), then difficulty.
const byLevel = (a: BadgeDefinition, b: BadgeDefinition, dir: 'asc' | 'desc') => {
  const la = a.colorLabel ? (a.colorLevel ?? 0) : 0;
  const lb = b.colorLabel ? (b.colorLevel ?? 0) : 0;
  if (!la !== !lb) return la ? -1 : 1;
  return dir === 'asc' ? la - lb : lb - la;
};
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../../../context/ConfirmContext';
import { useDateFormat } from '../../../context/DateFormatContext';
import {
  awardBadge,
  createBadge,
  evaluateBadgeMonth,
  deleteBadge,
  getBadgeAwards,
  getBadges,
  restoreAward,
  revokeAward,
  updateBadge,
} from '../../../api/badges.api';
import { getCurricula } from '../../../api/curricula.api';
import { listClasses as getAllClasses } from '../../../api/classes.api';
import { filterStudents } from '../../../api/students.api';
import { getEnrollments } from '../../../api/studentClasses.api';
import type {
  BadgeAudience,
  BadgeKind,
  BadgeAward,
  BadgeDefinition,
  BadgeDefinitionInput,
  BadgeGoal,
  BadgeGoalType,
  BadgeScope,
  BadgeShape,
  CertificateCornerSize,
  CertificateSlot,
  AcademyProfile,
  CertificateCornerStyle,
  ClassSummary as Class,
  Curriculum,
  Student,
  StudentClass,
} from '../../../api/types';

const errMessage = (e: unknown, fallback: string) => {
  const msg = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(msg) ? msg.join(', ') : (msg ?? fallback);
};

const SCOPE_LABELS: Record<BadgeScope, string> = {
  STAGE: 'Per stage',
  CLASS: 'Per class',
  GLOBAL: 'Once',
  MONTH: 'Every month',
};

const SCOPE_HELP: Record<BadgeScope, string> = {
  STAGE: 'Can be earned once for each curriculum stage, in each class.',
  CLASS: 'Can be earned once for each class.',
  GLOBAL: 'Can be earned once in total.',
  MONTH: 'Checked for each month that ends, on the 1st.',
};

// Numbered block of the badge / certificate dialog.
const FormSection: React.FC<{ step: number; title: string; action?: React.ReactNode; children?: React.ReactNode }> = ({
  step,
  title,
  action,
  children,
}) => (
  <Box>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
      <Box
        sx={{
          width: 24,
          height: 24,
          borderRadius: '50%',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          fontSize: '0.75rem',
          fontWeight: 800,
        }}
      >
        {step}
      </Box>
      <Typography variant="subtitle1" fontWeight={800}>
        {title}
      </Typography>
      {action && <Box sx={{ ml: 'auto' }}>{action}</Box>}
    </Box>
    {children && <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pl: { xs: 0, sm: 4.5 } }}>{children}</Box>}
  </Box>
);

// TrickTracker: student badges only (the backend rejects the others). The parent /
// instructor entries stay so this file keeps matching squadXL's.
const ENABLED_AUDIENCES: BadgeAudience[] = ['STUDENT'];

const AUDIENCES: Record<BadgeAudience, { label: string; scopes: BadgeScope[]; goals: BadgeGoalType[] }> = {
  STUDENT: {
    label: 'Students',
    scopes: ['STAGE', 'CLASS', 'GLOBAL'],
    goals: ['MASTERED_PERCENT', 'SKILL_MASTERED', 'MIN_LEVEL', 'MEASUREMENT_AT_LEAST'],
  },
  PARENT: {
    label: 'Parents',
    scopes: ['MONTH'],
    goals: ['ATTENDANCE_PERCENT', 'ON_TIME_PAYMENT_PERCENT'],
  },
  INSTRUCTOR: {
    label: 'Instructors',
    scopes: ['STAGE', 'CLASS', 'GLOBAL', 'MONTH'],
    goals: [
      'STUDENTS_MASTERED_PERCENT',
      'STUDENTS_EARNED_BADGE',
      'SESSIONS_REPORTED_SAME_DAY',
      'PUNCTUALITY',
      'STUDENTS_ASSESSED_PERCENT',
    ],
  },
};

// Goal ↔ scope compatibility (mirrors the backend validation).
const goalFitsScope = (t: BadgeGoalType, scope: BadgeScope) => {
  if (t === 'MASTERED_PERCENT' || t === 'STUDENTS_MASTERED_PERCENT') return scope === 'STAGE' || scope === 'CLASS';
  if (t === 'SESSIONS_REPORTED_SAME_DAY' || t === 'PUNCTUALITY' || t === 'STUDENTS_ASSESSED_PERCENT')
    return scope === 'MONTH';
  if (t === 'STUDENTS_EARNED_BADGE') return scope !== 'MONTH';
  return true;
};

const GOAL_LABELS: Record<BadgeGoalType, string> = {
  MASTERED_PERCENT: 'Mastered %',
  SKILL_MASTERED: 'Specific item mastered',
  MIN_LEVEL: 'Minimum class level',
  EVENT_ATTENDED: 'Attended badge events',
  ATTENDANCE_PERCENT: "Child's monthly attendance %",
  ON_TIME_PAYMENT_PERCENT: 'Payments on time %',
  STUDENTS_MASTERED_PERCENT: 'Students mastered the stage/class',
  STUDENTS_EARNED_BADGE: 'Students earned a badge',
  SESSIONS_REPORTED_SAME_DAY: 'Attendance reported same day',
  MEASUREMENT_AT_LEAST: 'Measured value reached',
  PUNCTUALITY: 'On time to their classes',
  STUDENTS_ASSESSED_PERCENT: 'Students assessed this month',
};

const UNIT_LABEL = { SECONDS: 's', REPS: 'reps', METERS: 'm' } as const;

const ITEM_LABEL = { ALL: 'items', SKILL: 'skills', TRICK: 'tricks' } as const;

// Patron's list as editable starting points — nothing is created until saved.
const TEMPLATES: { key: string; label: string; badge: BadgeDefinitionInput }[] = [
  {
    key: 'super',
    label: 'Super Achiever — 65% mastered in 2 months',
    badge: {
      audience: 'STUDENT',
      name: 'Super Achiever',
      description: 'Mastered 65% of this stage within 2 months of enrolling.',
      kind: 'BADGE',
      scope: 'STAGE',
      icon: 'rocket',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 65, itemType: 'ALL', withinDays: 60 } }],
    },
  },
  {
    key: 'skill',
    label: 'Skill Master — all skills of the stage',
    badge: {
      audience: 'STUDENT',
      name: 'Skill Master',
      description: 'Mastered every skill of this stage.',
      kind: 'BADGE',
      scope: 'STAGE',
      icon: 'medal',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 100, itemType: 'SKILL' } }],
    },
  },
  {
    key: 'trick',
    label: 'Trick Master — all tricks of the stage',
    badge: {
      audience: 'STUDENT',
      name: 'Trick Master',
      description: 'Mastered every trick of this stage.',
      kind: 'BADGE',
      scope: 'STAGE',
      icon: 'star',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 100, itemType: 'TRICK' } }],
    },
  },
  {
    key: 'flipper',
    label: 'Top Flipper — a specific trick mastered',
    badge: {
      audience: 'STUDENT',
      name: 'Top Flipper',
      description: 'Completed the Triple Backhandspring.',
      kind: 'BADGE',
      scope: 'GLOBAL',
      icon: 'flame',
      goals: [{ type: 'SKILL_MASTERED', params: {} }],
    },
  },
  {
    key: 'stage-complete',
    label: 'Stage Complete certificate — 70% mastered',
    badge: {
      audience: 'STUDENT',
      name: 'Stage Complete',
      description: 'Completed this stage (70% mastered).',
      kind: 'CERTIFICATE',
      scope: 'STAGE',
      icon: 'award',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 70, itemType: 'ALL' } }],
    },
  },
  {
    key: 'class-complete',
    label: 'Class Complete certificate — every stage 70%',
    badge: {
      audience: 'STUDENT',
      name: 'Class Complete',
      description: 'Completed every stage of this class (70% mastered each).',
      kind: 'CERTIFICATE',
      scope: 'CLASS',
      icon: 'crown',
      goals: [{ type: 'MASTERED_PERCENT', params: { percent: 70, itemType: 'ALL', perStage: true } }],
    },
  },
  {
    key: 'handstander',
    label: 'Top Handstander — 2 min handstand at Level 3+',
    badge: {
      audience: 'STUDENT',
      name: 'Top Handstander',
      description: 'Held a 2-minute handstand against the wall at Level 3 or above.',
      kind: 'BADGE',
      scope: 'GLOBAL',
      icon: 'target',
      goals: [
        { type: 'MEASUREMENT_AT_LEAST', params: { value: 120 } },
        { type: 'MIN_LEVEL', params: { level: 3 } },
      ],
    },
  },
  {
    key: 'dedicated-parent',
    label: 'Parent · Dedicated Parent — child attended 70–79% this month',
    badge: {
      audience: 'PARENT',
      name: 'Dedicated Parent',
      description: 'Your child attended 70–79% of classes this month.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'heart',
      goals: [{ type: 'ATTENDANCE_PERCENT', params: { min: 70, max: 79 } }],
    },
  },
  {
    key: 'super-parent',
    label: 'Parent · Super Parent — child attended 80%+ this month',
    badge: {
      audience: 'PARENT',
      name: 'Super Parent',
      description: 'Your child attended 80% or more of classes this month.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'crown',
      goals: [{ type: 'ATTENDANCE_PERCENT', params: { min: 80 } }],
    },
  },
  {
    key: 'payment-pro',
    label: 'Parent · Payment Pro — every payment on time since enrolling',
    badge: {
      audience: 'PARENT',
      name: 'Payment Pro',
      description: 'Every payment since enrolling was made on time.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'shield',
      goals: [{ type: 'ON_TIME_PAYMENT_PERCENT', params: { percent: 100, graceDays: 7 } }],
    },
  },
  {
    key: 'attendance-pro',
    label: 'Instructor · Attendance Pro — 95% of classes reported same day',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Attendance Pro',
      description: '95% of their classes had attendance reported on the same day.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'zap',
      goals: [{ type: 'SESSIONS_REPORTED_SAME_DAY', params: { percent: 95 } }],
    },
  },
  {
    key: 'punctual-hero',
    label: 'Instructor · Punctual Hero — 95% on time, under 2 absences',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Punctual Hero',
      description: 'On time to 95% of their classes with fewer than 2 absences this month.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'shield',
      goals: [{ type: 'PUNCTUALITY', params: { onTimePercent: 95, maxAbsences: 1 } }],
    },
  },
  {
    key: 'assessment-pro',
    label: 'Instructor · Assessment Pro — 70% of students assessed this month',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Assessment Pro',
      description: '70% of their students were assessed this month.',
      kind: 'BADGE',
      scope: 'MONTH',
      icon: 'sparkles',
      goals: [{ type: 'STUDENTS_ASSESSED_PERCENT', params: { percent: 70 } }],
    },
  },
  {
    key: 'handstand-instructor',
    label: 'Instructor · Top Handstand Instructor — 60% of Level 3+ students are Top Handstanders',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Top Handstand Instructor',
      description: '60% or more of their Level 3+ students earned Top Handstander.',
      kind: 'BADGE',
      scope: 'GLOBAL',
      icon: 'target',
      goals: [{ type: 'STUDENTS_EARNED_BADGE', params: { studentPercent: 60, minLevel: 3 } }],
    },
  },
  {
    key: 'skill-master-instructor',
    label: 'Instructor · Skill Master Instructor — 70% of students mastered all skills',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Skill Master Instructor',
      description: '70% of their students mastered every skill of this stage.',
      kind: 'BADGE',
      scope: 'STAGE',
      icon: 'medal',
      goals: [{ type: 'STUDENTS_MASTERED_PERCENT', params: { studentPercent: 70, masteryPercent: 100, itemType: 'SKILL' } }],
    },
  },
  {
    key: 'trick-master-instructor',
    label: 'Instructor · Trick Master Instructor — 70% of students mastered all tricks',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Trick Master Instructor',
      description: '70% of their students mastered every trick of this stage.',
      kind: 'BADGE',
      scope: 'STAGE',
      icon: 'star',
      goals: [{ type: 'STUDENTS_MASTERED_PERCENT', params: { studentPercent: 70, masteryPercent: 100, itemType: 'TRICK' } }],
    },
  },
  {
    key: 'flip-instructor',
    label: 'Instructor · Top Level 4 Flip Instructor — 60% of Level 4+ students are Top Flippers',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Top Level 4 Flip Instructor',
      description: '60% or more of their Level 4+ students earned Top Flipper.',
      kind: 'BADGE',
      scope: 'GLOBAL',
      icon: 'flame',
      goals: [{ type: 'STUDENTS_EARNED_BADGE', params: { studentPercent: 60, minLevel: 4 } }],
    },
  },
  {
    key: 'stage-master-instructor',
    label: 'Instructor · Stage Master Instructor — 70% of students completed the stage',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Stage Master Instructor',
      description: '70% of their students earned the Stage Complete certificate for this stage.',
      kind: 'CERTIFICATE',
      scope: 'STAGE',
      icon: 'award',
      goals: [{ type: 'STUDENTS_EARNED_BADGE', params: { studentPercent: 70 } }],
    },
  },
  {
    key: 'class-master-instructor',
    label: 'Instructor · Class Level Master Instructor — 70% of students completed the class',
    badge: {
      audience: 'INSTRUCTOR',
      name: 'Class Level Master Instructor',
      description: '70% of their students earned the Class Complete certificate for this class.',
      kind: 'CERTIFICATE',
      scope: 'CLASS',
      icon: 'crown',
      goals: [{ type: 'STUDENTS_EARNED_BADGE', params: { studentPercent: 70 } }],
    },
  },
];

const KIND_LABELS: Record<BadgeKind, string> = { BADGE: 'Badge', CERTIFICATE: 'Certificate' };

const EMPTY: BadgeDefinitionInput = {
  audience: 'STUDENT',
  name: '',
  description: '',
  kind: 'BADGE',
  scope: 'STAGE',
  curriculumId: null,
  icon: 'award',
  difficulty: 0,
  goals: [{ type: 'MASTERED_PERCENT', params: { percent: 70, itemType: 'ALL' } }],
};

const DEFAULT_PARAMS: Record<BadgeGoalType, BadgeGoal['params']> = {
  MASTERED_PERCENT: { percent: 70, itemType: 'ALL' },
  SKILL_MASTERED: {},
  MIN_LEVEL: { level: 3 },
  EVENT_ATTENDED: { count: 1 },
  ATTENDANCE_PERCENT: { min: 80 },
  ON_TIME_PAYMENT_PERCENT: { percent: 100, graceDays: 7 },
  STUDENTS_MASTERED_PERCENT: { studentPercent: 70, masteryPercent: 100, itemType: 'ALL' },
  STUDENTS_EARNED_BADGE: { studentPercent: 70 },
  SESSIONS_REPORTED_SAME_DAY: { percent: 95 },
  MEASUREMENT_AT_LEAST: { value: 120 },
  PUNCTUALITY: { onTimePercent: 95, maxAbsences: 1 },
  STUDENTS_ASSESSED_PERCENT: { percent: 70 },
};

type SkillOption = { id: string; label: string; curriculumId: string; measureUnit?: string | null };

const skillOptions = (curricula: Curriculum[]): SkillOption[] =>
  curricula.flatMap((c) =>
    c.stages.flatMap((st) =>
      (st.skills ?? []).map((sk) => ({
        id: sk.id,
        label: `${c.name} › ${st.name} › ${sk.name}`,
        curriculumId: c.id,
        measureUnit: sk.measureUnit ?? null,
      })),
    ),
  );

const describeGoal = (g: BadgeGoal, skills: SkillOption[], badges: BadgeDefinition[] = []): string => {
  const p = g.params;
  switch (g.type) {
    case 'MASTERED_PERCENT':
      return `${p.percent}% of ${ITEM_LABEL[p.itemType ?? 'ALL']} mastered${p.perStage ? ' in every stage' : ''}${
        p.withinDays ? ` within ${p.withinDays} days of enrolling` : ''
      }`;
    case 'SKILL_MASTERED':
      return `Mastered ${skills.find((s) => s.id === p.skillId)?.label.split(' › ').pop() ?? 'a specific item'}`;
    case 'MIN_LEVEL':
      return `Class is Level ${p.level}+`;
    case 'EVENT_ATTENDED':
      return `Attended ${p.count} badge event${(p.count ?? 1) > 1 ? 's' : ''}`;
    case 'ATTENDANCE_PERCENT':
      return p.max != null ? `Child attended ${p.min}–${p.max}% this month` : `Child attended ${p.min}%+ this month`;
    case 'ON_TIME_PAYMENT_PERCENT':
      return `${p.percent}% of payments made within ${p.graceDays} days`;
    case 'STUDENTS_MASTERED_PERCENT':
      return `${p.studentPercent}% of their students mastered ${p.masteryPercent}% of ${ITEM_LABEL[p.itemType ?? 'ALL']}`;
    case 'STUDENTS_EARNED_BADGE':
      return `${p.studentPercent}% of their ${p.minLevel ? `Level ${p.minLevel}+ ` : ''}students earned ${
        badges.find((b) => b.id === p.badgeId)?.name ?? 'a badge'
      }`;
    case 'SESSIONS_REPORTED_SAME_DAY':
      return `${p.percent}% of their classes reported the same day`;
    case 'MEASUREMENT_AT_LEAST': {
      const sk = skills.find((x) => x.id === p.skillId);
      const unit = sk?.measureUnit ? UNIT_LABEL[sk.measureUnit as keyof typeof UNIT_LABEL] : '';
      return `${sk?.label.split(' › ').pop() ?? 'Measured item'} ≥ ${p.value}${unit ? ` ${unit}` : ''}`;
    }
    case 'PUNCTUALITY':
      return `On time to ${p.onTimePercent}% of their classes, at most ${p.maxAbsences} absence${p.maxAbsences === 1 ? '' : 's'}`;
    case 'STUDENTS_ASSESSED_PERCENT':
      return `${p.percent}% of their students had a tracker update this month`;
    default:
      return '';
  }
};

// ─── Goal editor row ──────────────────────────────────────────────────────────

const GoalRow: React.FC<{
  goal: BadgeGoal;
  scope: BadgeScope;
  skills: SkillOption[];
  /** Student badges an instructor goal can point at. */
  studentBadges: BadgeDefinition[];
  onChange: (g: BadgeGoal) => void;
  onRemove: () => void;
}> = ({ goal, scope, skills, studentBadges, onChange, onRemove }) => {
  const p = goal.params;
  const set = (patch: Partial<BadgeGoal['params']>) => onChange({ ...goal, params: { ...p, ...patch } });
  const num = (v: string) => (v === '' ? undefined : Number(v));
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: '0.6rem' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="subtitle2" fontWeight={700}>
          {GOAL_LABELS[goal.type]}
        </Typography>
        <IconButton color="error" onClick={onRemove}>
          <Trash2 size={15} />
        </IconButton>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        {goal.type === 'MASTERED_PERCENT' && (
          <>
            <TextField
              label="Percent"
              type="number"
              value={p.percent ?? ''}
              onChange={(e) => set({ percent: num(e.target.value) })}
              sx={{ width: '7rem' }}
            />
            <TextField
              select
              label="Of"
              value={p.itemType ?? 'ALL'}
              onChange={(e) => set({ itemType: e.target.value as 'ALL' | 'SKILL' | 'TRICK' })}
              sx={{ width: '9rem' }}
            >
              <MenuItem value="ALL">All items</MenuItem>
              <MenuItem value="SKILL">Skills</MenuItem>
              <MenuItem value="TRICK">Tricks</MenuItem>
            </TextField>
            <TextField
              label="Within days of enrolling"
              type="number"
              value={p.withinDays ?? ''}
              onChange={(e) => set({ withinDays: num(e.target.value) })}
              placeholder="any time"
              sx={{ width: '13rem' }}
            />
            {scope === 'CLASS' && (
              <FormControlLabel
                control={<Checkbox checked={!!p.perStage} onChange={(e) => set({ perStage: e.target.checked })} />}
                label="In every stage"
              />
            )}
          </>
        )}
        {goal.type === 'SKILL_MASTERED' && (
          <Autocomplete
            options={skills}
            value={skills.find((s) => s.id === p.skillId) ?? null}
            onChange={(_e, v) => set({ skillId: v?.id })}
            getOptionLabel={(o) => o.label}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label="Skill / trick" />}
            sx={{ flex: '1 1 320px' }}
          />
        )}
        {goal.type === 'MIN_LEVEL' && (
          <TextField
            label="Level at least"
            type="number"
            value={p.level ?? ''}
            onChange={(e) => set({ level: num(e.target.value) })}
            sx={{ width: '9rem' }}
          />
        )}
        {goal.type === 'EVENT_ATTENDED' && (
          <TextField
            label="Events attended"
            type="number"
            value={p.count ?? ''}
            onChange={(e) => set({ count: num(e.target.value) })}
            helperText='Only events marked "Counts for badges"'
            sx={{ width: '14rem' }}
          />
        )}
        {goal.type === 'ATTENDANCE_PERCENT' && (
          <>
            <TextField
              label="From %"
              type="number"
              value={p.min ?? ''}
              onChange={(e) => set({ min: num(e.target.value) })}
              sx={{ width: '7rem' }}
            />
            <TextField
              label="Up to % (optional)"
              type="number"
              value={p.max ?? ''}
              onChange={(e) => set({ max: num(e.target.value) })}
              sx={{ width: '10rem' }}
            />
            <Typography variant="caption" color="text.secondary">
              Per child: attended ÷ expected class sessions in the month (monthly members only).
            </Typography>
          </>
        )}
        {goal.type === 'ON_TIME_PAYMENT_PERCENT' && (
          <>
            <TextField
              label="Percent"
              type="number"
              value={p.percent ?? ''}
              onChange={(e) => set({ percent: num(e.target.value) })}
              sx={{ width: '7rem' }}
            />
            <TextField
              label="Paid within days"
              type="number"
              value={p.graceDays ?? ''}
              onChange={(e) => set({ graceDays: num(e.target.value) })}
              sx={{ width: '10rem' }}
            />
            <Typography variant="caption" color="text.secondary">
              Of every billed month since enrolling — counted from the month start, or from the enrollment / package
              renewal date in that month.
            </Typography>
          </>
        )}
        {(goal.type === 'STUDENTS_MASTERED_PERCENT' || goal.type === 'STUDENTS_EARNED_BADGE') && (
          <TextField
            label="Of their students %"
            type="number"
            value={p.studentPercent ?? ''}
            onChange={(e) => set({ studentPercent: num(e.target.value) })}
            sx={{ width: '10rem' }}
          />
        )}
        {goal.type === 'STUDENTS_MASTERED_PERCENT' && (
          <>
            <TextField
              label="Mastered %"
              type="number"
              value={p.masteryPercent ?? ''}
              onChange={(e) => set({ masteryPercent: num(e.target.value) })}
              sx={{ width: '8rem' }}
            />
            <TextField
              select
              label="Of"
              value={p.itemType ?? 'ALL'}
              onChange={(e) => set({ itemType: e.target.value as 'ALL' | 'SKILL' | 'TRICK' })}
              sx={{ width: '9rem' }}
            >
              <MenuItem value="ALL">All items</MenuItem>
              <MenuItem value="SKILL">Skills</MenuItem>
              <MenuItem value="TRICK">Tricks</MenuItem>
            </TextField>
          </>
        )}
        {goal.type === 'STUDENTS_EARNED_BADGE' && (
          <>
            <TextField
              select
              label="Student badge"
              value={p.badgeId ?? ''}
              onChange={(e) => set({ badgeId: e.target.value })}
              sx={{ flex: '1 1 200px' }}
              helperText={scope === 'STAGE' ? 'Per-stage badges, matched to the same stage' : scope === 'CLASS' ? 'Matched to the same class' : undefined}
            >
              {studentBadges
                .filter((b) => (scope === 'STAGE' ? b.scope === 'STAGE' : scope === 'CLASS' ? b.scope !== 'GLOBAL' : true))
                .map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name} · {SCOPE_LABELS[b.scope]}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              label="Only Level ≥ (optional)"
              type="number"
              value={p.minLevel ?? ''}
              onChange={(e) => set({ minLevel: num(e.target.value) })}
              sx={{ width: '11rem' }}
            />
          </>
        )}
        {(goal.type === 'STUDENTS_MASTERED_PERCENT' || goal.type === 'STUDENTS_EARNED_BADGE') && (
          <TextField
            label="Min. students"
            type="number"
            value={p.minStudents ?? ''}
            onChange={(e) => set({ minStudents: num(e.target.value) })}
            placeholder="1"
            sx={{ width: '8rem' }}
          />
        )}
        {goal.type === 'MEASUREMENT_AT_LEAST' && (
          <>
            <Autocomplete
              options={skills.filter((s) => s.measureUnit)}
              value={skills.find((s) => s.id === p.skillId) ?? null}
              onChange={(_e, v) => set({ skillId: v?.id })}
              getOptionLabel={(o) => o.label}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderInput={(params) => (
                <TextField {...params} label="Measured item" helperText="Mark an item as measured in the curriculum editor" />
              )}
              sx={{ flex: '1 1 300px' }}
            />
            <TextField
              label={`At least${(() => {
                const u = skills.find((s) => s.id === p.skillId)?.measureUnit;
                return u ? ` (${UNIT_LABEL[u as keyof typeof UNIT_LABEL]})` : '';
              })()}`}
              type="number"
              value={p.value ?? ''}
              onChange={(e) => set({ value: num(e.target.value) })}
              sx={{ width: '9rem' }}
            />
          </>
        )}
        {goal.type === 'PUNCTUALITY' && (
          <>
            <TextField
              label="On time %"
              type="number"
              value={p.onTimePercent ?? ''}
              onChange={(e) => set({ onTimePercent: num(e.target.value) })}
              sx={{ width: '8rem' }}
            />
            <TextField
              label="Max absences"
              type="number"
              value={p.maxAbsences ?? ''}
              onChange={(e) => set({ maxAbsences: num(e.target.value) })}
              sx={{ width: '9rem' }}
            />
            <Typography variant="caption" color="text.secondary">
              From their check-ins (Settings → late grace minutes). No check-in = absent; sessions marked Excused don't
              count.
            </Typography>
          </>
        )}
        {goal.type === 'STUDENTS_ASSESSED_PERCENT' && (
          <>
            <TextField
              label="Of their students %"
              type="number"
              value={p.percent ?? ''}
              onChange={(e) => set({ percent: num(e.target.value) })}
              sx={{ width: '10rem' }}
            />
            <TextField
              label="Min. students"
              type="number"
              value={p.minStudents ?? ''}
              onChange={(e) => set({ minStudents: num(e.target.value) })}
              placeholder="1"
              sx={{ width: '8rem' }}
            />
            <Typography variant="caption" color="text.secondary">
              A student counts as assessed with at least one skill update that month.
            </Typography>
          </>
        )}
        {goal.type === 'SESSIONS_REPORTED_SAME_DAY' && (
          <>
            <TextField
              label="Percent"
              type="number"
              value={p.percent ?? ''}
              onChange={(e) => set({ percent: num(e.target.value) })}
              sx={{ width: '7rem' }}
            />
            <Typography variant="caption" color="text.secondary">
              Of the classes they're main instructor of, attendance first recorded on the class day.
            </Typography>
          </>
        )}
      </Box>
    </Paper>
  );
};

// ─── Badge dialog ─────────────────────────────────────────────────────────────

const BadgeDialog: React.FC<{
  badge: BadgeDefinition | null;
  curricula: Curriculum[];
  studentBadges: BadgeDefinition[];
  defaultAudience: BadgeAudience;
  /** New one: pre-selected curriculum (opened from a curriculum). */
  defaultCurriculumId?: string | null;
  /** New one: start as a copy of this ("Copy of <name>"). */
  copyFrom?: BadgeDefinition | null;
  kind: BadgeKind;
  onClose: () => void;
  onSaved: (b: BadgeDefinition) => void;
  /** Edit only: delete (the panel confirms and deletes). */
  onDelete?: () => void;
}> = ({ badge, curricula, studentBadges, defaultAudience, defaultCurriculumId, copyFrom, kind, onClose, onSaved, onDelete }) => {
  const noun = KIND_LABELS[kind].toLowerCase();
  const [form, setForm] = useState<BadgeDefinitionInput>(() => {
    const src = badge ?? copyFrom;
    return src
      ? {
          audience: src.audience,
          name: badge ? src.name : `Copy of ${src.name}`,
          description: src.description ?? '',
          kind: src.kind,
          scope: src.scope,
          curriculumId: src.curriculumId ?? null,
          icon: src.icon,
          goals: src.goals.map((g) => ({ type: g.type, params: { ...g.params } })),
          shape: src.shape,
          ribbonText: src.ribbonText ?? '',
          imageData: src.imageData ?? null,
          certificateText: src.certificateText ?? '',
          signerName: src.signerName ?? '',
          signerTitle: src.signerTitle ?? '',
          signer2Name: src.signer2Name ?? '',
          signer2Title: src.signer2Title ?? '',
          difficulty: src.difficulty,
          colorSet: src.colorSet ?? null,
          colorLevel: src.colorLevel ?? null,
          shine: !!src.shine,
          showSeal: !!src.showSeal,
          sealColor: src.sealColor ?? null,
          sealRibbon: src.sealRibbon ?? [],
          sealImage: src.sealImage ?? null,
          cornerStyle: src.cornerStyle ?? null,
          cornerSize: src.cornerSize ?? null,
          cornerBandColor: src.cornerBandColor ?? null,
          showMedal: src.showMedal !== false,
          medalPosition: src.medalPosition ?? null,
          showDate: src.showDate !== false,
          datePosition: src.datePosition ?? null,
          showSignature: src.showSignature !== false,
          signaturePosition: src.signaturePosition ?? null,
          signatureSplit: !!src.signatureSplit,
          signature2Position: src.signature2Position ?? null,
          medalLogo: src.medalLogo ?? null,
          isActive: src.isActive,
        }
      : defaultAudience === 'STUDENT'
        ? { ...EMPTY, kind, shape: kind === 'CERTIFICATE' ? 'SQUARE' : undefined, curriculumId: defaultCurriculumId ?? null }
        : {
            ...EMPTY,
            kind,
            shape: kind === 'CERTIFICATE' ? 'SQUARE' : undefined,
            audience: defaultAudience,
            scope: AUDIENCES[defaultAudience].scopes[0],
            goals: [{ type: AUDIENCES[defaultAudience].goals[0], params: { ...DEFAULT_PARAMS[AUDIENCES[defaultAudience].goals[0]] } }],
          };
  });
  const [template, setTemplate] = useState('');
  const [goalMenu, setGoalMenu] = useState<HTMLElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skills = useMemo(
    () => skillOptions(form.curriculumId ? curricula.filter((c) => c.id === form.curriculumId) : curricula),
    [curricula, form.curriculumId],
  );

  const set = (patch: Partial<BadgeDefinitionInput>) => setForm((f) => ({ ...f, ...patch }));
  const isCertificate = form.kind === 'CERTIFICATE';
  // Medal / date / signature places; shown items never share a slot.
  const hasSecondSigner = !!(form.signer2Name?.trim() || form.signer2Title?.trim());
  const canSplit = canSplitSignatures(form, hasSecondSigner);
  const slots = resolveCertificateLayout(form, hasSecondSigner);
  const takenBy = (item: CertificateItem) => {
    const out: Partial<Record<CertificateSlot, CertificateItem>> = {};
    (Object.keys(slots) as CertificateItem[]).forEach((k) => k !== item && slots[k] && (out[slots[k]!] = k));
    return out;
  };
  const toggleItem = (item: ToggleableItem, on: boolean) => {
    if (!on) return set({ [SHOW_FIELD[item]]: false });
    // Coming back: keep its place if free, else its default, else the first free square.
    const taken = new Set(Object.keys(takenBy(item)));
    const wanted = form[POSITION_FIELD[item]] ?? DEFAULT_SLOTS[item];
    // A medal finding the bottom row full goes up top (centre first).
    const fallback: CertificateSlot[] = item === 'medal' ? ['TOP_CENTER', ...ALLOWED_SLOTS.medal] : ALLOWED_SLOTS[item];
    const slot = [wanted, DEFAULT_SLOTS[item], ...fallback].find((x) => ALLOWED_SLOTS[item].includes(x) && !taken.has(x))!;
    // A certificate shows either the medal or the seal, never both.
    set({ [SHOW_FIELD[item]]: true, [POSITION_FIELD[item]]: slot, ...(item === 'medal' && { showSeal: false }) });
  };
  // Seal ribbon: keep the colours already picked, fill new stripes from a red / white / navy start.
  const setRibbonCount = (n: number) => {
    const start = ['#c62828', '#ffffff', '#1a237e'];
    const cur = form.sealRibbon ?? [];
    set({ sealRibbon: Array.from({ length: n }, (_x, i) => cur[i] ?? start[i]) });
  };
  // Certificates print either the medal or the seal (or neither), never both.
  const emblem: 'MEDAL' | 'SEAL' | 'NONE' = form.showSeal ? 'SEAL' : form.showMedal !== false ? 'MEDAL' : 'NONE';
  const pickEmblem = (v: 'MEDAL' | 'SEAL' | 'NONE') => {
    if (v === 'MEDAL') return toggleItem('medal', true);
    set({ showSeal: v === 'SEAL', showMedal: false });
  };
  const itemSwitch = (item: ToggleableItem) => (
    <Tooltip title={form[SHOW_FIELD[item]] !== false ? 'Printed on the certificate' : 'Not printed'}>
      <Switch
        checked={form[SHOW_FIELD[item]] !== false}
        onChange={(e) => toggleItem(item, e.target.checked)}
        slotProps={{ input: { 'aria-label': `Show ${item} on the certificate` } }}
      />
    </Tooltip>
  );
  const slotPicker = (item: CertificateItem) =>
    slots[item] && (
      <CertificateSlotPicker
        item={item}
        value={slots[item]!}
        taken={takenBy(item)}
        onChange={(slot) => set({ [POSITION_FIELD[item]]: slot })}
      />
    );
  // Saved as resolved, so the API never sees two items in one slot. Badges keep defaults.
  const layoutPayload = (): Partial<BadgeDefinitionInput> => {
    if (!isCertificate)
      return {
        showMedal: true,
        medalPosition: null,
        showDate: true,
        datePosition: null,
        showSignature: true,
        signaturePosition: null,
        signatureSplit: false,
        signature2Position: null,
      };
    const out: Partial<BadgeDefinitionInput> = { signatureSplit: !!form.signatureSplit };
    (['medal', 'date', 'signature'] as ToggleableItem[]).forEach((k) => {
      out[SHOW_FIELD[k]] = form[SHOW_FIELD[k]] !== false;
    });
    (['medal', 'date', 'signature', 'signature2'] as CertificateItem[]).forEach((k) => {
      out[POSITION_FIELD[k]] = slots[k] ?? form[POSITION_FIELD[k]] ?? null;
    });
    return out;
  };
  // Certificates: the curriculum's colour group wins; without one, the certificate picks its own.
  const curriculumSet =
    form.scope === 'MONTH' ? null : (curricula.find((c) => c.id === form.curriculumId)?.certificateColorSet ?? null);
  const activeSet = isCertificate ? (curriculumSet ?? form.colorSet ?? null) : null;
  const level = certificateLevel(activeSet, form.colorLevel);
  const color = level?.color ?? difficultyColor(form.difficulty);
  const [academy, setAcademy] = useState<PreviewAcademy>(null);
  useEffect(() => {
    if (!isCertificate) return;
    getAcademyProfile()
      .then(setAcademy)
      .catch(() => setAcademy(null));
  }, [isCertificate]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        description: form.description?.trim() || undefined,
        curriculumId: form.scope === 'MONTH' ? null : form.curriculumId,
        shape: form.shape ?? (form.kind === 'CERTIFICATE' ? 'SQUARE' : 'CIRCLE'),
        colorSet: isCertificate ? (form.colorSet ?? null) : null,
        colorLevel: isCertificate ? (form.colorLevel ?? null) : null,
        shine: isCertificate ? !!form.shine : false,
        showSeal: isCertificate ? !!form.showSeal : false,
        sealColor: isCertificate && form.showSeal ? (form.sealColor ?? null) : null,
        sealRibbon: isCertificate && form.showSeal ? (form.sealRibbon ?? []) : [],
        sealImage: isCertificate && form.showSeal ? (form.sealImage ?? null) : null,
        cornerStyle: isCertificate ? (form.cornerStyle ?? null) : null,
        cornerSize: isCertificate && form.cornerStyle ? (form.cornerSize ?? null) : null,
        cornerBandColor:
          isCertificate && (form.cornerStyle === 'SASH' || form.cornerStyle === 'SWOOSH') ? (form.cornerBandColor ?? null) : null,
        ...layoutPayload(),
        medalLogo: isCertificate ? (form.medalLogo ?? null) : null,
      };
      // Active is only editable on an existing one (new ones start active).
      const { isActive, ...createPayload } = payload;
      onSaved(badge ? await updateBadge(badge.id, { ...createPayload, isActive }) : await createBadge(createPayload));
    } catch (e) {
      setError(errMessage(e, `Failed to save ${noun}.`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open onClose={onClose} maxWidth={isCertificate ? 'lg' : 'md'} fullWidth>
      <DialogHeaderWithClose onClose={onClose}>{badge ? `Edit ${noun}` : copyFrom ? `Duplicate ${noun}` : `New ${noun}`}</DialogHeaderWithClose>
      <ScrollableDialogContent sx={{ p: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: isCertificate ? 'minmax(0, 1fr) 420px' : 'minmax(0, 1fr) 300px' },
            minHeight: '100%',
          }}
        >
          {/* ── Form ── */}
          <Box sx={{ p: { xs: 2, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            {!badge && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {ENABLED_AUDIENCES.length > 1 && (
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  value={form.audience}
                  onChange={(_, v: BadgeAudience | null) => {
                    if (!v) return;
                    const rules = AUDIENCES[v];
                    const scope = rules.scopes.includes(form.scope) ? form.scope : rules.scopes[0];
                    const goalType = rules.goals.find((t) => goalFitsScope(t, scope)) ?? rules.goals[0];
                    setTemplate('');
                    set({
                      audience: v,
                      scope,
                      curriculumId: v === 'PARENT' ? null : form.curriculumId,
                      goals: [{ type: goalType, params: { ...DEFAULT_PARAMS[goalType] } }],
                    });
                  }}
                >
                  <ToggleButton value="STUDENT">For students</ToggleButton>
                  <ToggleButton value="PARENT">For parents</ToggleButton>
                  <ToggleButton value="INSTRUCTOR">For instructors</ToggleButton>
                </ToggleButtonGroup>
                )}
                <TextField
                  select
                  label="Start from a template (optional)"
                  value={template}
                  onChange={(e) => {
                    setTemplate(e.target.value);
                    const t = TEMPLATES.find((x) => x.key === e.target.value);
                    if (t) setForm({ ...t.badge, goals: t.badge.goals.map((g) => ({ ...g, params: { ...g.params } })) });
                  }}
                >
                  {TEMPLATES.filter((t) => t.badge.audience === form.audience && t.badge.kind === kind).map((t) => (
                    <MenuItem key={t.key} value={t.key}>
                      {t.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            )}

            <FormSection step={1} title="Basics">
              <TextField label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} required autoFocus={!badge} />
              <TextField
                label="Description"
                helperText="Shown to families and staff"
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </FormSection>

            <FormSection step={2} title={isCertificate ? 'Seal or medal' : 'Look'}>
              {isCertificate && (
                <Box>
                  <ToggleButtonGroup
                    exclusive
                    fullWidth
                    value={emblem}
                    onChange={(_e, v: 'MEDAL' | 'SEAL' | 'NONE' | null) => v && pickEmblem(v)}
                  >
                    <ToggleButton value="SEAL">Seal</ToggleButton>
                    <ToggleButton value="MEDAL">Medal</ToggleButton>
                    <ToggleButton value="NONE">None</ToggleButton>
                  </ToggleButtonGroup>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                    {emblem === 'MEDAL'
                      ? 'The badge medal, placed in one of the slots below.'
                      : emblem === 'SEAL'
                        ? 'A ribboned rosette on the bottom-right corner — drawn in a colour you pick, or a picture from your uploads.'
                        : 'Neither a medal nor a seal is printed.'}
                  </Typography>
                </Box>
              )}
              {emblem === 'SEAL' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ opacity: form.sealImage ? 0.5 : 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                      Seal finish{form.sealImage ? ' (not used while a picture is picked)' : ''}
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                      {SEAL_METALS.map((m) => {
                        const selected = sealMetal(form.sealColor).key === m.key;
                        return (
                          <ButtonBase
                            key={m.key}
                            onClick={() => set({ sealColor: m.base })}
                            aria-pressed={selected}
                            sx={{
                              flexDirection: 'column',
                              justifyContent: 'center',
                              gap: 0.5,
                              width: 88,
                              height: 88,
                              borderRadius: '0.6rem',
                              border: 2,
                              borderColor: selected ? 'primary.main' : 'divider',
                              bgcolor: selected ? 'action.selected' : 'transparent',
                            }}
                          >
                            <CertificateSeal color={m.base} ribbon={form.sealRibbon} width="38px" />
                            <Typography variant="caption" fontWeight={selected ? 700 : 500}>{m.label}</Typography>
                          </ButtonBase>
                        );
                      })}
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, mb: 0.75 }}>
                      Ribbon
                    </Typography>
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      value={(form.sealRibbon ?? []).length}
                      onChange={(_e, n: number | null) => n !== null && setRibbonCount(n)}
                    >
                      <ToggleButton value={0}>Metal</ToggleButton>
                      <ToggleButton value={1}>1 colour</ToggleButton>
                      <ToggleButton value={2}>2 colours</ToggleButton>
                      <ToggleButton value={3}>3 colours</ToggleButton>
                    </ToggleButtonGroup>
                    {(form.sealRibbon ?? []).length > 0 && (
                      <Box sx={{ display: 'flex', gap: 1, mt: 1, alignItems: 'center' }}>
                        {(form.sealRibbon ?? []).map((c, i) => (
                          <Tooltip key={i} title={`Stripe ${i + 1}`}>
                            <Box
                              component="input"
                              type="color"
                              value={c}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                set({ sealRibbon: (form.sealRibbon ?? []).map((x, j) => (j === i ? e.target.value : x)) })
                              }
                              aria-label={`Ribbon stripe ${i + 1}`}
                              sx={{ width: 40, height: 32, p: 0, border: 'none', bgcolor: 'transparent', cursor: 'pointer' }}
                            />
                          </Tooltip>
                        ))}
                        <Typography variant="caption" color="text.secondary">Left → right on each tail (e.g. flag colours).</Typography>
                      </Box>
                    )}
                  </Box>
                  <BadgeUploads
                    value={form.sealImage ?? null}
                    color={sealMetal(form.sealColor).base}
                    shape="CIRCLE"
                    onChange={(sealImage) => set({ sealImage })}
                    onError={setError}
                    clearLabel="Use the drawn seal"
                    hint="Pick a picture to use it as the seal (e.g. a federation crest), or keep the drawn rosette."
                  />
                </Box>
              )}
              {emblem === 'MEDAL' && isCertificate && slotPicker('medal')}
              {(!isCertificate || emblem === 'MEDAL') && (
                <>
          <Box>
            <Typography variant="caption" color="text.secondary">
              Icon
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
              {Object.entries(BADGE_ICONS).map(([key, Icon]) => (
                <IconButton
                  key={key}
                  // Picking an icon means using it: drops a picked image / logo (still in the lists).
                  onClick={() => set({ icon: key, imageData: null, medalLogo: null })}
                  sx={{
                    border: 2,
                    borderColor: form.icon === key && !form.imageData && !form.medalLogo ? color : 'transparent',
                  }}
                >
                  <Icon size={18} />
                </IconButton>
              ))}
            </Box>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary">
              Shape
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 0.5 }}>
              {(Object.keys(SHAPE_LABELS) as BadgeShape[]).map((sh) => (
                <Tooltip key={sh} title={SHAPE_LABELS[sh]}>
                  <Box
                    onClick={() => set({ shape: sh })}
                    sx={{
                      p: 0.5,
                      borderRadius: '0.5rem',
                      border: 2,
                      borderColor: (form.shape ?? (form.kind === 'CERTIFICATE' ? 'SQUARE' : 'CIRCLE')) === sh ? color : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <BadgeMedal icon={form.icon} color={color} shape={sh} imageData={form.imageData} size={36} />
                  </Box>
                </Tooltip>
              ))}
            </Box>
          </Box>

          {isCertificate && (
            <AcademyLogoPicker
              academy={academy}
              value={form.medalLogo ?? null}
              color={color}
              shape={form.shape ?? 'SQUARE'}
              onChange={(medalLogo) => set({ medalLogo })}
            />
          )}

          <BadgeUploads
            value={form.medalLogo ? null : form.imageData}
            color={color}
            shape={form.shape ?? (form.kind === 'CERTIFICATE' ? 'SQUARE' : 'CIRCLE')}
            onChange={(imageData) => set({ imageData, medalLogo: null })}
            onError={setError}
          />

          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <TextField
              label="Ribbon text (optional)"
              value={form.ribbonText ?? ''}
              onChange={(e) => set({ ribbonText: e.target.value })}
              placeholder="Stage {stage} · Level {level}"
              helperText="Placeholders: {stage} {level} {class} {month}"
              slotProps={{ htmlInput: { maxLength: 60 } }}
              sx={{ flex: '1 1 260px' }}
            />
          </Box>
                </>
              )}

              {!isCertificate && (
                <>
            <TextField
              select
              label="Difficulty to get"
              value={form.difficulty ?? 0}
              onChange={(e) => set({ difficulty: Number(e.target.value) })}
              helperText="1 = easiest, 5 = hardest. Sets the color (light → dark) and the order; 0 goes last."
              sx={{ flex: '1 1 160px' }}
            >
              {Array.from({ length: MAX_BADGE_DIFFICULTY + 1 }, (_x, n) => (
                <MenuItem key={n} value={n}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 16, height: 16, borderRadius: '50%', bgcolor: DIFFICULTY_COLORS[n] }} />
                    {n === 0 ? '0 — not set' : n === 1 ? '1 — easiest' : n === MAX_BADGE_DIFFICULTY ? `${n} — hardest` : n}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
                </>
              )}
            </FormSection>

            <FormSection step={3} title="How it's earned">
              <Box>
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  value={form.scope}
                  onChange={(_, v: BadgeScope | null) => v && set({ scope: v })}
                >
                  {AUDIENCES[form.audience].scopes.map((sc) => (
                    <ToggleButton key={sc} value={sc}>
                      {SCOPE_LABELS[sc]}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                  {SCOPE_HELP[form.scope]}
                </Typography>
              </Box>
              {form.scope !== 'MONTH' && (
                <TextField
                  select
                  label="Curriculum"
                  value={form.curriculumId ?? ''}
                  onChange={(e) => set({ curriculumId: e.target.value || null })}
                  helperText="Only classes using this curriculum count. Empty = every curriculum."
                  SelectProps={{ displayEmpty: true }}
                  InputLabelProps={{ shrink: true }}
                >
                  <MenuItem value="">
                    <em>Any curriculum</em>
                  </MenuItem>
                  {curricula.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>
                      Goals
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      All of them must be met.
                    </Typography>
                  </Box>
                  <Button variant="outlined" startIcon={<Plus size={14} />} onClick={(e) => setGoalMenu(e.currentTarget)}>
                    Add goal
                  </Button>
                </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {form.goals.map((g, i) => (
                <GoalRow
                  key={i}
                  goal={g}
                  scope={form.scope}
                  skills={skills}
                  studentBadges={studentBadges}
                  onChange={(next) => set({ goals: form.goals.map((x, j) => (j === i ? next : x)) })}
                  onRemove={() => set({ goals: form.goals.filter((_x, j) => j !== i) })}
                />
              ))}
              {form.goals.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  Add at least one goal.
                </Typography>
              )}
            </Box>
            <Menu anchorEl={goalMenu} open={!!goalMenu} onClose={() => setGoalMenu(null)}>
              {AUDIENCES[form.audience].goals
                .filter((t) => goalFitsScope(t, form.scope))
                .map((t) => (
                  <MenuItem
                    key={t}
                    onClick={() => {
                      set({ goals: [...form.goals, { type: t, params: { ...DEFAULT_PARAMS[t] } }] });
                      setGoalMenu(null);
                    }}
                  >
                    {GOAL_LABELS[t]}
                  </MenuItem>
                ))}
            </Menu>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', gap: 0.75, alignItems: 'flex-start' }}>
                <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                {form.scope === 'MONTH'
                  ? 'Evaluated on the 1st for the month that just ended (months closing after it is created). Monthly members only.'
                  : form.audience === 'INSTRUCTOR'
                    ? "Re-checked live whenever one of their students' progress changes. Counts monthly-member students of classes they're main instructor of."
                    : 'Earned from now on, on new activity (skill updates, enrollment, event attendance) — monthly members only.'}
              </Typography>
            </FormSection>

            {isCertificate && (
              <FormSection step={4} title="Colour">
              <Box>
                {curriculumSet ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                    Colour group <b>{CERTIFICATE_COLOR_SETS[curriculumSet]?.name}</b> comes from the curriculum.
                  </Typography>
                ) : (
                  <TextField
                    select
                    fullWidth
                    label="Colour group"
                    value={form.colorSet ?? ''}
                    onChange={(e) => set({ colorSet: e.target.value || null, colorLevel: null })}
                    helperText={
                      form.curriculumId
                        ? "The curriculum has no colour group — pick one here, or set it on the curriculum."
                        : 'Certificates without a curriculum pick their own group.'
                    }
                    SelectProps={{
                      displayEmpty: true,
                      renderValue: (v) => (v ? <ColorSetLabel setKey={v as string} /> : 'None (difficulty colours)'),
                    }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ mb: 1.5 }}
                  >
                    <MenuItem value="">None (difficulty colours)</MenuItem>
                    {CERTIFICATE_COLOR_SET_KEYS.map((k) => (
                      <MenuItem key={k} value={k}>
                        <ColorSetLabel setKey={k} />
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                {activeSet && form.colorLevel && !level && (
                  <Alert severity="warning" sx={{ mb: 1 }}>
                    Level {form.colorLevel} doesn't exist in this group — pick a new level.
                  </Alert>
                )}
                {activeSet && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {CERTIFICATE_COLOR_SETS[activeSet].levels.map((l, i) => {
                      const on = form.colorLevel === i + 1;
                      return (
                        <Box
                          key={l.label}
                          component="button"
                          type="button"
                          onClick={() => set({ colorLevel: i + 1 })}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.75,
                            px: 1.25,
                            py: 0.6,
                            borderRadius: '2rem',
                            cursor: 'pointer',
                            font: 'inherit',
                            fontSize: '0.8rem',
                            fontWeight: on ? 700 : 500,
                            bgcolor: on ? l.color : 'transparent',
                            color: on ? textOn(l.color) : 'text.primary',
                            border: '2px solid',
                            borderColor: on ? (isPale(l.color) ? 'text.secondary' : l.color) : 'divider',
                          }}
                        >
                          <Box
                            sx={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              bgcolor: l.color,
                              border: '1px solid rgba(0,0,0,0.25)',
                            }}
                          />
                          {i + 1}. {l.label}
                        </Box>
                      );
                    })}
                  </Box>
                )}
                {activeSet && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    Lowest → highest. The level sets the colour and the order; its name is printed on the certificate.
                  </Typography>
                )}
                <FormControlLabel
                  sx={{ mt: 1 }}
                  control={<Switch checked={!!form.shine} onChange={(e) => set({ shine: e.target.checked })} />}
                  label="Shine"
                />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  Metallic gradient on the frame, the level ribbon and the medal instead of a flat colour.
                </Typography>
                <Typography variant="body2" fontWeight={600} sx={{ mt: 2, mb: 1 }}>
                  Corner decoration
                </Typography>
                <ToggleButtonGroup
                  exclusive
                  value={form.cornerStyle ?? 'NONE'}
                  onChange={(_e, v: CertificateCornerStyle | 'NONE' | null) =>
                    v && set({ cornerStyle: v === 'NONE' ? null : v })
                  }
                  sx={{ flexWrap: 'wrap' }}
                >
                  <ToggleButton value="NONE" sx={{ flexDirection: 'column', gap: 0.5, px: 2, minWidth: '5rem' }}>
                    <Box sx={{ width: 36, height: 36, display: 'grid', placeItems: 'center', color: 'text.disabled' }}>
                      <Ban size={20} />
                    </Box>
                    <Typography variant="caption">None</Typography>
                  </ToggleButton>
                  {CORNER_STYLES.map((c) => (
                    <ToggleButton key={c.value} value={c.value} sx={{ flexDirection: 'column', gap: 0.5, px: 2, minWidth: '5rem' }}>
                      <CornerSwatch style={c.value} color={isPale(color) ? '#8a8a8a' : color} band={form.cornerBandColor} shine={!!form.shine} />
                      <Typography variant="caption">{c.label}</Typography>
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {form.cornerStyle && (
                  <Box sx={{ mt: 1.5 }}>
                    <ToggleButtonGroup
                      exclusive
                      value={form.cornerSize ?? 'MEDIUM'}
                      onChange={(_e, v: CertificateCornerSize | null) => v && set({ cornerSize: v })}
                    >
                      {CORNER_SIZES.map((s) => (
                        <ToggleButton key={s.value} value={s.value} sx={{ px: 2 }}>
                          {s.label}
                        </ToggleButton>
                      ))}
                    </ToggleButtonGroup>
                  </Box>
                )}
                {(form.cornerStyle === 'SASH' || form.cornerStyle === 'SWOOSH') && (
                  <Box sx={{ mt: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                      Band colour — the stripe follows the certificate colour
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                      {BAND_COLORS.map((c) => {
                        const selected = (form.cornerBandColor ?? null) === c.value;
                        return (
                          <Tooltip key={c.label} title={c.label}>
                            <ButtonBase
                              onClick={() => set({ cornerBandColor: c.value })}
                              aria-label={c.label}
                              aria-pressed={selected}
                              sx={{
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                bgcolor: c.value ?? '#1f1f1f',
                                border: 2,
                                borderColor: selected ? 'text.primary' : 'divider',
                                boxShadow: selected ? '0 0 0 2px var(--mui-palette-background-paper, #fff) inset' : 'none',
                              }}
                            />
                          </Tooltip>
                        );
                      })}
                      <Tooltip title="Custom colour">
                        <Box
                          component="input"
                          type="color"
                          value={form.cornerBandColor ?? '#1f1f1f'}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => set({ cornerBandColor: e.target.value })}
                          sx={{ width: 34, height: 30, p: 0, border: 'none', bgcolor: 'transparent', cursor: 'pointer' }}
                        />
                      </Tooltip>
                    </Box>
                  </Box>
                )}
              </Box>
              </FormSection>
            )}

            {isCertificate && (
              <FormSection step={5} title="Printed text">
              <TextField
                label="Certificate text"
                multiline
                minRows={2}
                value={form.certificateText ?? ''}
                onChange={(e) => set({ certificateText: e.target.value })}
                placeholder={DEFAULT_CERTIFICATE_TEXT}
                helperText="Placeholders: {student} {badge} {stage} {level} {class} {month} {date}. The stage / class / level line is added below automatically."
                slotProps={{ htmlInput: { maxLength: 600 } }}
              />
              </FormSection>
            )}

            {isCertificate && (
              <FormSection step={6} title="Date" action={itemSwitch('date')}>
                {slotPicker('date')}
              </FormSection>
            )}

            {isCertificate && (
              <FormSection step={7} title="Signature" action={itemSwitch('signature')}>
                {form.showSignature !== false && (
                  <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <TextField
                  label="Signed by"
                  value={form.signerName ?? ''}
                  onChange={(e) => set({ signerName: e.target.value })}
                  sx={{ flex: '1 1 200px' }}
                />
                <TextField
                  label="Signer title"
                  value={form.signerTitle ?? ''}
                  onChange={(e) => set({ signerTitle: e.target.value })}
                  placeholder="Head Coach"
                  sx={{ flex: '1 1 200px' }}
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <TextField
                  label="Second signer (optional)"
                  value={form.signer2Name ?? ''}
                  onChange={(e) => set({ signer2Name: e.target.value })}
                  sx={{ flex: '1 1 200px' }}
                />
                <TextField
                  label="Second signer title"
                  value={form.signer2Title ?? ''}
                  onChange={(e) => set({ signer2Title: e.target.value })}
                  placeholder="Academy Director"
                  sx={{ flex: '1 1 200px' }}
                />
              </Box>
                    {hasSecondSigner && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                          Two signatures
                        </Typography>
                        <ToggleButtonGroup
                          exclusive
                          value={slots.signature2 ? 'SPLIT' : 'STACK'}
                          onChange={(_e, v: 'SPLIT' | 'STACK' | null) => v && set({ signatureSplit: v === 'SPLIT' })}
                        >
                          <ToggleButton value="STACK" sx={{ px: 2 }}>
                            Stacked
                          </ToggleButton>
                          <ToggleButton value="SPLIT" disabled={!canSplit} sx={{ px: 2 }}>
                            Separate places
                          </ToggleButton>
                        </ToggleButtonGroup>
                        {!canSplit && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                            {form.signatureSplit
                              ? 'Stacked while the medal is in the bottom row; they move apart again once it goes to the top.'
                              : 'Separate places need room in the bottom row: put the medal at the top or hide it.'}
                          </Typography>
                        )}
                      </Box>
                    )}
                    {slots.signature2 ? (
                      <>
                        <Typography variant="body2" fontWeight={600} sx={{ mb: -1 }}>
                          First signature
                        </Typography>
                        {slotPicker('signature')}
                        <Typography variant="body2" fontWeight={600} sx={{ mb: -1 }}>
                          Second signature
                        </Typography>
                        {slotPicker('signature2')}
                      </>
                    ) : (
                      slotPicker('signature')
                    )}
                  </>
                )}
              </FormSection>
            )}


            {error && <Alert severity="error">{error}</Alert>}
          </Box>

          {/* ── Live preview ── */}
          <Box
            sx={{
              bgcolor: 'action.hover',
              borderLeft: { md: '1px solid' },
              borderTop: { xs: '1px solid', md: 'none' },
              borderColor: 'divider',
              p: { xs: 2, sm: 3 },
            }}
          >
            {/* Sticky at 50% of the scroll area + shifted up by half its height: stays centred while the form scrolls. */}
            <Box
              sx={{
                position: { md: 'sticky' },
                top: { md: '50%' },
                transform: { md: 'translateY(-50%)' },
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 1.5,
              }}
            >
              <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                Preview
              </Typography>
              {isCertificate ? (
                <>
                  <Box sx={{ width: '100%' }}>
                    <CertificatePreview {...samplePreview(form, color, level?.label, academy)} />
                  </Box>
                  <Typography variant="caption" color="text.secondary">
                    How it prints (A4 landscape), with sample data.
                  </Typography>
                </>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 1, py: 2 }}>
                  <BadgeMedal
                    icon={form.icon}
                    color={color}
                    kind={form.kind}
                    shape={form.shape}
                    imageData={form.imageData}
                    ribbon={form.ribbonText ? fillTemplate(form.ribbonText, SAMPLE_VALUES) : undefined}
                    size={112}
                  />
                  <Typography variant="subtitle1" fontWeight={800} sx={{ mt: 1, wordBreak: 'break-word' }}>
                    {form.name || 'Badge name'}
                  </Typography>
                  {form.description && (
                    <Typography variant="body2" color="text.secondary">
                      {form.description}
                    </Typography>
                  )}
                  <Chip variant="outlined" label={SCOPE_LABELS[form.scope]} sx={{ mt: 0.5 }} />
                </Box>
              )}
            </Box>
          </Box>
        </Box>
      </ScrollableDialogContent>
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        {badge && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 'auto' }}>
            <Tooltip title={badge.awardCount ? 'Already awarded — deactivate it instead' : ''}>
              <span>
                <Button
                  color="error"
                  startIcon={<Trash2 size={16} />}
                  disabled={!!badge.awardCount || saving}
                  onClick={onDelete}
                >
                  Delete
                </Button>
              </span>
            </Tooltip>
            <Tooltip title={`Inactive ${noun}s aren't awarded and are hidden from families`}>
              <FormControlLabel
                sx={{ ml: 0.5 }}
                control={<Switch checked={form.isActive !== false} onChange={(e) => set({ isActive: e.target.checked })} />}
                label="Active"
              />
            </Tooltip>
          </Box>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={saving || !form.name.trim() || form.goals.length === 0}>
          Save
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

// ─── Manual award dialog ──────────────────────────────────────────────────────

const ManualAwardDialog: React.FC<{
  badges: BadgeDefinition[];
  kind: BadgeKind;
  curricula: Curriculum[];
  onClose: () => void;
  onAwarded: () => void;
}> = ({ badges, kind, curricula, onClose, onAwarded }) => {
  const [badgeId, setBadgeId] = useState('');
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [enrollments, setEnrollments] = useState<StudentClass[]>([]);
  const [studentClassId, setStudentClassId] = useState('');
  const [stageId, setStageId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const badge = badges.find((b) => b.id === badgeId);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(() => {
      filterStudents(query.trim(), 1, 20)
        .then((r) => setStudents(r.data))
        .catch(() => setStudents([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!student) return;
    getEnrollments({ studentId: student.id })
      .then((rows) => setEnrollments(rows.filter((r) => r.isActive)))
      .catch(() => setEnrollments([]));
  }, [student]);

  const enrollment = enrollments.find((e) => e.id === studentClassId);
  const classCurriculum = curricula.find((c) =>
    c.classes?.some((cl) => cl.id === enrollment?.class?.id),
  );

  const submit = async () => {
    const studentId = student?.id;
    if (!badge || !studentId) return;
    setSaving(true);
    setError(null);
    try {
      await awardBadge(badge.id, {
        studentId,
        ...(badge.scope !== 'GLOBAL' && { studentClassId }),
        ...(badge.scope === 'STAGE' && { stageId }),
      });
      onAwarded();
    } catch (e) {
      setError(errMessage(e, 'Failed to award.'));
    } finally {
      setSaving(false);
    }
  };

  const ready =
    !!badge &&
    !!student &&
    (badge.scope === 'GLOBAL' || !!studentClassId) &&
    (badge.scope !== 'STAGE' || !!stageId);

  return (
    <AppDialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogHeaderWithClose onClose={onClose}>Award a {KIND_LABELS[kind].toLowerCase()}</DialogHeaderWithClose>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField select label={KIND_LABELS[kind]} value={badgeId} onChange={(e) => setBadgeId(e.target.value)}>
            {badges
              .filter((b) => b.isActive && b.audience === 'STUDENT' && b.kind === kind)
              .map((b) => (
                <MenuItem key={b.id} value={b.id}>
                  {b.name} · {SCOPE_LABELS[b.scope]}
                </MenuItem>
              ))}
          </TextField>
          <Autocomplete
            options={students}
            value={student}
            onChange={(_e, v) => {
              setStudent(v);
              setStudentClassId('');
              setStageId('');
              setEnrollments([]);
            }}
            onInputChange={(_e, v) => setQuery(v)}
            filterOptions={(x) => x}
            getOptionLabel={(s) => `${s.name} ${s.surname}`}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label="Student" placeholder="Type 2+ letters" />}
          />
          {badge && badge.scope !== 'GLOBAL' && student && (
            <TextField
              select
              label="Class"
              value={studentClassId}
              onChange={(e) => {
                setStudentClassId(e.target.value);
                setStageId('');
              }}
            >
              {enrollments.length === 0 && (
                <MenuItem value="" disabled>
                  No active enrollments
                </MenuItem>
              )}
              {enrollments.map((e) => (
                <MenuItem key={e.id} value={e.id}>
                  {e.class?.name ?? 'Class'}
                </MenuItem>
              ))}
            </TextField>
          )}
          {badge?.scope === 'STAGE' && enrollment && (
            <TextField select label="Stage" value={stageId} onChange={(e) => setStageId(e.target.value)}>
              {(classCurriculum?.stages ?? []).map((st) => (
                <MenuItem key={st.id} value={st.id}>
                  {st.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!ready || saving}>
          Award
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

// ─── Panel ────────────────────────────────────────────────────────────────────

const BadgesPanel: React.FC<{
  canManage: boolean;
  kind: BadgeKind;
  /** Opened from a curriculum: edit this one, or start a new one for that curriculum. */
  initial?: { editId?: string; newForCurriculumId?: string } | null;
}> = ({ canManage, kind, initial }) => {
  const noun = KIND_LABELS[kind].toLowerCase();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { formatDate } = useDateFormat();
  const [badges, setBadges] = useState<BadgeDefinition[] | null>(null);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [awards, setAwards] = useState<BadgeAward[]>([]);
  const [editing, setEditing] = useState<BadgeDefinition | 'new' | null>(null);
  const [copyFrom, setCopyFrom] = useState<BadgeDefinition | null>(null);
  const [blankPrint, setBlankPrint] = useState<BadgeDefinition | null>(null);
  const [awardOpen, setAwardOpen] = useState(false);
  const [filterBadge, setFilterBadge] = useState('');
  const [showRevoked, setShowRevoked] = useState(false);
  const [audience, setAudience] = useState<BadgeAudience>('STUDENT');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [classes, setClasses] = useState<Class[]>([]);
  const [filterClassId, setFilterClassId] = useState('');
  const [groupBy, setGroupBy] = useState<'NONE' | 'CLASS' | 'CURRICULUM'>('NONE');
  const [previewAcademy, setPreviewAcademy] = useState<PreviewAcademy>(null);
  useEffect(() => {
    if (kind !== 'CERTIFICATE') return;
    getAcademyProfile()
      .then(setPreviewAcademy)
      .catch(() => setPreviewAcademy(null));
  }, [kind]);
  const [evaluating, setEvaluating] = useState(false);
  const [certAwardId, setCertAwardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBadges = useCallback(() => {
    getBadges()
      .then(setBadges)
      .catch(() => setError('Failed to load badges.'));
  }, []);
  const loadAwards = useCallback(() => {
    getBadgeAwards({ definitionId: filterBadge || undefined, includeRevoked: showRevoked })
      .then(setAwards)
      .catch(() => setError('Failed to load awards.'));
  }, [filterBadge, showRevoked]);

  useEffect(() => {
    loadBadges();
    getCurricula()
      .then(setCurricula)
      .catch(() => setCurricula([]));
    getAllClasses(true)
      .then((rows) => setClasses([...rows].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name))))
      .catch(() => setClasses([]));
  }, [loadBadges]);
  useEffect(loadAwards, [loadAwards]);

  // Coming from a curriculum: open the requested dialog once the list is in.
  const [newCurriculumId, setNewCurriculumId] = useState<string | null>(null);
  const [initialDone, setInitialDone] = useState(false);
  if (!initialDone && initial && badges) {
    setInitialDone(true);
    const target = initial.editId ? badges.find((b) => b.id === initial.editId) : undefined;
    if (target) {
      setAudience(target.audience);
      setEditing(target);
    } else if (initial.newForCurriculumId) {
      setAudience('STUDENT');
      setNewCurriculumId(initial.newForCurriculumId);
      setEditing('new');
    }
  }

  const skills = useMemo(() => skillOptions(curricula), [curricula]);
  const badgeById = useMemo(() => new Map((badges ?? []).map((b) => [b.id, b])), [badges]);
  const kindBadges = useMemo(() => (badges ?? []).filter((b) => b.kind === kind), [badges, kind]);
  const visibleBadges = useMemo(
    () =>
      kindBadges
        .filter((b) => b.audience === audience)
        .sort(
          (a, b) =>
            Number(b.isActive) - Number(a.isActive) ||
            (kind === 'CERTIFICATE' ? byLevel(a, b, sortDir) : 0) ||
            byDifficulty(a, b, sortDir) ||
            a.name.localeCompare(b.name),
        ),
    [kindBadges, audience, sortDir, kind],
  );
  // Class filter: badges reach a class through its curriculum; ones without a curriculum
  // (and GLOBAL / MONTH ones) apply to every class, so they're shown as "General".
  const filterClass = classes.find((c) => c.id === filterClassId) ?? null;
  const isGeneral = (b: BadgeDefinition) => !b.curriculumId || b.scope === 'GLOBAL' || b.scope === 'MONTH';
  const grouped = !!filterClass || groupBy !== 'NONE';
  // One section per curriculum (classes sharing a curriculum share its badges), titled
  // "Class A, Class B (Curriculum)" or "Curriculum (Class A, Class B)" by the grouping.
  const sections = useMemo(() => {
    if (!filterClass && groupBy === 'NONE') return [];
    const byCurriculum = new Map<string, BadgeDefinition[]>();
    for (const b of visibleBadges) {
      if (isGeneral(b)) continue;
      if (filterClass && b.curriculumId !== filterClass.curriculum?.id) continue;
      byCurriculum.set(b.curriculumId!, [...(byCurriculum.get(b.curriculumId!) ?? []), b]);
    }
    return [...byCurriculum.entries()]
      .map(([curriculumId, list]) => {
        const curriculumName = curricula.find((c) => c.id === curriculumId)?.name ?? list[0].curriculum?.name ?? 'Curriculum';
        const classNames = classes
          .filter((c) => c.curriculum?.id === curriculumId && (c.isActive || c.id === filterClass?.id))
          .map((c) => c.name);
        const title =
          groupBy === 'CURRICULUM'
            ? classNames.length
              ? `${curriculumName} (${classNames.join(', ')})`
              : `${curriculumName} (no classes)`
            : `${classNames.join(', ') || 'No classes'} (${curriculumName})`;
        return { key: curriculumId, title, list };
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [visibleBadges, filterClass, groupBy, classes, curricula]);
  const generalBadges = grouped ? visibleBadges.filter(isGeneral) : [];
  const kindAwards = useMemo(
    () => awards.filter((a) => a.definition.kind === kind && (!filterClassId || a.classId === filterClassId)),
    [awards, kind, filterClassId],
  );

  const remove = async (b: BadgeDefinition) => {
    const ok = await confirm({ title: `Delete ${noun} "${b.name}"?`, confirmText: 'Delete', color: 'error' });
    if (!ok) return;
    try {
      await deleteBadge(b.id);
      setBadges((prev) => (prev ?? []).filter((x) => x.id !== b.id));
    } catch (e) {
      setError(errMessage(e, 'Failed to delete.'));
    }
  };

  const setRevoked = async (a: BadgeAward, revoked: boolean) => {
    try {
      await (revoked ? revokeAward(a.id) : restoreAward(a.id));
      loadAwards();
      loadBadges();
    } catch (e) {
      setError(errMessage(e, 'Failed to update award.'));
    }
  };

  const runMonth = async () => {
    setEvaluating(true);
    try {
      const r = await evaluateBadgeMonth();
      showToast(`${r.monthKey}: ${r.parentAwards} parent and ${r.instructorAwards} instructor award(s)`);
      loadAwards();
      loadBadges();
    } catch (e) {
      setError(errMessage(e, 'Failed to evaluate the month.'));
    } finally {
      setEvaluating(false);
    }
  };

  const templateHint = TEMPLATES.filter((t) => t.badge.audience === audience && t.badge.kind === kind)
    .map((t) => t.label)
    .join(', ');

  const renderCards = (list: BadgeDefinition[], general = false, mb = 3) => (
  <Grid container spacing={2} sx={{ mb }}>
    {list.map((b) => (
      <Grid key={b.id} size={{ xs: 12, sm: 6, lg: 4 }}>
        <Card variant="outlined" sx={{ borderRadius: '0.75rem', height: '100%', opacity: b.isActive ? (general ? 0.8 : 1) : 0.6 }}>
          {kind === 'CERTIFICATE' && (
            <Box
              onClick={canManage ? () => setEditing(b) : undefined}
              sx={{ p: 1.5, pb: 0, cursor: canManage ? 'pointer' : 'default' }}
            >
              <CertificatePreview {...samplePreview(b, b.color, b.colorLabel, previewAcademy)} />
            </Box>
          )}
          <CardContent>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
              {kind !== 'CERTIFICATE' && (
              <BadgeMedal
                icon={b.icon}
                color={b.color}
                kind={b.kind}
                shape={b.shape}
                imageData={b.imageData}
                size={48}
                muted={!b.isActive}
              />
              )}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="subtitle1" fontWeight={800} noWrap>
                  {b.name}
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', my: 0.5 }}>
                  {b.colorLabel ? (
                    <Chip
                      variant="outlined"
                      label={b.colorLabel}
                      icon={
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: b.color,
                            border: '1px solid rgba(0,0,0,0.3)',
                            ml: '0.4rem !important',
                          }}
                        />
                      }
                      sx={{ height: '1.4rem' }}
                    />
                  ) : (
                    b.difficulty > 0 && (
                      <Chip
                        variant="outlined"
                        label={`Difficulty ${b.difficulty}/${MAX_BADGE_DIFFICULTY}`}
                        sx={{ height: '1.4rem' }}
                      />
                    )
                  )}
                  {!b.isActive && <Chip label="Inactive" sx={{ height: '1.4rem' }} />}
                  {general && <Chip color="info" variant="outlined" label="General" sx={{ height: '1.4rem' }} />}
                  <Chip variant="outlined" label={SCOPE_LABELS[b.scope]} sx={{ height: '1.4rem' }} />
                  {b.curriculum && <Chip variant="outlined" label={b.curriculum.name} sx={{ height: '1.4rem' }} />}
                </Box>
                {b.goals.map((g, i) => (
                  <Typography key={i} variant="caption" sx={{ display: 'block', fontWeight: 700 }}>
                    • {describeGoal(g, skills, badges ?? undefined)}
                  </Typography>
                ))}
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Awarded {b.awardCount ?? 0}×
                </Typography>
              </Box>
            </Box>
            {(canManage || kind === 'CERTIFICATE') && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', mt: 1 }}>
                {kind === 'CERTIFICATE' && (
                  <Tooltip title="Print blank certificate">
                    <IconButton sx={{ color: 'primary.main' }} onClick={() => setBlankPrint(b)}>
                      <Printer size={16} />
                    </IconButton>
                  </Tooltip>
                )}
                {canManage && (
                  <>
                    <Tooltip title={`Duplicate ${noun}`}>
                      <IconButton
                        sx={{ color: 'primary.main' }}
                        onClick={() => {
                          setCopyFrom(b);
                          setEditing('new');
                        }}
                      >
                        <Copy size={16} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={`Edit ${noun}`}>
                      <IconButton sx={{ color: 'primary.main' }} onClick={() => setEditing(b)}>
                        <Pencil size={16} />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
              </Box>
            )}
          </CardContent>
        </Card>
      </Grid>
    ))}
  </Grid>
  );

  if (!badges) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 1.5, flexWrap: 'wrap', flex: 1 }}>
          {ENABLED_AUDIENCES.length > 1 && (
          <ToggleButtonGroup exclusive value={audience} onChange={(_e, v) => v && setAudience(v)}>
            {ENABLED_AUDIENCES.map((a) => (
              <ToggleButton key={a} value={a}>
                {AUDIENCES[a].label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          )}
          <Autocomplete
            options={classes}
            value={filterClass}
            onChange={(_e, c) => setFilterClassId(c?.id ?? '')}
            getOptionLabel={(c) => c.name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, c) => (
              <li {...props} key={c.id}>
                <Box sx={{ opacity: c.isActive ? 1 : 0.6 }}>
                  {c.name}
                  {!c.isActive && (
                    <Typography component="span" variant="caption" color="text.secondary">
                      {' '}
                      (inactive)
                    </Typography>
                  )}
                </Box>
              </li>
            )}
            renderInput={(params) => <TextField {...params} label="Class" placeholder="All classes" />}
            sx={{ minWidth: '14rem' }}
          />
          <TextField
            select
            label="Group by"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as 'NONE' | 'CLASS' | 'CURRICULUM')}
            sx={{ minWidth: '10rem' }}
          >
            <MenuItem value="NONE">None</MenuItem>
            <MenuItem value="CLASS">Class</MenuItem>
            <MenuItem value="CURRICULUM">Curriculum</MenuItem>
          </TextField>
          <TextField
            select
            label="Sort"
            value={sortDir}
            onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')}
            sx={{ minWidth: '11rem' }}
          >
            <MenuItem value="asc">Easiest first</MenuItem>
            <MenuItem value="desc">Hardest first</MenuItem>
          </TextField>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {canManage && audience !== 'STUDENT' && (
            <Tooltip title="Monthly badges are handed out automatically on the 1st. This runs last month's evaluation now.">
              <span>
                <Button variant="outlined" disabled={evaluating} onClick={runMonth}>
                  Evaluate last month
                </Button>
              </span>
            </Tooltip>
          )}
          {canManage && (
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEditing('new')}>
              New {noun}
            </Button>
          )}
        </Box>
      </Box>

      {grouped ? (
        <Box sx={{ mb: 3 }}>
          {filterClass && sections.length === 0 && (
            <Paper variant="outlined" sx={{ p: 3, borderRadius: '0.75rem', mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                {filterClass.curriculum?.id
                  ? `No ${AUDIENCES[audience].label.toLowerCase()} ${noun}s tied to ${filterClass.name}'s curriculum.`
                  : `${filterClass.name} has no curriculum, so only general ${noun}s apply to it.`}
              </Typography>
            </Paper>
          )}
          {!filterClass && sections.length === 0 && generalBadges.length === 0 && (
            <Paper variant="outlined" sx={{ p: 3, borderRadius: '0.75rem' }}>
              <Typography variant="body2" color="text.secondary">
                No {AUDIENCES[audience].label.toLowerCase()} {noun}s yet.
              </Typography>
            </Paper>
          )}
          {sections.map((sec, i) => (
            <Box key={sec.key}>
              {i > 0 && <Divider sx={{ mb: 2 }} />}
              <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                {sec.title}
              </Typography>
              {renderCards(sec.list, false, 2)}
            </Box>
          ))}
          {generalBadges.length > 0 && (
            <>
              {sections.length > 0 && <Divider sx={{ mb: 2 }} />}
              <Typography variant="subtitle2" fontWeight={800} color="text.secondary" sx={{ mb: 1 }}>
                General — apply to every class
              </Typography>
              {renderCards(generalBadges, true, 0)}
            </>
          )}
        </Box>
      ) : visibleBadges.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 3, borderRadius: '0.75rem', mb: 3 }}>
          <Typography variant="body2" color="text.secondary">
            No {AUDIENCES[audience].label.toLowerCase()} {noun}s yet.
            {templateHint ? ` The New ${noun} dialog has templates for ${templateHint}.` : ''}
          </Typography>
        </Paper>
      ) : (
        renderCards(visibleBadges)
      )}

      {/* ── Awards ── */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: '0.75rem' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ flex: 1 }}>
            Awarded
          </Typography>
          <TextField
            select
            label={KIND_LABELS[kind]}
            value={filterBadge}
            onChange={(e) => setFilterBadge(e.target.value)}
            sx={{ minWidth: '12rem' }}
          >
            <MenuItem value="">All {noun}s</MenuItem>
            {kindBadges.map((b) => (
              <MenuItem key={b.id} value={b.id}>
                {b.name}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            control={<Switch checked={showRevoked} onChange={(e) => setShowRevoked(e.target.checked)} />}
            label="Show revoked"
          />
          {canManage && kindBadges.some((b) => b.isActive && b.audience === 'STUDENT') && (
            <Button variant="outlined" startIcon={<Plus size={14} />} onClick={() => setAwardOpen(true)}>
              Award manually
            </Button>
          )}
        </Box>
        {kindAwards.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {filterClass ? `Nothing awarded in ${filterClass.name} yet.` : 'Nothing awarded yet.'}
          </Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Recipient</TableCell>
                  <TableCell>{KIND_LABELS[kind]}</TableCell>
                  <TableCell>For</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>How</TableCell>
                  {canManage && <TableCell align="right" />}
                </TableRow>
              </TableHead>
              <TableBody>
                {kindAwards.map((a) => (
                  <TableRow key={a.id} sx={{ opacity: a.revokedAt ? 0.5 : 1 }}>
                    <TableCell>
                      {a.instructor ? (
                        <>
                          {a.instructor.name} {a.instructor.surname}
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            Instructor
                          </Typography>
                        </>
                      ) : a.contact ? (
                        <>
                          {a.contact.name} {a.contact.surname}
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            Parent{a.student ? ` of ${a.student.name}` : ''}
                          </Typography>
                        </>
                      ) : a.student ? (
                        `${a.student.name} ${a.student.surname}`
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <BadgeMedal
                          icon={a.definition.icon}
                          color={a.color ?? a.definition.color}
                  shine={!!a.definition.shine}
                          kind={a.definition.kind}
                          shape={a.definition.shape}
                          imageData={badgeById.get(a.definitionId)?.imageData}
                          size={26}
                        />
                        {a.definition.name}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {[a.className, awardContext(a)].filter((x, i, arr) => x && arr.indexOf(x) === i).join(' — ') || '—'}
                    </TableCell>
                    <TableCell>{formatDate(a.awardedAt)}</TableCell>
                    <TableCell>
                      {a.revokedAt ? (
                        <Chip label="Revoked" color="warning" variant="outlined" sx={{ height: '1.4rem' }} />
                      ) : (
                        <Chip label={a.awardedById ? 'Manual' : 'Auto'} variant="outlined" sx={{ height: '1.4rem' }} />
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {a.definition.kind === 'CERTIFICATE' && !a.revokedAt && (
                          <Tooltip title="View / print certificate">
                            <IconButton onClick={() => setCertAwardId(a.id)}>
                              <FileText size={15} />
                            </IconButton>
                          </Tooltip>
                        )}
                        {a.revokedAt ? (
                          <Tooltip title="Restore">
                            <IconButton onClick={() => setRevoked(a, false)}>
                              <RotateCcw size={15} />
                            </IconButton>
                          </Tooltip>
                        ) : (
                          <Tooltip title="Revoke">
                            <IconButton color="error" onClick={() => setRevoked(a, true)}>
                              <Ban size={15} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>

      {blankPrint && (
        <BlankCertificateDialog certificate={blankPrint} academy={previewAcademy} onClose={() => setBlankPrint(null)} />
      )}
      {certAwardId && (
        <CertificateDialog awardId={certAwardId} source="admin" onClose={() => setCertAwardId(null)} />
      )}

      {editing && (
        <BadgeDialog
          badge={editing === 'new' ? null : editing}
          studentBadges={badges.filter((b) => b.audience === 'STUDENT')}
          defaultAudience={audience}
          defaultCurriculumId={editing === 'new' ? newCurriculumId : null}
          copyFrom={editing === 'new' ? copyFrom : null}
          kind={kind}
          curricula={curricula}
          onClose={() => {
            setEditing(null);
            setNewCurriculumId(null);
            setCopyFrom(null);
          }}
          onSaved={() => {
            setEditing(null);
            setNewCurriculumId(null);
            setCopyFrom(null);
            showToast(`${KIND_LABELS[kind]} saved`);
            loadBadges();
          }}
          onDelete={() => {
            const b = editing === 'new' ? null : editing;
            if (!b) return;
            setEditing(null);
            void remove(b);
          }}
        />
      )}
      {awardOpen && (
        <ManualAwardDialog
          badges={badges}
          kind={kind}
          curricula={curricula}
          onClose={() => setAwardOpen(false)}
          onAwarded={() => {
            setAwardOpen(false);
            showToast(`${KIND_LABELS[kind]} awarded`);
            loadAwards();
            loadBadges();
          }}
        />
      )}
    </Box>
  );
};

export default BadgesPanel;
