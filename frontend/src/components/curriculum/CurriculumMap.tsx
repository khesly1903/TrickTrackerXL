import React, { useMemo } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import { Box, LinearProgress, Tooltip, Typography, alpha, useTheme } from '@mui/material';
import { Lock, Star } from 'lucide-react';
import type { Curriculum, MeasureUnit } from '../../api/types';
import { MEASURE_UNIT_SHORT, formatMeasure } from './measure';
import { computeSkillLocks, STATUS_LABELS, type SkillLock } from '../../utils/curriculumLocks';
import { STATUS_DOTS } from '../../pages/portal-shared/skillStatus';

const GOLD = '#C9A84C';
const NODE_W = 190;
const NODE_H = 64;
const HEADER_H = 46;
const PAD = 16;
const STAGE_GAP = 56;

type SkillNodeData = {
  name: string;
  isTrick: boolean;
  /** Undefined without a student (curriculum view). */
  status?: number;
  lock?: SkillLock;
  /** Progress mode with an onSkillClick handler. */
  clickable?: boolean;
  /** Measured items: unit, optional target and (progress mode) the student's best. */
  measure?: { unit: MeasureUnit; target: number | null; best?: number | null };
};

type StageNodeData = {
  title: string;
  subtitle?: string;
};

const statusColor = (status?: number) => STATUS_DOTS.find((d) => d.value === status)?.color;

// ─── Nodes ────────────────────────────────────────────────────────────────────

const SkillNode: React.FC<NodeProps<Node<SkillNodeData>>> = ({ data }) => {
  const theme = useTheme();
  const locked = !!data.lock?.locked;
  const color = statusColor(data.status);
  const border = locked ? theme.palette.divider : (color ?? (data.isTrick ? GOLD : theme.palette.primary.main));
  const m = data.measure;
  const progressMode = data.status !== undefined;
  // Progress: status, plus best (vs target) for measured items. Edit: the target / unit.
  const measureText = m
    ? progressMode
      ? `Best ${m.best != null ? m.best : '—'}${m.target != null ? ` / ${formatMeasure(m.target, m.unit)}` : ` ${MEASURE_UNIT_SHORT[m.unit]}`}`
      : m.target != null
        ? `Target ${formatMeasure(m.target, m.unit)}`
        : `Measured in ${MEASURE_UNIT_SHORT[m.unit]}`
    : null;
  const statusText = progressMode ? (data.status ? STATUS_LABELS[data.status] : null) : null;
  const secondLine = [statusText, measureText].filter(Boolean).join(' · ') || null;
  const targetPct =
    progressMode && m?.target ? Math.min(100, Math.round(((m.best ?? 0) / m.target) * 100)) : null;
  const tooltip = [
    data.status !== undefined ? (STATUS_LABELS[data.status] ?? '') : '',
    ...(data.lock?.reasons ?? []).map((r) => `🔒 ${r}`),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <Tooltip title={tooltip ? <span style={{ whiteSpace: 'pre-line' }}>{tooltip}</span> : ''} placement="top">
      <Box
        sx={{
          width: NODE_W,
          height: NODE_H,
          px: 1.25,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          borderRadius: '0.6rem',
          border: 2,
          borderColor: border,
          bgcolor: locked
            ? theme.palette.action.disabledBackground
            : color
              ? alpha(color, theme.palette.mode === 'dark' ? 0.25 : 0.14)
              : theme.palette.background.paper,
          opacity: locked ? 0.75 : 1,
          cursor: data.clickable ? 'pointer' : 'default',
          transition: 'box-shadow 0.15s',
          ...(data.clickable && { '&:hover': { boxShadow: 3 } }),
        }}
      >
        <Handle type="target" position={Position.Top} isConnectable={false} style={{ opacity: 0 }} />
        {locked ? (
          <Lock size={14} style={{ flexShrink: 0, opacity: 0.7 }} />
        ) : data.isTrick ? (
          <Star size={14} fill={GOLD} color={GOLD} style={{ flexShrink: 0 }} />
        ) : null}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="body2"
            fontWeight={600}
            sx={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: secondLine ? 1 : 2,
              WebkitBoxOrient: 'vertical',
              lineHeight: 1.25,
            }}
          >
            {data.name}
          </Typography>
          {secondLine && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', lineHeight: 1.3 }}>
              {secondLine}
            </Typography>
          )}
          {targetPct !== null && (
            <LinearProgress
              variant="determinate"
              value={targetPct}
              sx={{
                mt: 0.4,
                height: 4,
                borderRadius: 2,
                bgcolor: alpha(theme.palette.text.primary, 0.1),
                '& .MuiLinearProgress-bar': { bgcolor: targetPct >= 100 ? '#66bb6a' : '#ffa726' },
              }}
            />
          )}
        </Box>
        <Handle type="source" position={Position.Bottom} isConnectable={false} style={{ opacity: 0 }} />
      </Box>
    </Tooltip>
  );
};

