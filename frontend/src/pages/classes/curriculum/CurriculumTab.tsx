import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  DialogActions,
  DialogContent,
  FormControlLabel,
  Grid,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Paper,
  Switch,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
  ToggleButton,
  ToggleButtonGroup,
  Tab,
  Tabs,
} from "@mui/material";
import AppDialog from "../../../components/AppDialog";
import {
  Check,
  GraduationCap,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import DialogHeaderWithClose from "../../../components/DialogHeaderWithClose";
import { useToast } from "../../../context/ToastContext";
import { useAuth } from "../../../context/AuthContext";
import { useConfirm } from "../../../context/ConfirmContext";
import {
  addCurriculumStage,
  createCurriculum,
  deleteCurriculum,
  deleteCurriculumStage,
  getCurricula,
  getStageImpact,
  reorderCurriculumStages,
  updateCurriculum,
} from "../../../api/curricula.api";
import type { Curriculum, CurriculumLockMode, CurriculumStage } from "../../../api/types";
import { useOptimisticReorder } from "../../../hooks/useOptimisticReorder";
import CurriculumMap from "../../../components/curriculum/CurriculumMap";
import ColorSetLabel from "../../../components/badges/ColorSetLabel";
import { CERTIFICATE_COLOR_SET_KEYS } from "../../../components/badges/certificateColorSets";

const LOCK_MODE_HELP: Record<CurriculumLockMode, string> = {
  SOFT: "Locked items can still be updated, with a warning.",
  STRICT: "Locked items can't be raised until their prerequisites are met.",
  OFF: "Prerequisites and stage unlock rules are ignored (map is visual only).",
};
import StageSkillCard from "./StageSkillCard";
import BadgesPanel from "./BadgesPanel";
import CurriculumAwardsSection from "./CurriculumAwardsSection";
import { getBadges } from "../../../api/badges.api";
import type { BadgeDefinition, BadgeKind } from "../../../api/types";
import LinkClassesDialog from "./LinkClassesDialog";
// TrickTracker: a class has one optional level number.
const classLevelLabel = (c: { levelNumber: number | null }) =>
  c.levelNumber !== null ? `Level ${c.levelNumber}` : "";

const errMessage = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data
    ?.message ?? fallback;

// ─── New curriculum dialog ────────────────────────────────────────────────────

const NewCurriculumDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreated: (c: Curriculum) => void;
}> = ({ open, onClose, onCreated }) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setError(null);
    }
  }, [open]);

  const handleCreate = async () => {
    setSaving(true);
    setError(null);
    try {
      onCreated(
        await createCurriculum({
          name: name.trim(),
          description: description.trim() || undefined,
        }),
      );
    } catch (e) {
      setError(errMessage(e, "Failed to create curriculum."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogHeaderWithClose onClose={onClose}>
        New curriculum
      </DialogHeaderWithClose>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
          <TextField
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            minRows={2}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleCreate}
          disabled={!name.trim() || saving}
        >
          Create
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

// ─── Curriculum editor ────────────────────────────────────────────────────────

const CurriculumEditor: React.FC<{
  curriculum: Curriculum;
  canManage: boolean;
  onChange: (c: Curriculum) => void;
  onDeleted: (id: string) => void;
  onReload: () => void;
  badges: BadgeDefinition[] | null;
  onOpenAward: (b: BadgeDefinition) => void;
  onCreateAward: (kind: BadgeKind) => void;
}> = ({ curriculum: curriculumProp, canManage, onChange, onDeleted, onReload, badges, onOpenAward, onCreateAward }) => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const stageOrder = useOptimisticReorder<CurriculumStage, Curriculum>(
    (ids) => reorderCurriculumStages(curriculumProp.id, ids),
    onChange,
    (e) => setError(errMessage(e, "Failed to reorder.")),
  );
  const curriculum = useMemo(
    () =>
      stageOrder.override
        ? { ...curriculumProp, stages: stageOrder.override }
        : curriculumProp,
    [curriculumProp, stageOrder.override],
  );
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [stageName, setStageName] = useState("");
  const [stageDesc, setStageDesc] = useState("");
  const [addStageOpen, setAddStageOpen] = useState(false);
  // Stages are open by default; this holds the ones the user (or Add stage) collapsed.
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [collapsedBeforeAdd, setCollapsedBeforeAdd] = useState<Set<string> | null>(null);
  const addStageRef = useRef<HTMLDivElement>(null);
  const [lastAddedStageId, setLastAddedStageId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const skillNames = useMemo(
    () =>
      new Map(
        curriculum.stages.flatMap((st) =>
          (st.skills ?? []).map((sk) => [sk.id, sk.name] as const),
        ),
      ),
    [curriculum],
  );

  useEffect(() => {
    setEditing(false);
    setError(null);
    setStageName("");
    setStageDesc("");
  }, [curriculum.id]);

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const saveHeader = () =>
    run(async () => {
      onChange(
        await updateCurriculum(curriculum.id, {
          name: name.trim(),
          description: description.trim(),
        }),
      );
      setEditing(false);
    }, "Failed to save.");

  const toggleActive = () =>
    run(async () => {
      onChange(
        await updateCurriculum(curriculum.id, {
          isActive: !curriculum.isActive,
        }),
      );
    }, "Failed to update.");

  const remove = async () => {
    const ok = await confirm({
      title: `Delete curriculum "${curriculum.name}"?`,
      message: "This cannot be undone.",
      confirmText: "Delete",
      color: "error",
    });
    if (!ok) return;
    void run(async () => {
      await deleteCurriculum(curriculum.id);
      onDeleted(curriculum.id);
      showToast("Curriculum deleted");
    }, "Failed to delete.");
  };

  const addStage = () =>
    run(async () => {
      const before = new Set(curriculum.stages.map((s) => s.id));
      const updated = await addCurriculumStage(curriculum.id, {
        name: stageName.trim(),
        description: stageDesc.trim() || undefined,
      });
      onChange(updated);
      setLastAddedStageId(
        updated.stages.find((s) => !before.has(s.id))?.id ?? null,
      );
      // The others stay collapsed so the new stage (open, Add item ready) has the focus.
      setCollapsedBeforeAdd(null);
      resetAddStageForm();
    }, "Failed to add stage.");

  // Adding a stage collapses every stage so the form is the only thing in view.
  const openAddStage = () => {
    setCollapsedBeforeAdd(collapsed);
    setCollapsed(new Set(curriculum.stages.map((s) => s.id)));
    setAddStageOpen(true);
    requestAnimationFrame(() =>
      addStageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  const resetAddStageForm = () => {
    setAddStageOpen(false);
    setStageName("");
    setStageDesc("");
  };

  // Cancel puts the stages back the way they were.
  const closeAddStage = () => {
    if (collapsedBeforeAdd) setCollapsed(collapsedBeforeAdd);
    setCollapsedBeforeAdd(null);
    resetAddStageForm();
  };

  const moveStage = (index: number, delta: number) =>
    stageOrder.move(curriculum.stages, index, delta);

  const removeStage = async (stageId: string) => {
    let impact = { studentRecordCount: 0, progressCount: 0 };
    try {
      impact = await getStageImpact(stageId);
    } catch {
      /* fall through with 0 */
    }
    const ok = await confirm({
      title: "Remove this stage and its skills from the curriculum?",
      message:
        impact.progressCount > 0
          ? `${impact.progressCount} student record(s) have progress in this stage, so it will be archived: hidden from every class using this curriculum, with the progress history kept.`
          : undefined,
      confirmText: "Remove",
      color: "error",
    });
    if (!ok) return;
    void run(async () => {
      const res = await deleteCurriculumStage(stageId);
      onChange(res.curriculum);
      if (res.archived) showToast("Stage archived — progress history kept");
    }, "Failed to remove stage.");
  };

  const linked = curriculum.classes ?? [];

  return (
    <Box>
      {/* ── Header ── */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: "0.75rem", mb: 2 }}>
        {editing ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <TextField
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <TextField
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              multiline
              minRows={2}
            />
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
              <IconButton onClick={() => setEditing(false)} disabled={busy}>
                <X size={16} />
              </IconButton>
              <IconButton
                color="primary"
                onClick={saveHeader}
                disabled={!name.trim() || busy}
              >
                <Check size={16} />
              </IconButton>
            </Box>
          </Box>
        ) : (
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography variant="h6" fontWeight={800} noWrap>
                  {curriculum.name}
                </Typography>
                {!curriculum.isActive && (
                  <Chip label="Inactive" color="warning" />
                )}
              </Box>
              {curriculum.description && (
                <Typography variant="body2" color="text.secondary">
                  {curriculum.description}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">
                {curriculum.stageCount} stage(s) · {curriculum.skillCount}{" "}
                skill(s) · {curriculum.trickCount} trick(s)
              </Typography>
            </Box>
            {canManage && (
              <>
                <FormControlLabel
                  control={
                    <Switch
                      checked={curriculum.isActive}
                      onChange={toggleActive}
                      disabled={busy}
                    />
                  }
                  label="Active"
                />
                <IconButton
                  sx={{ color: "primary.main" }}
                  onClick={() => {
                    setName(curriculum.name);
                    setDescription(curriculum.description ?? "");
                    setEditing(true);
                  }}
                >
                  <Pencil size={17} />
                </IconButton>
                <Tooltip
                  title={
                    linked.length
                      ? "Linked to classes — deactivate it instead"
                      : "Delete curriculum"
                  }
                >
                  <span>
                    <IconButton
                      color="error"
                      onClick={remove}
                      disabled={busy || linked.length > 0}
                    >
                      <Trash2 size={17} />
                    </IconButton>
                  </span>
                </Tooltip>
              </>
            )}
          </Box>
        )}
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* ── Linked classes ── */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: "0.75rem", mb: 2 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 1,
          }}
        >
          <Typography variant="subtitle2" fontWeight={700}>
            Linked classes
          </Typography>
          {canManage && curriculum.isActive && (
            <Button
              variant="outlined"
              startIcon={<Link2 size={14} />}
              onClick={() => setLinkOpen(true)}
            >
              Link class
            </Button>
          )}
        </Box>
        {linked.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No class uses this curriculum yet.
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {linked.map((c) => (
              <Chip
                key={c.id}
                variant="outlined"
                label={`${c.name}${classLevelLabel(c) ? ` · ${classLevelLabel(c)}` : ""}${c.isActive ? "" : " · inactive"}`}
              />
            ))}
          </Box>
        )}
        {linked.length > 0 && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 1 }}
          >
            Edits here apply to every linked class right away.
          </Typography>
        )}
      </Paper>

      {/* ── Progression rules + view toggle ── */}
      <Box
        sx={{
          display: "flex",
          gap: 2,
          alignItems: "flex-start",
          flexWrap: "wrap",
          mb: 2,
        }}
      >
        <TextField
          select
          label="Un-Lock New Skills Mode"
          value={curriculum.lockMode}
          disabled={!canManage || busy}
          onChange={(e) =>
            void run(
              async () =>
                onChange(
                  await updateCurriculum(curriculum.id, {
                    lockMode: e.target.value as CurriculumLockMode,
                  }),
                ),
              "Failed to update lock mode.",
            )
          }
          helperText={LOCK_MODE_HELP[curriculum.lockMode]}
          sx={{ flex: "1 1 260px" }}
        >
          <MenuItem value="SOFT">Not Strict — Just Warn against teaching Locked Skills</MenuItem>
          <MenuItem value="STRICT">Strict — Block teaching Locked Skills </MenuItem>
          <MenuItem value="OFF">Off</MenuItem>
        </TextField>
        <TextField
          select
          label="Certificate colours"
          value={curriculum.certificateColorSet ?? ""}
          disabled={!canManage || busy}
          onChange={(e) =>
            void run(
              async () =>
                onChange(
                  await updateCurriculum(curriculum.id, {
                    certificateColorSet: e.target.value || null,
                  }),
                ),
              "Failed to update certificate colours.",
            )
          }
          helperText="Each certificate of this curriculum picks a level of this group."
          sx={{ flex: "1 1 260px" }}
          SelectProps={{
            renderValue: (v) =>
              v ? <ColorSetLabel setKey={v as string} /> : "None (difficulty colours)",
            displayEmpty: true,
          }}
          InputLabelProps={{ shrink: true }}
        >
          <MenuItem value="">None (difficulty colours)</MenuItem>
          {CERTIFICATE_COLOR_SET_KEYS.map((k) => (
            <MenuItem key={k} value={k}>
              <ColorSetLabel setKey={k} />
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <CurriculumAwardsSection
        curriculum={curriculum}
        badges={badges}
        canManage={canManage}
        onOpen={onOpenAward}
        onCreate={onCreateAward}
      />

      <ToggleButtonGroup
        exclusive
        fullWidth
        value={view}
        onChange={(_e, v) => v && setView(v)}
        sx={{ height: "2.5rem", mb: 2 }}
      >
        <ToggleButton value="list">List</ToggleButton>
        <ToggleButton value="map">Map</ToggleButton>
      </ToggleButtonGroup>

      {view === "map" && (
        <CurriculumMap
          curriculum={curriculum}
          height={560}
        />
      )}

      {/* ── Stages ── */}
      {view === "list" && curriculum.stages.length === 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <GraduationCap size={18} style={{ opacity: 0.4, flexShrink: 0 }} />
          <Typography variant="body2" color="text.secondary">
            No stages yet{canManage ? " — add your first stage below." : "."}
          </Typography>
        </Box>
      )}

      {view === "list" &&
        curriculum.stages.map((stage, index) => (
          <StageSkillCard
            key={stage.id}
            stage={{ ...stage, skills: stage.skills ?? [] }}
            onChange={onChange}
            onDeleteStage={removeStage}
            onMoveUp={index > 0 ? () => moveStage(index, -1) : undefined}
            onMoveDown={
              index < curriculum.stages.length - 1
                ? () => moveStage(index, 1)
                : undefined
            }
            autoFocusSkillInput={stage.id === lastAddedStageId}
            previousStageName={curriculum.stages[index - 1]?.name}
            stageNumber={index + 1}
            nameOf={(id) => skillNames.get(id)}
            expanded={!collapsed.has(stage.id)}
            onToggle={(open) =>
              setCollapsed((prev) => {
                const next = new Set(prev);
                if (open) next.delete(stage.id);
                else next.add(stage.id);
                return next;
              })
            }
          />
        ))}

      {/* ── Add stage: a button, then a small form (same as Add item) ── */}
      {view === "list" &&
        canManage &&
        (!addStageOpen ? (
          <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
            <Button
              variant="contained"
              startIcon={<Plus size={15} />}
              onClick={openAddStage}
            >
              Add stage
            </Button>
          </Box>
        ) : (
          <Paper ref={addStageRef} variant="outlined" sx={{ p: 2, borderRadius: "0.75rem" }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
              New stage in {curriculum.name}
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
              <TextField
                label="Stage name"
                value={stageName}
                autoFocus
                onChange={(e) => setStageName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && stageName.trim()) {
                    e.preventDefault();
                    void addStage();
                  }
                  if (e.key === "Escape") closeAddStage();
                }}
                sx={{ flex: "2 1 160px" }}
                placeholder="e.g. Stage 1"
              />
              <TextField
                label="Description (optional)"
                value={stageDesc}
                onChange={(e) => setStageDesc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeAddStage();
                }}
                sx={{ flex: "3 1 220px" }}
              />
            </Box>
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1.5 }}>
              <Button onClick={closeAddStage} disabled={busy}>
                Cancel
              </Button>
              <Button
                variant="contained"
                startIcon={busy ? <CircularProgress size={12} /> : <Plus size={13} />}
                onClick={addStage}
                disabled={!stageName.trim() || busy}
              >
                Add stage
              </Button>
            </Box>
          </Paper>
        ))}

      {linkOpen && (
        <LinkClassesDialog
          curriculum={curriculum}
          onClose={() => setLinkOpen(false)}
          onLinked={(count) => {
            setLinkOpen(false);
            if (count > 0) showToast(`${count} class(es) linked`);
            onReload();
          }}
        />
      )}
    </Box>
  );
};

