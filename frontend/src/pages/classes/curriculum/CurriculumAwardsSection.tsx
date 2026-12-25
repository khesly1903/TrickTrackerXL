import React, { useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  FormControlLabel,
  Paper,
  Switch,
  Tooltip,
  Typography,
} from "@mui/material";
import { Award, ChevronDown, Plus } from "lucide-react";
import type {
  BadgeDefinition,
  BadgeKind,
  BadgeScope,
  Curriculum,
} from "../../../api/types";
import BadgeMedal from "../../../components/badges/BadgeMedal";
import {
  byDifficulty,
  MAX_BADGE_DIFFICULTY,
} from "../../../components/badges/badgeUtils";

const SCOPE_LABELS: Record<BadgeScope, string> = {
  STAGE: "Per stage",
  CLASS: "Per class",
  GLOBAL: "Once",
  MONTH: "Every month",
};

const KIND_TITLE: Record<BadgeKind, string> = {
  CERTIFICATE: "Certificates",
  BADGE: "Badges",
};

interface Props {
  curriculum: Curriculum;
  badges: BadgeDefinition[] | null;
  canManage: boolean;
  onOpen: (badge: BadgeDefinition) => void;
  onCreate: (kind: BadgeKind) => void;
}

// Certificates by colour level (none last), badges by difficulty; inactive last.
const sortFor =
  (kind: BadgeKind) => (a: BadgeDefinition, b: BadgeDefinition) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (kind === "CERTIFICATE") {
      const la = a.colorLabel ? (a.colorLevel ?? 0) : 0;
      const lb = b.colorLabel ? (b.colorLevel ?? 0) : 0;
      if (!la !== !lb) return la ? -1 : 1;
      if (la !== lb) return la - lb;
    }
    return byDifficulty(a, b) || a.name.localeCompare(b.name);
  };

/**
 * Curriculum editor: the badges and certificates tied to this curriculum, and
 * optionally the "any curriculum" ones that apply here too.
 */