const StageNode: React.FC<NodeProps<Node<StageNodeData>>> = ({ data, width, height }) => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        width,
        height,
        borderRadius: '0.9rem',
        border: 1,
        borderColor: 'divider',
        bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.04),
        px: 2,
        pt: 1,
      }}
    >
      {/* Stage → next stage link (visual only). */}
      <Handle type="target" position={Position.Top} isConnectable={false} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Bottom} isConnectable={false} style={{ opacity: 0 }} />
      <Typography variant="subtitle2" fontWeight={800} noWrap>
        {data.title}
      </Typography>
      {data.subtitle && (
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
          {data.subtitle}
        </Typography>
      )}
    </Box>
  );
};

const NODE_TYPES = { skill: SkillNode, stage: StageNode };

// ─── Layout ───────────────────────────────────────────────────────────────────

function buildGraph(
  curriculum: Curriculum,
  statusBySkillId: Map<string, number> | undefined,
  bestBySkillId?: Map<string, number>,
  clickable = false,
) {
  const locks = statusBySkillId
    ? computeSkillLocks(curriculum.stages, statusBySkillId, curriculum.lockMode)
    : undefined;
  const stageOfSkill = new Map(
    curriculum.stages.flatMap((st) => (st.skills ?? []).map((sk) => [sk.id, st.id] as const)),
  );

  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const stageBoxes: { id: string; width: number; height: number }[] = [];

  curriculum.stages.forEach((stage, idx) => {
    const skills = stage.skills ?? [];
    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: 'TB', nodesep: 18, ranksep: 34, marginx: 0, marginy: 0 });
    g.setDefaultEdgeLabel(() => ({}));
    skills.forEach((sk) => g.setNode(sk.id, { width: NODE_W, height: NODE_H }));
    skills.forEach((sk) =>
      (sk.prerequisites ?? []).forEach((p) => {
        if (stageOfSkill.get(p.requiresSkillId) === stage.id) g.setEdge(p.requiresSkillId, sk.id);
      }),
    );
    dagre.layout(g);
    const innerW = Math.max(NODE_W, g.graph().width ?? 0);
    const innerH = skills.length ? (g.graph().height ?? NODE_H) : 24;
    const width = innerW + PAD * 2;
    const height = innerH + HEADER_H + PAD * 2;

    let subtitle: string | undefined;
    if (statusBySkillId && skills.length) {
      const mastered = skills.filter((sk) => (statusBySkillId.get(sk.id) ?? 0) >= 3).length;
      subtitle = `${mastered}/${skills.length} mastered · ${Math.round((mastered / skills.length) * 100)}%`;
    } else if (idx > 0 && stage.unlockPercent > 0) {
      subtitle = `Unlocks at ${stage.unlockPercent}% of ${curriculum.stages[idx - 1].name}`;
    }

    stageBoxes.push({ id: `stage-${stage.id}`, width, height });
    nodes.push({
      id: `stage-${stage.id}`,
      type: 'stage',
      position: { x: 0, y: 0 }, // set below, once every stage is measured
      width,
      height,
      data: { title: stage.name, subtitle },
      selectable: false,
      draggable: false,
      zIndex: 0,
    });
    skills.forEach((sk) => {
      const pos = g.node(sk.id);
      nodes.push({
        id: sk.id,
        type: 'skill',
        parentId: `stage-${stage.id}`,
        extent: 'parent',
        position: { x: PAD + pos.x - NODE_W / 2 + (innerW - (g.graph().width ?? innerW)) / 2, y: HEADER_H + PAD + pos.y - NODE_H / 2 },
        width: NODE_W,
        height: NODE_H,
        data: {
          name: sk.name,
          isTrick: sk.type === 'TRICK',
          status: statusBySkillId ? (statusBySkillId.get(sk.id) ?? 0) : undefined,
          lock: locks?.get(sk.id),
          clickable,
          measure: sk.measureUnit
            ? { unit: sk.measureUnit, target: sk.targetValue ?? null, best: bestBySkillId?.get(sk.id) ?? null }
            : undefined,
        } satisfies SkillNodeData,
        draggable: false,
        zIndex: 2,
      });
      (sk.prerequisites ?? []).forEach((p) => {
        const met = statusBySkillId ? (statusBySkillId.get(p.requiresSkillId) ?? 0) >= p.requiredStatus : true;
        edges.push({
          id: p.id,
          source: p.requiresSkillId,
          target: sk.id,
          zIndex: 1,
          animated: !!statusBySkillId && !met,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
          style: { strokeWidth: 2, strokeDasharray: p.requiredStatus < 3 ? '6 4' : undefined },
          data: { requiredStatus: p.requiredStatus },
        });
      });
    });
  });

  // One column, in stage order, centered; each stage points to the next.
  const columnW = Math.max(0, ...stageBoxes.map((b) => b.width));
  let y = 0;
  stageBoxes.forEach((b, i) => {
    const node = nodes.find((n) => n.id === b.id)!;
    node.position = { x: (columnW - b.width) / 2, y };
    y += b.height + STAGE_GAP;
    const next = stageBoxes[i + 1];
    if (next) {
      const unlock = curriculum.stages[i + 1].unlockPercent;
      edges.push({
        id: `stage-link-${b.id}`,
        source: b.id,
        target: next.id,
        type: 'straight',
        zIndex: 0,
        selectable: false,
        focusable: false,
        label: unlock > 0 ? `unlocks at ${unlock}%` : undefined,
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        style: { strokeWidth: 3, opacity: 0.45 },
      });
    }
  });

  return { nodes, edges };
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  curriculum: Curriculum;
  /** Progress mode: one student's statuses (colors nodes, computes locks). */
  statusBySkillId?: Map<string, number>;
  /** Progress mode: click an item (curriculum skill id + click position) to edit it. */
  onSkillClick?: (curriculumSkillId: string, at: { top: number; left: number }) => void;
  /** Progress mode: the student's best recorded value per measured item. */
  bestBySkillId?: Map<string, number>;
  height?: number | string;
}