// ─── Tab ──────────────────────────────────────────────────────────────────────

interface Props {
  icon?: React.ReactNode;
  title?: string;
}

const CurriculumTab: React.FC<Props> = ({
  icon,
  title = "Curricula",
}) => {
  const theme = useTheme();
  const canManageOfferingsHere = useAuth().user?.role === "ADMIN";
  const [curricula, setCurricula] = useState<Curriculum[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subPage, setSubPage] = useState<"curricula" | "badges" | "certificates">("curricula");
  const [badges, setBadges] = useState<BadgeDefinition[] | null>(null);
  // Set when jumping from a curriculum to the Badges / Certificates page.
  const [awardIntent, setAwardIntent] = useState<{ editId?: string; newForCurriculumId?: string } | null>(null);

  // Reloaded each time the Curricula page shows, so edits made on the other pages appear.
  useEffect(() => {
    if (subPage !== "curricula") return;
    getBadges()
      .then(setBadges)
      .catch(() => setBadges([]));
  }, [subPage]);

  const goToAwards = (kind: BadgeKind, intent: { editId?: string; newForCurriculumId?: string }) => {
    setAwardIntent(intent);
    setSubPage(kind === "CERTIFICATE" ? "certificates" : "badges");
  };

  const load = useCallback(() => {
    getCurricula(true)
      .then((list) => {
        setCurricula(list);
        setSelectedId((cur) =>
          cur && list.some((c) => c.id === cur)
            ? cur
            : (list.find((c) => c.isActive)?.id ?? null),
        );
      })
      .catch(() => setError("Failed to load curricula."));
  }, []);

  useEffect(load, [load]);

  const visible = useMemo(
    () =>
      (curricula ?? []).filter(
        (c) => showInactive || c.isActive || c.id === selectedId,
      ),
    [curricula, showInactive, selectedId],
  );
  const selected = curricula?.find((c) => c.id === selectedId) ?? null;

  const replace = (c: Curriculum) =>
    setCurricula((prev) =>
      (prev ?? []).map((p) => (p.id === c.id ? { ...p, ...c } : p)),
    );

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          mb: "1rem",
        }}
      >
        <Box
          sx={{
            p: "0.5rem",
            borderRadius: "0.5rem",
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            color: "primary.main",
            display: "flex",
          }}
        >
          {icon ?? <GraduationCap size={20} />}
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 800, flex: 1 }}>
          {title}
        </Typography>
        {canManageOfferingsHere && subPage === "curricula" && (
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => setNewOpen(true)}
          >
            New curriculum
          </Button>
        )}
      </Box>

      <Tabs
        value={subPage}
        onChange={(_e, v) => {
          setAwardIntent(null);
          setSubPage(v);
        }}
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        <Tab value="curricula" label="Curricula" />
        <Tab value="badges" label="Badges" />
        <Tab value="certificates" label="Certificates" />
      </Tabs>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {subPage !== "curricula" ? (
        <BadgesPanel
          key={subPage}
          canManage={canManageOfferingsHere}
          kind={subPage === "certificates" ? "CERTIFICATE" : "BADGE"}
          initial={awardIntent}
        />
      ) : !curricula ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper
              variant="outlined"
              sx={{ borderRadius: "0.75rem", overflow: "hidden" }}
            >
              <Box
                sx={{ px: 2, py: 1, borderBottom: 1, borderColor: "divider" }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      checked={showInactive}
                      onChange={(e) => setShowInactive(e.target.checked)}
                    />
                  }
                  label="Show inactive"
                />
              </Box>
              {visible.length === 0 ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ p: 2 }}
                >
                  No curricula yet.
                </Typography>
              ) : (
                <List disablePadding>
                  {visible.map((c) => (
                    <ListItemButton
                      key={c.id}
                      selected={c.id === selectedId}
                      onClick={() => setSelectedId(c.id)}
                    >
                      <ListItemText
                        primary={
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            <span>{c.name}</span>
                            {!c.isActive && (
                              <Chip
                                label="Inactive"
                                color="warning"
                                sx={{ height: "1.4rem" }}
                              />
                            )}
                          </Box>
                        }
                        secondary={`${c.stageCount} stage(s) · ${(c.skillCount ?? 0) + (c.trickCount ?? 0)} item(s) · ${c.classes?.length ?? 0} class(es)`}
                      />
                    </ListItemButton>
                  ))}
                </List>
              )}
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            {selected ? (
              <CurriculumEditor
                curriculum={selected}
                canManage={canManageOfferingsHere}
                onChange={replace}
                onDeleted={(id) => {
                  setCurricula((prev) =>
                    (prev ?? []).filter((c) => c.id !== id),
                  );
                  setSelectedId(null);
                }}
                onReload={load}
                badges={badges}
                onOpenAward={(b) => goToAwards(b.kind, { editId: b.id })}
                onCreateAward={(kind) => goToAwards(kind, { newForCurriculumId: selected.id })}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                Select a curriculum
                {canManageOfferingsHere ? " or create a new one" : ""}.
              </Typography>
            )}
          </Grid>
        </Grid>
      )}

      <NewCurriculumDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(c) => {
          setNewOpen(false);
          setCurricula((prev) =>
            [...(prev ?? []), c].sort((a, b) => a.name.localeCompare(b.name)),
          );
          setSelectedId(c.id);
        }}
      />
    </Box>
  );
};

export default CurriculumTab;