const CurriculumAwardsSection: React.FC<Props> = ({
  curriculum,
  badges,
  canManage,
  onOpen,
  onCreate,
}) => {
  const [open, setOpen] = useState(false);
  const [showGeneral, setShowGeneral] = useState(false);

  // Monthly (parent / instructor) badges never use a curriculum, so they don't belong here.
  const { linked, general } = useMemo(() => {
    const all = (badges ?? []).filter((b) => b.scope !== "MONTH");
    return {
      linked: all.filter((b) => b.curriculumId === curriculum.id),
      general: all.filter((b) => !b.curriculumId),
    };
  }, [badges, curriculum.id]);

  const counts = {
    CERTIFICATE: linked.filter((b) => b.kind === "CERTIFICATE").length,
    BADGE: linked.filter((b) => b.kind === "BADGE").length,
  };

  const group = (kind: BadgeKind) => {
    const own = linked.filter((b) => b.kind === kind).sort(sortFor(kind));
    const shared = showGeneral
      ? general.filter((b) => b.kind === kind).sort(sortFor(kind))
      : [];
    return { own, shared };
  };

  const row = (b: BadgeDefinition, isGeneral: boolean) => (
    <Box
      key={b.id}
      onClick={() => onOpen(b)}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        p: 1,
        pr: 1.5,
        borderRadius: "0.5rem",
        border: "1px solid",
        borderColor: "divider",
        borderStyle: isGeneral ? "dashed" : "solid",
        cursor: "pointer",
        opacity: b.isActive ? 1 : 0.55,
        transition: "border-color 0.15s, background-color 0.15s",
        "&:hover": { borderColor: "primary.main", bgcolor: "action.hover" },
      }}
    >
      <BadgeMedal
        icon={b.icon}
        color={b.color}
        kind={b.kind}
        shape={b.shape}
        imageData={b.imageData}
        shine={!!b.shine}
        size={34}
        muted={!b.isActive}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" fontWeight={700} noWrap>
          {b.name}
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.25 }}>
          <Chip size="small" variant="outlined" label={SCOPE_LABELS[b.scope]} />
          {b.colorLabel ? (
            <Chip
              size="small"
              variant="outlined"
              label={b.colorLabel}
              icon={
                <Box
                  sx={{
                    width: 9,
                    height: 9,
                    borderRadius: "50%",
                    bgcolor: b.color,
                    border: "1px solid rgba(0,0,0,0.3)",
                    ml: "0.45rem !important",
                  }}
                />
              }
            />
          ) : (
            b.difficulty > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`Difficulty ${b.difficulty}/${MAX_BADGE_DIFFICULTY}`}
              />
            )
          )}
          {isGeneral && (
            <Tooltip title="Not tied to a curriculum — applies to every curriculum, this one included">
              <Chip size="small" label="All curricula" />
            </Tooltip>
          )}
          {!b.isActive && <Chip size="small" label="Inactive" />}
        </Box>
      </Box>
      <Tooltip title="Times awarded">
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ whiteSpace: "nowrap" }}
        >
          {b.awardCount ?? 0}× awarded
        </Typography>
      </Tooltip>
    </Box>
  );

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: "0.75rem", mb: 2 }}>
      <Box
        sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}
      >
        <Box
          role="button"
          tabIndex={0}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen((v) => !v);
            }
          }}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flex: 1,
            minWidth: 0,
            cursor: "pointer",
            userSelect: "none",
          }}
        >
          <ChevronDown
            size={18}
            style={{
              transform: open ? "none" : "rotate(-90deg)",
              transition: "transform 0.2s",
              flexShrink: 0,
            }}
          />
          <Award size={18} />
          <Typography variant="subtitle1" fontWeight={800}>
            Badges & certificates
          </Typography>
          {badges && (
            <Typography variant="body2" color="text.secondary" noWrap>
              · {counts.CERTIFICATE} certificate
              {counts.CERTIFICATE !== 1 ? "s" : ""} · {counts.BADGE} badge
              {counts.BADGE !== 1 ? "s" : ""}
            </Typography>
          )}
        </Box>
        {open && general.length > 0 && (
          <FormControlLabel
            sx={{ mr: 0 }}
            control={
              <Switch
                checked={showGeneral}
                onChange={(e) => setShowGeneral(e.target.checked)}
              />
            }
            label={`Show default set for all curriculums (${general.length})`}
          />
        )}
      </Box>

      <Collapse in={open} unmountOnExit>
        <Box sx={{ pt: 1.5 }}>
          {!badges ? (
            <Typography variant="body2" color="text.secondary">
              Loading…
            </Typography>
          ) : (
            // One grid for both columns: header / own list / "every curriculum" list are
            // shared rows, so the two dividers line up. Narrow screens stack each kind.
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
                columnGap: 2,
                rowGap: { xs: 1, lg: 0 },
              }}
            >
              {(["CERTIFICATE", "BADGE"] as BadgeKind[]).map((kind, col) => {
                const { own, shared } = group(kind);
                const place = (rowNo: number) => ({
                  gridColumn: { lg: col + 1 },
                  gridRow: { lg: rowNo },
                  minWidth: 0,
                });
                return (
                  <React.Fragment key={kind}>
                    <Box
                      sx={{
                        ...place(1),
                        display: "flex",
                        alignItems: "center",
                        mb: 1,
                        mt: { xs: col ? 2 : 0, lg: 0 },
                      }}
                    >
                      <Typography
                        variant="body2"
                        fontWeight={700}
                        sx={{ flex: 1 }}
                      >
                        {KIND_TITLE[kind]}{" "}
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                        >
                          ({own.length})
                        </Typography>
                      </Typography>
                      {canManage && (
                        <Button
                          startIcon={<Plus size={14} />}
                          onClick={() => onCreate(kind)}
                        >
                          New
                        </Button>
                      )}
                    </Box>
                    <Box
                      sx={{
                        ...place(2),
                        display: "flex",
                        flexDirection: "column",
                        gap: 0.75,
                      }}
                    >
                      {own.map((b) => row(b, false))}
                      {own.length === 0 && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ py: 1 }}
                        >
                          None tied to this curriculum yet.
                        </Typography>
                      )}
                    </Box>
                    {showGeneral && (
                      <Box
                        sx={{
                          ...place(3),
                          display: "flex",
                          flexDirection: "column",
                          gap: 0.75,
                        }}
                      >
                        <Divider
                          textAlign="left"
                          sx={{
                            mt: 1.5,
                            mb: 0.25,
                            "&::before": { width: "0.75rem" },
                          }}
                        >
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            fontWeight={600}
                          >
                            For every curriculum ({shared.length})
                          </Typography>
                        </Divider>
                        {shared.map((b) => row(b, true))}
                        {shared.length === 0 && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ py: 0.5 }}
                          >
                            None.
                          </Typography>
                        )}
                      </Box>
                    )}
                  </React.Fragment>
                );
              })}
            </Box>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
};

export default CurriculumAwardsSection;