const CurriculumMap: React.FC<Props> = ({
  curriculum,
  statusBySkillId,
  bestBySkillId,
  onSkillClick,
  height = 480,
}) => {
  const theme = useTheme();
  const { nodes, edges } = useMemo(
    () => buildGraph(curriculum, statusBySkillId, bestBySkillId, !!onSkillClick),
    [curriculum, statusBySkillId, bestBySkillId, onSkillClick],
  );
  const firstStageId = curriculum.stages[0] ? `stage-${curriculum.stages[0].id}` : undefined;
  // Whole-curriculum progress for the header (progress mode only).
  const overall = useMemo(() => {
    if (!statusBySkillId) return null;
    const ids = curriculum.stages.flatMap((st) => (st.skills ?? []).map((sk) => sk.id));
    const mastered = ids.filter((id) => (statusBySkillId.get(id) ?? 0) >= 3).length;
    return { mastered, total: ids.length, pct: ids.length ? Math.round((mastered / ids.length) * 100) : 0 };
  }, [curriculum, statusBySkillId]);

  if (curriculum.stages.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No stages yet.
      </Typography>
    );
  }

  return (
    <Box>
      {overall && overall.total > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
          <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: 'nowrap' }}>
            {overall.mastered}/{overall.total} mastered · {overall.pct}%
          </Typography>
          <LinearProgress
            variant="determinate"
            value={overall.pct}
            sx={{ flex: 1, height: 8, borderRadius: 4, '& .MuiLinearProgress-bar': { bgcolor: '#66bb6a' } }}
          />
        </Box>
      )}
      <Box sx={{ height, border: 1, borderColor: 'divider', borderRadius: '0.75rem', overflow: 'hidden' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          colorMode={theme.palette.mode}
          fitView
          // Open on the first stage at a readable zoom instead of shrinking the whole column.
          fitViewOptions={{
            padding: 0.15,
            maxZoom: 1,
            minZoom: 0.6,
            nodes: firstStageId ? [{ id: firstStageId }] : undefined,
          }}
          panOnScroll
          minZoom={0.2}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          deleteKeyCode={null}
          onNodeClick={
            onSkillClick
              ? (evt, node) => node.type === 'skill' && onSkillClick(node.id, { top: evt.clientY, left: evt.clientX })
              : undefined
          }
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 1, alignItems: 'center' }}>
        {statusBySkillId &&
          STATUS_DOTS.map((d) => (
            <Box key={d.value} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: d.color }} />
              <Typography variant="caption">{d.label}</Typography>
            </Box>
          ))}
        <Typography variant="caption" color="text.secondary">
          Each item needs the one above it Mastered
          {statusBySkillId && curriculum.lockMode !== 'OFF' && ' · 🔒 locked'}
          {onSkillClick && ' · Click an item to update it'}
        </Typography>
      </Box>

    </Box>
  );
};

export default CurriculumMap;
