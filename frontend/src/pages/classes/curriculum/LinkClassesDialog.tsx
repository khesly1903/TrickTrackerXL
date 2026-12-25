import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  DialogActions,
  DialogContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import AppDialog from "../../../components/AppDialog";
import DialogHeaderWithClose from "../../../components/DialogHeaderWithClose";
import { listClasses } from "../../../api/classes.api";
import {
  getClassCurriculumImpact,
  setClassCurriculum,
} from "../../../api/curricula.api";
import type {
  ClassSummary as Class,
  ClassCurriculumImpact,
  Curriculum,
} from "../../../api/types";

const CONFIRM_WORD = "DELETE";


type Choice = "switch" | "keep";

/**
 * Links one curriculum to several classes at once. Step 1 picks classes; step 2
 * reviews the impact. Classes already on another curriculum default to "Keep current";
 * "Switch" (wipes their skill progress) is opt-in per class.
 */
const LinkClassesDialog: React.FC<{
  curriculum: Curriculum;
  onClose: () => void;
  onLinked: (count: number) => void;
}> = ({ curriculum, onClose, onLinked }) => {
  const [classes, setClasses] = useState<Class[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [step, setStep] = useState<"select" | "review">("select");
  const [impacts, setImpacts] = useState<Record<string, ClassCurriculumImpact> | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<{ name: string; message: string }[]>([]);

  // Mounted only while open, so every open starts from a clean slate.
  useEffect(() => {
    listClasses(true)
      .then((all) =>
        setClasses(
          all
            .filter((c) => c.curriculum?.id !== curriculum.id)
            .sort((a, b) => a.name.localeCompare(b.name)),
        ),
      )
      .catch(() => setClasses([]));
  }, [curriculum.id]);

  const picked = useMemo(
    () => (classes ?? []).filter((c) => selected.has(c.id)),
    [classes, selected],
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allSelected = !!classes?.length && selected.size === classes.length;

  const goReview = async () => {
    setStep("review");
    setImpacts(null);
    setError(null);
    setFailures([]);
    setTyped("");
    try {
      const entries = await Promise.all(
        picked.map(async (c) => [c.id, await getClassCurriculumImpact(c.id)] as const),
      );
      setImpacts(Object.fromEntries(entries));
      // Classes on another curriculum default to "Keep current"; switching is opt-in.
      setChoices((prev) => ({
        ...Object.fromEntries(
          entries.filter(([, imp]) => imp.curriculumId).map(([id]) => [id, "keep" as Choice]),
        ),
        ...prev,
      }));
    } catch {
      setError("Failed to load what this change affects.");
    }
  };

  const fresh = picked.filter((c) => impacts && !impacts[c.id]?.curriculumId);
  const conflicts = picked.filter((c) => impacts?.[c.id]?.curriculumId);
  const switching = conflicts.filter((c) => choices[c.id] === "switch");
  const undecided = conflicts.filter((c) => !choices[c.id]);
  const toRun = [...fresh, ...switching];
  const progressAtRisk = switching.reduce(
    (sum, c) => sum + (impacts?.[c.id]?.progressCount ?? 0),
    0,
  );
  const needsTyping = progressAtRisk > 0;
  const canConfirm =
    !!impacts &&
    undecided.length === 0 &&
    toRun.length > 0 &&
    (!needsTyping || typed.trim().toUpperCase() === CONFIRM_WORD);

  const setAll = (choice: Choice) =>
    setChoices((prev) => ({
      ...prev,
      ...Object.fromEntries(conflicts.map((c) => [c.id, choice])),
    }));

  const handleConfirm = async () => {
    setSaving(true);
    setError(null);
    const failed: { name: string; message: string }[] = [];
    let ok = 0;
    // One at a time: each change is its own backend transaction.
    for (const c of toRun) {
      try {
        await setClassCurriculum(c.id, curriculum.id);
        ok++;
      } catch (e) {
        failed.push({
          name: c.name,
          message:
            (e as { response?: { data?: { message?: string } } })?.response?.data
              ?.message ?? "Failed",
        });
      }
    }
    setSaving(false);
    if (failed.length === 0) {
      onLinked(ok);
      return;
    }
    setFailures(failed);
    if (ok > 0) setError(`${ok} class(es) linked, ${failed.length} failed.`);
  };

  const enrolled = (id: string) => impacts?.[id]?.activeEnrollmentCount ?? 0;

  return (
    <AppDialog open onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogHeaderWithClose onClose={onClose}>
        Link classes to {curriculum.name}
      </DialogHeaderWithClose>
      <DialogContent>
        {step === "select" &&
          (!classes ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress size={24} />
            </Box>
          ) : classes.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 2 }}>
              No other classes.
            </Typography>
          ) : (
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={allSelected}
                      indeterminate={selected.size > 0 && !allSelected}
                      onChange={() =>
                        setSelected(
                          allSelected ? new Set() : new Set(classes.map((c) => c.id)),
                        )
                      }
                    />
                  </TableCell>
                  <TableCell>Class</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Curriculum</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {classes.map((c) => (
                  <TableRow
                    key={c.id}
                    hover
                    selected={selected.has(c.id)}
                    onClick={() => toggle(c.id)}
                    sx={{ cursor: "pointer" }}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox checked={selected.has(c.id)} />
                    </TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell>
                      {c.isActive ? (
                        <Typography variant="body2" color="success.main">
                          Active
                        </Typography>
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          Inactive
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.curriculum ? (
                        <Chip size="small" color="warning" variant="outlined" label={c.curriculum.name} />
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          None
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ))}

        {step === "review" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {!impacts && !error && (
              <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                <CircularProgress size={24} />
              </Box>
            )}

            {impacts && fresh.length > 0 && (
              <Alert severity="info">
                <strong>{fresh.length}</strong> class(es) have no curriculum yet and will be linked to{" "}
                <strong>{curriculum.name}</strong>:{" "}
                {fresh
                  .map((c) => (enrolled(c.id) ? `${c.name} (${enrolled(c.id)} enrolled)` : c.name))
                  .join(", ")}
                . Choose carefully — moving a class to a different curriculum later deletes its
                students' skill progress.
              </Alert>
            )}

            {impacts && conflicts.length > 0 && (
              <Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                  <Typography variant="subtitle2" sx={{ flex: 1 }}>
                    {conflicts.length} class(es) already use a different curriculum
                  </Typography>
                  <Button onClick={() => setAll("keep")}>
                    Keep all
                  </Button>
                  <Button color="error" onClick={() => setAll("switch")}>
                    Switch all to {curriculum.name}
                  </Button>
                </Box>
                <Alert severity="warning" sx={{ mb: 1 }}>
                  A class can follow only one curriculum. Choose for each class:
                  <br />
                  <strong>Keep current</strong> — nothing changes; the class stays on its current
                  curriculum and is <em>not</em> linked to {curriculum.name}.
                  <br />
                  <strong>Switch to {curriculum.name}</strong> — the class moves to{" "}
                  {curriculum.name} and its students' skill progress on the current curriculum is
                  permanently deleted.
                </Alert>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                          <TableCell>Class</TableCell>
                      <TableCell>Current curriculum</TableCell>
                      <TableCell>Deleted if switched</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {conflicts.map((c) => {
                      const imp = impacts[c.id];
                      return (
                        <TableRow key={c.id}>
                                <TableCell>{c.name}</TableCell>
                          <TableCell>{c.curriculum?.name ?? "—"}</TableCell>
                          <TableCell>
                            {imp.progressCount > 0
                              ? `${imp.progressCount} record(s), ${imp.studentsWithProgress} student(s)`
                              : "Nothing (no progress yet)"}
                          </TableCell>
                          <TableCell align="right">
                            <ToggleButtonGroup
                              exclusive
                              value={choices[c.id] ?? null}
                              onChange={(_, v: Choice | null) =>
                                v && setChoices((prev) => ({ ...prev, [c.id]: v }))
                              }
                            >
                              <ToggleButton value="keep">Keep current</ToggleButton>
                              <ToggleButton value="switch" color="error">
                                Switch to {curriculum.name}
                              </ToggleButton>
                            </ToggleButtonGroup>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>
            )}

            {impacts && switching.length > 0 && (
              <Alert severity="error">
                Switching {switching.length} class(es) permanently deletes their skill progress and
                history
                {progressAtRisk > 0 ? ` (${progressAtRisk} record(s) in total)` : ""}. Enrolled
                students start {curriculum.name} from zero. Earned badges and certificates are kept.
              </Alert>
            )}

            {needsTyping && (
              <TextField
                fullWidth
                label={`Type "${CONFIRM_WORD}" to confirm`}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}

            {impacts && toRun.length === 0 && undecided.length === 0 && (
              <Alert severity="info">
                Nothing to link — every selected class keeps its current curriculum. Choose
                "Switch to {curriculum.name}" on a class to move it.
              </Alert>
            )}

            {error && <Alert severity="error">{error}</Alert>}
            {failures.length > 0 && (
              <Alert severity="error">
                {failures.map((f) => (
                  <div key={f.name}>
                    <strong>{f.name}</strong>: {f.message}
                  </div>
                ))}
              </Alert>
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {step === "select" ? (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ flex: 1, pl: 1 }}>
              {selected.size > 0 && `${selected.size} selected`}
            </Typography>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" disabled={selected.size === 0} onClick={goReview}>
              Continue
            </Button>
          </>
        ) : failures.length > 0 ? (
          <Button variant="contained" onClick={() => onLinked(toRun.length - failures.length)}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={() => setStep("select")} disabled={saving} sx={{ mr: "auto" }}>
              Back
            </Button>
            <Button onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="contained"
              color={switching.length > 0 ? "error" : "primary"}
              onClick={handleConfirm}
              disabled={!canConfirm || saving}
              startIcon={saving ? <CircularProgress size={14} /> : undefined}
            >
              {switching.length > 0
                ? `Link ${toRun.length} class(es) — ${switching.length} switched, progress deleted`
                : `Link ${toRun.length} class(es)`}
            </Button>
          </>
        )}
      </DialogActions>
    </AppDialog>
  );
};

export default LinkClassesDialog;
