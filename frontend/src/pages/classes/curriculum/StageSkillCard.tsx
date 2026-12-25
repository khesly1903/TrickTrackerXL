import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  InputAdornment,
  Typography,
} from '@mui/material';
import { ArrowDown, ArrowUp, Check, ChevronDown, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import {
  addCurriculumSkills,
  deleteCurriculumSkill,
  getCurriculumItemLibrary,
  getSkillImpact,
  reorderCurriculumSkills,
  updateCurriculumSkill,
  updateCurriculumStage,
} from '../../../api/curricula.api';
import { useOptimisticReorder } from '../../../hooks/useOptimisticReorder';
import { useConfirm } from '../../../context/ConfirmContext';
import type { Curriculum, CurriculumLibraryItem, CurriculumSkill, CurriculumStage, MeasureUnit, SkillType } from '../../../api/types';
import {
  buildItemSuggestions,
  matchItemSuggestions,
  normalizeItemName,
  stageItemSuggestions,
  suggestionWhere,
  type ItemSuggestion,
} from './itemSuggestions';
import { MEASURE_UNIT_SHORT, parseMeasure, sanitizeMeasureText } from '../../../components/curriculum/measure';

const UNIT_OPTIONS: { value: MeasureUnit | ''; label: string }[] = [
  { value: '', label: 'Not measured' },
  { value: 'SECONDS', label: 'Seconds' },
  { value: 'REPS', label: 'Reps' },
  { value: 'METERS', label: 'Meters' },
];

const unitWord = (u: MeasureUnit) => UNIT_OPTIONS.find((o) => o.value === u)?.label.toLowerCase() ?? '';

// Optional target for a measured item: recording a value ≥ it marks the item Mastered.
const TargetField: React.FC<{ unit: MeasureUnit; value: string; onChange: (v: string) => void }> = ({
  unit,
  value,
  onChange,
}) => (
  <Tooltip title="Recording a value at or above the target marks the item Mastered automatically." placement="top">
    <TextField
      label="Target (optional)"
      value={value}
      onChange={(e) => onChange(sanitizeMeasureText(e.target.value))}
      slotProps={{
        htmlInput: { inputMode: 'decimal', autoComplete: 'off' },
        input: { endAdornment: <InputAdornment position="end">{MEASURE_UNIT_SHORT[unit]}</InputAdornment> },
      }}
      sx={{ flex: '0 0 150px' }}
    />
  </Tooltip>
);

export type EditorStage = CurriculumStage & { skills: CurriculumSkill[] };


interface StageSkillCardProps {
  stage: EditorStage;
  /** Every mutation returns the fresh curriculum tree; the parent swaps it in. */
  onChange: (curriculum: Curriculum) => void;
  onDeleteStage: (id: string) => void;
  /** Stage reorder arrows (rendered in the header); omitted ends are disabled. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** Focus this stage's "new skill" field the moment it mounts — used right after the stage itself was just created. */
  autoFocusSkillInput?: boolean;
  /** Name of the stage before this one — enables the "unlock at %" rule. */
  previousStageName?: string;
  /** 1-based position of this stage, to match "Stage 2" in other curricula for suggestions. */
  stageNumber: number;
  /** Resolves prerequisite ids (any stage) to names for the "Requires" line. */
  nameOf?: (skillId: string) => string | undefined;
  /** Controlled open state (the editor collapses every stage while a new one is added). */
  expanded: boolean;
  onToggle: (expanded: boolean) => void;
}

const StageSkillCard: React.FC<StageSkillCardProps> = ({
  stage: stageProp,
  onChange,
  onDeleteStage,
  onMoveUp,
  onMoveDown,
  autoFocusSkillInput,
  previousStageName,
  stageNumber,
  nameOf,
  expanded,
  onToggle,
}) => {
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const skillOrder = useOptimisticReorder<CurriculumSkill, Curriculum>(
    (ids) => reorderCurriculumSkills(stageProp.id, ids),
    onChange,
    () => setError('Failed to reorder.'),
  );
  const stage = skillOrder.override ? { ...stageProp, skills: skillOrder.override } : stageProp;

  // Add skill state — the row is always visible; there's nothing to toggle.
  const [skillName, setSkillName] = useState('');
  const [skillType, setSkillType] = useState<SkillType>('SKILL');
  const [skillDesc, setSkillDesc] = useState('');
  const [skillUnit, setSkillUnit] = useState<MeasureUnit | ''>('');
  const [skillTarget, setSkillTarget] = useState('');
  const [adding, setAdding] = useState(false);
  const skillNameRef = useRef<HTMLInputElement>(null);
  // A freshly-created stage opens its add form right away (name field autofocuses).
  const [addOpen, setAddOpen] = useState(!!autoFocusSkillInput);

  // ── Suggestions from the academy's other items ──
  const [library, setLibrary] = useState<CurriculumLibraryItem[] | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<ItemSuggestion | null>(null);
  // Fresh copy each time the form opens (cheap; picks up items added elsewhere).
  useEffect(() => {
    if (!addOpen) return;
    getCurriculumItemLibrary()
      .then(setLibrary)
      .catch(() => {});
  }, [addOpen]);
  const allSuggestions = useMemo(() => (library ? buildItemSuggestions(library) : []), [library]);
  const stageNames = useMemo(
    () => new Set(stageProp.skills.map((sk) => normalizeItemName(sk.name))),
    [stageProp.skills],
  );
  const nameMatches = useMemo(
    () => matchItemSuggestions(allSuggestions, skillName, stageNames),
    [allSuggestions, skillName, stageNames],
  );
  const stageSuggestions = useMemo(
    () =>
      stageItemSuggestions(
        allSuggestions,
        { curriculumId: stageProp.curriculumId, stageNumber, stageName: stageProp.name },
        stageNames,
      ),
    [allSuggestions, stageProp.curriculumId, stageProp.name, stageNumber, stageNames],
  );
  // Typed name already used: here (the API refuses it) or in another stage of this curriculum.
  const typedKey = normalizeItemName(skillName);
  const duplicateHere = !!typedKey && stageNames.has(typedKey);
  const duplicateStages = typedKey
    ? [
        ...new Set(
          (library ?? [])
            .filter(
              (it) =>
                it.curriculumId === stageProp.curriculumId &&
                it.stageId !== stageProp.id &&
                normalizeItemName(it.name) === typedKey,
            )
            .map((it) => it.stageNumber),
        ),
      ].sort((a, b) => a - b)
    : [];

  // Copies a suggestion into the form; fields already filled in are kept.
  const applySuggestion = (sg: ItemSuggestion) => {
    setSkillName(sg.name);
    setSkillType(sg.type);
    if (!skillDesc.trim() && sg.description) setSkillDesc(sg.description);
    if (!skillUnit && sg.measureUnit) {
      setSkillUnit(sg.measureUnit);
      setSkillTarget(sg.targetValue != null ? String(sg.targetValue) : '');
    }
    setNameOpen(false);
    skillNameRef.current?.focus();
  };

  const closeAdd = () => {
    setAddOpen(false);
    setSkillName('');
    setSkillDesc('');
    setSkillUnit('');
    setSkillTarget('');
    setSkillType('SKILL');
  };

  // Stage edit state
  const [editingStage, setEditingStage] = useState(false);
  const [editStageName, setEditStageName] = useState('');
  const [editStageDesc, setEditStageDesc] = useState('');
  const [editUnlock, setEditUnlock] = useState('');
  const [stageEditSubmitting, setStageEditSubmitting] = useState(false);

  // Skill edit state
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editSkillName, setEditSkillName] = useState('');
  const [editSkillType, setEditSkillType] = useState<SkillType>('SKILL');
  const [editSkillDesc, setEditSkillDesc] = useState('');
  const [editSkillUnit, setEditSkillUnit] = useState<MeasureUnit | ''>('');
  const [editSkillTarget, setEditSkillTarget] = useState('');
  const [skillEditSubmitting, setSkillEditSubmitting] = useState(false);


  // ── Stage edit ──────────────────────────────────────────────────────────────

  const startEditStage = () => {
    setEditStageName(stage.name);
    setEditStageDesc(stage.description ?? '');
    setEditUnlock(stage.unlockPercent ? String(stage.unlockPercent) : '');
    setEditingStage(true);
    setEditingSkillId(null);
  };

  const handleUpdateStage = async () => {
    const name = editStageName.trim();
    if (!name) return;
    setStageEditSubmitting(true);
    setError(null);
    try {
      onChange(
        await updateCurriculumStage(stage.id, {
          name,
          description: editStageDesc.trim() || undefined,
          ...(previousStageName && { unlockPercent: Math.min(100, Math.max(0, Number(editUnlock) || 0)) }),
        }),
      );
      setEditingStage(false);
    } catch (e: unknown) {
      const err = e as { response?: { status?: number; data?: { message?: string } } };
      if (err?.response?.status === 409) {
        setError(`Stage "${name}" already exists.`);
      } else {
        setError(err?.response?.data?.message ?? 'Failed to update stage.');
      }
    } finally {
      setStageEditSubmitting(false);
    }
  };

  // ── Skill edit ──────────────────────────────────────────────────────────────

  const startEditSkill = (skill: CurriculumSkill) => {
    setEditingSkillId(skill.id);
    setEditSkillName(skill.name);
    setEditSkillType(skill.type);
    setEditSkillDesc(skill.description ?? '');
    setEditSkillUnit(skill.measureUnit ?? '');
    setEditSkillTarget(skill.targetValue != null ? String(skill.targetValue) : '');
    setEditingStage(false);
  };

  const handleUpdateSkill = async () => {
    if (!editingSkillId) return;
    const name = editSkillName.trim();
    if (!name) return;
    setSkillEditSubmitting(true);
    setError(null);
    try {
      onChange(
        await updateCurriculumSkill(editingSkillId, {
          name,
          type: editSkillType,
          description: editSkillDesc.trim() || undefined,
          measureUnit: editSkillUnit || null,
          targetValue: editSkillUnit ? (parseMeasure(editSkillTarget) ?? null) : null,
        }),
      );
      setEditingSkillId(null);
    } catch (e: unknown) {
      const err = e as { response?: { status?: number; data?: { message?: string } } };
      if (err?.response?.status === 409) {
        setError(`"${name}" already exists in this stage.`);
      } else {
        setError(err?.response?.data?.message ?? 'Failed to update skill.');
      }
    } finally {
      setSkillEditSubmitting(false);
    }
  };

  // ── Add skill ───────────────────────────────────────────────────────────────

  const handleAddSkill = async () => {
    const name = skillName.trim();
    if (!name) return;
    setAdding(true);
    setError(null);
    try {
      const res = await addCurriculumSkills(stage.id, [
        {
          name,
          type: skillType,
          description: skillDesc.trim() || undefined,
          measureUnit: skillUnit || null,
          targetValue: skillUnit ? (parseMeasure(skillTarget) ?? null) : null,
        },
      ]);
      if (res.skippedCount > 0) {
        setError(`"${name}" already exists in this stage.`);
        return;
      }
      onChange(res.curriculum);
      setSkillName('');
      setSkillDesc('');
      setSkillUnit('');
      setSkillTarget('');
      skillNameRef.current?.focus();
    } catch (e: unknown) {
      const err = e as { response?: { status?: number; data?: { message?: string } } };
      if (err?.response?.status === 409) {
        setError(`"${name}" already exists in this stage.`);
      } else {
        setError(err?.response?.data?.message ?? 'Failed to add skill.');
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteSkill = async (skillId: string) => {
    let impact = { studentRecordCount: 0, progressCount: 0 };
    try {
      impact = await getSkillImpact(skillId);
    } catch {
      /* fall through with 0 */
    }
    const ok = await confirm({
      title: 'Remove this item from the curriculum?',
      message:
        impact.progressCount > 0
          ? `${impact.progressCount} student record(s) have progress on it, so it will be archived: hidden from every class using this curriculum, with the progress history kept.`
          : undefined,
      confirmText: 'Remove',
      color: 'error',
    });
    if (!ok) return;
    try {
      onChange((await deleteCurriculumSkill(skillId)).curriculum);
    } catch {
      setError('Failed to delete skill.');
    }
  };

  const moveSkill = (index: number, delta: number) => skillOrder.move(stage.skills, index, delta);

  const GOLD = '#C9A84C';
  const skillCount = stage.skills.filter((s) => s.type === 'SKILL').length;
  const trickCount = stage.skills.filter((s) => s.type === 'TRICK').length;

  return (
    <Accordion
      variant="outlined"
      expanded={expanded}
      onChange={(_e, open) => onToggle(open)}
      disableGutters
      sx={{
        mb: 1.5,
        borderRadius: '0.75rem',
        '&:before': { display: 'none' },
        '&.MuiAccordion-root': { borderRadius: '0.75rem' },
        overflow: 'hidden',
      }}
    >
      {/* ── Stage header (AccordionSummary) ── */}
      <AccordionSummary
        expandIcon={<ChevronDown size={18} />}
        sx={{
          '& .MuiAccordionSummary-content': { alignItems: 'center', my: 1, mr: 1 },
        }}
      >
        {editingStage ? (
          <Box
            sx={{ width: '100%' }}
            onClick={(e) => e.stopPropagation()}
            onFocus={(e) => e.stopPropagation()}
          >
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
              <TextField
                label="Stage name"
                value={editStageName}
                onChange={(e) => setEditStageName(e.target.value)}
                sx={{ flex: '2 1 130px' }}
                required
                autoFocus
              />
              <TextField
                label="Stage description (optional)"
                value={editStageDesc}
                onChange={(e) => setEditStageDesc(e.target.value)}
                sx={{ flex: '3 1 180px' }}
              />
              {previousStageName && (
                <TextField
                  label={`Unlock at % of ${previousStageName} mastered`}
                  type="number"
                  value={editUnlock}
                  onChange={(e) => setEditUnlock(e.target.value)}
                  placeholder="0 = always open"
                  slotProps={{ htmlInput: { min: 0, max: 100 } }}
                  sx={{ flex: '1 1 220px' }}
                />
              )}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
              <IconButton size="small" onClick={() => setEditingStage(false)} disabled={stageEditSubmitting}>
                <X size={14} />
              </IconButton>
              <IconButton
                color="primary"
                onClick={handleUpdateStage}
                disabled={!editStageName.trim() || stageEditSubmitting}
              >
                {stageEditSubmitting ? <CircularProgress size={14} /> : <Check size={14} />}
              </IconButton>
            </Box>
          </Box>
        ) : (
          <>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle1" fontWeight={700} noWrap>{stage.name}</Typography>
              {stage.description && (
                <Typography variant="body2" color="text.secondary" noWrap sx={{ display: 'block' }}>
                  {stage.description}
                </Typography>
              )}
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, mx: 1.5, flexShrink: 0 }}>
              <Chip
                label={`${skillCount} skill${skillCount !== 1 ? 's' : ''}`}
                variant="outlined"
                sx={{ fontSize: '0.8rem', height: '1.9rem', fontWeight: 600, borderColor: 'primary.main', color: 'primary.main' }}
              />
              {previousStageName && stage.unlockPercent > 0 && (
                <Tooltip title={`Unlocks once ${stage.unlockPercent}% of ${previousStageName} is mastered`}>
                  <Chip
                    label={`Unlocks at ${stage.unlockPercent}%`}
                    variant="outlined"
                    sx={{ fontSize: '0.8rem', height: '1.9rem', fontWeight: 600 }}
                  />
                </Tooltip>
              )}
              {trickCount > 0 && (
                <Chip
                  label={`${trickCount} trick${trickCount !== 1 ? 's' : ''}`}
                  variant="outlined"
                  icon={<Star size={13} fill={GOLD} color={GOLD} />}
                  sx={{ fontSize: '0.8rem', height: '1.9rem', fontWeight: 600, borderColor: GOLD, color: GOLD, '& .MuiChip-icon': { color: GOLD } }}
                />
              )}
            </Box>
            <Tooltip title="Move stage up">
              <span>
                <IconButton
                  disabled={!onMoveUp}
                  onClick={(e) => { e.stopPropagation(); onMoveUp?.(); }}
                >
                  <ArrowUp size={16} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Move stage down">
              <span>
                <IconButton
                  disabled={!onMoveDown}
                  onClick={(e) => { e.stopPropagation(); onMoveDown?.(); }}
                >
                  <ArrowDown size={16} />
                </IconButton>
              </span>
            </Tooltip>
            <IconButton
              sx={{ color: 'primary.main' }}
              onClick={(e) => { e.stopPropagation(); startEditStage(); }}
            >
              <Pencil size={17} />
            </IconButton>
            <IconButton
              color="error"
              onClick={(e) => { e.stopPropagation(); onDeleteStage(stage.id); }}
            >
              <Trash2 size={17} />
            </IconButton>
          </>
        )}
      </AccordionSummary>

      <AccordionDetails sx={{ pt: 0 }}>
        {/* ── Skills list ── */}
        {stage.skills.length > 0 ? (
          stage.skills.map((skill, index) => {
            const isTrick = skill.type === 'TRICK';
            return (
              <Box key={skill.id}>
                {editingSkillId === skill.id ? (
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap', py: 0.5 }}>
                    <TextField
                      label="Name"
                      value={editSkillName}
                      onChange={(e) => setEditSkillName(e.target.value)}
                      sx={{ flex: '2 1 120px' }}
                      autoFocus
                    />
                    <TextField
                      select
                      label="Type"
                      value={editSkillType}
                      onChange={(e) => setEditSkillType(e.target.value as SkillType)}
                      sx={{ flex: '0 0 90px' }}
                    >
                      <MenuItem value="SKILL">Skill</MenuItem>
                      <MenuItem value="TRICK">Trick</MenuItem>
                    </TextField>
                    <TextField
                      label={editSkillType === 'TRICK' ? 'Trick description' : 'Skill description'}
                      value={editSkillDesc}
                      onChange={(e) => setEditSkillDesc(e.target.value)}
                      sx={{ flex: '3 1 150px' }}
                    />
                    <TextField
                      select
                      label="Measured in"
                      value={editSkillUnit}
                      onChange={(e) => setEditSkillUnit(e.target.value as MeasureUnit | '')}
                      sx={{ flex: '0 0 130px' }}
                    >
                      {UNIT_OPTIONS.map((o) => (
                        <MenuItem key={o.value} value={o.value}>
                          {o.label}
                        </MenuItem>
                      ))}
                    </TextField>
                    {editSkillUnit && (
                      <TargetField unit={editSkillUnit} value={editSkillTarget} onChange={setEditSkillTarget} />
                    )}
                    <Box sx={{ display: 'flex', gap: 0.25, alignItems: 'center' }}>
                      <IconButton size="small" onClick={() => setEditingSkillId(null)} disabled={skillEditSubmitting}>
                        <X size={13} />
                      </IconButton>
                      <IconButton
                        color="primary"
                        onClick={handleUpdateSkill}
                        disabled={!editSkillName.trim() || skillEditSubmitting}
                      >
                        {skillEditSubmitting ? <CircularProgress size={13} /> : <Check size={13} />}
                      </IconButton>
                    </Box>
                  </Box>
                ) : (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.25,
                      py: 1,
                      px: 0.5,
                      borderRadius: '0.4rem',
                      '&:hover': { backgroundColor: 'action.hover' },
                    }}
                  >
                    <Chip
                      label={skill.type}
                      icon={isTrick ? <Star size={13} fill={GOLD} color={GOLD} /> : undefined}
                      variant="outlined"
                      sx={{
                        fontSize: '0.72rem',
                        height: '1.7rem',
                        minWidth: '4rem',
                        fontWeight: 600,
                        ...(isTrick
                          ? { borderColor: GOLD, color: GOLD, '& .MuiChip-icon': { color: GOLD } }
                          : { borderColor: 'primary.main', color: 'primary.main' }),
                      }}
                    />
                    <Typography variant="body2" fontWeight={500} sx={{ flex: 1 }}>
                      {skill.name}
                      {(skill.prerequisites ?? []).length > 0 && (
                        <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          Requires:{' '}
                          {(skill.prerequisites ?? [])
                            .map(
                              (p) =>
                                `${nameOf?.(p.requiresSkillId) ?? '?'}${p.requiredStatus < 3 ? ' (Getting there)' : ''}`,
                            )
                            .join(', ')}
                        </Typography>
                      )}
                    </Typography>
                    {(skill.description || skill.measureUnit) && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ flex: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {[
                          skill.description,
                          skill.measureUnit &&
                            (skill.targetValue != null
                              ? `Target: ${skill.targetValue} ${unitWord(skill.measureUnit)}`
                              : `Measured in ${unitWord(skill.measureUnit)}`),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Typography>
                    )}
                    <Box sx={{ display: 'flex', gap: 0.25 }}>
                      <IconButton size="small" sx={{ p: 0.4 }} disabled={index === 0} onClick={() => moveSkill(index, -1)}>
                        <ArrowUp size={15} />
                      </IconButton>
                      <IconButton
                        size="small"
                        sx={{ p: 0.4 }}
                        disabled={index === stage.skills.length - 1}
                        onClick={() => moveSkill(index, 1)}
                      >
                        <ArrowDown size={15} />
                      </IconButton>
                      <IconButton size="small" sx={{ p: 0.4, color: 'primary.main' }} onClick={() => startEditSkill(skill)}>
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton size="small" color="error" sx={{ p: 0.4 }} onClick={() => handleDeleteSkill(skill.id)}>
                        <Trash2 size={15} />
                      </IconButton>
                    </Box>
                  </Box>
                )}
              </Box>
            );
          })
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ display: 'block', py: 0.5 }}>
            No skills yet.
          </Typography>
        )}

        {error && (
          <Alert severity="error" sx={{ my: 1 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* ── Add item: a button, then a small form ── */}
        {!addOpen ? (
          <Box sx={{ display: 'flex', justifyContent: 'flex-start', mt: 1 }}>
            <Button variant="contained" startIcon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
              Add item
            </Button>
          </Box>
        ) : (
          <Paper variant="outlined" sx={{ mt: 1, p: 2, borderRadius: '0.75rem' }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
              New item in {stage.name}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                <ToggleButtonGroup
                  exclusive
                  value={skillType}
                  onChange={(_e, v: SkillType | null) => v && setSkillType(v)}
                  sx={{ height: '3.5rem' }}
                >
                  {/* Selected type gets a solid fill so the choice is obvious at a glance. */}
                  <ToggleButton
                    value="SKILL"
                    sx={{
                      px: 2,
                      '&.Mui-selected, &.Mui-selected:hover': {
                        bgcolor: 'primary.main',
                        color: 'primary.contrastText',
                        fontWeight: 700,
                      },
                    }}
                  >
                    Skill
                  </ToggleButton>
                  <ToggleButton
                    value="TRICK"
                    sx={{
                      px: 2,
                      gap: 0.75,
                      '&.Mui-selected, &.Mui-selected:hover': {
                        bgcolor: GOLD,
                        color: '#fff',
                        fontWeight: 700,
                      },
                    }}
                  >
                    <Star
                      size={14}
                      fill={skillType === 'TRICK' ? '#fff' : GOLD}
                      color={skillType === 'TRICK' ? '#fff' : GOLD}
                    />
                    Trick
                  </ToggleButton>
                </ToggleButtonGroup>
                <Autocomplete<ItemSuggestion, false, false, true>
                  freeSolo
                  options={nameMatches}
                  // Already ranked by matchItemSuggestions.
                  filterOptions={(x) => x}
                  getOptionLabel={(o) => (typeof o === 'string' ? o : o.name)}
                  inputValue={skillName}
                  onInputChange={(_e, v, reason) => {
                    if (reason !== 'reset') setSkillName(v);
                  }}
                  value={null}
                  onChange={(_e, v) => {
                    if (v && typeof v !== 'string') applySuggestion(v);
                  }}
                  open={nameOpen && nameMatches.length > 0}
                  onOpen={() => setNameOpen(true)}
                  onClose={() => setNameOpen(false)}
                  onHighlightChange={(_e, o) => setHighlighted(o)}
                  onKeyDown={(e: React.KeyboardEvent & { defaultMuiPrevented?: boolean }) => {
                    const listOpen = nameOpen && nameMatches.length > 0;
                    if (e.key === 'Enter') {
                      // An arrowed-to suggestion is picked by the list itself.
                      if (listOpen && highlighted) return;
                      e.defaultMuiPrevented = true;
                      e.preventDefault();
                      e.stopPropagation();
                      handleAddSkill();
                    }
                    if (e.key === 'Escape' && !listOpen) {
                      e.stopPropagation();
                      closeAdd();
                    }
                  }}
                  sx={{ flex: '1 1 220px' }}
                  renderOption={(props, o) => {
                    const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: React.Key };
                    return (
                      <Box component="li" key={key} {...rest} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {o.type === 'TRICK' && <Star size={13} fill={GOLD} color={GOLD} style={{ flexShrink: 0 }} />}
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={600} noWrap>
                            {o.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                            {suggestionWhere(o)}
                            {o.measureUnit ? ` · ${unitWord(o.measureUnit)}` : ''}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={skillType === 'TRICK' ? 'Trick name' : 'Skill name'}
                      inputRef={skillNameRef}
                      autoFocus
                      placeholder="e.g. Cartwheel"
                      helperText={
                        duplicateHere
                          ? 'Already in this stage.'
                          : duplicateStages.length
                            ? `Also in Stage ${duplicateStages.join(', ')} of this curriculum.`
                            : undefined
                      }
                      error={duplicateHere}
                      sx={duplicateStages.length && !duplicateHere ? { '& .MuiFormHelperText-root': { color: 'warning.main' } } : undefined}
                    />
                  )}
                />
              </Box>
              {/* Before typing: what other curricula usually have at this stage. */}
              {!skillName.trim() && stageSuggestions.length > 0 && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                  <Typography variant="caption" color="text.secondary">
                    Often in this stage:
                  </Typography>
                  {stageSuggestions.map((sg) => (
                    <Tooltip key={sg.key} title={suggestionWhere(sg)}>
                      <Chip
                        label={sg.name}
                        variant="outlined"
                        onClick={() => applySuggestion(sg)}
                        icon={sg.type === 'TRICK' ? <Star size={12} fill={GOLD} color={GOLD} /> : undefined}
                      />
                    </Tooltip>
                  ))}
                </Box>
              )}
              <TextField
                label="Description (optional)"
                value={skillDesc}
                onChange={(e) => setSkillDesc(e.target.value)}
                fullWidth
              />
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <TextField
                  select
                  label="Measured in"
                  value={skillUnit}
                  onChange={(e) => setSkillUnit(e.target.value as MeasureUnit | '')}
                  sx={{ flex: '0 0 180px' }}
                >
                  {UNIT_OPTIONS.map((o) => (
                    <MenuItem key={o.value} value={o.value}>
                      {o.label}
                    </MenuItem>
                  ))}
                </TextField>
                {skillUnit && <TargetField unit={skillUnit} value={skillTarget} onChange={setSkillTarget} />}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1 }}>
              <Button onClick={closeAdd} disabled={adding}>
                Cancel
              </Button>
              <Button
                variant="contained"
                startIcon={adding ? <CircularProgress size={12} /> : <Plus size={13} />}
                onClick={handleAddSkill}
                disabled={!skillName.trim() || adding}
              >
                Add {skillType === 'TRICK' ? 'trick' : 'skill'}
              </Button>
            </Box>
          </Paper>
        )}
      </AccordionDetails>
    </Accordion>
  );
};

export default StageSkillCard;
