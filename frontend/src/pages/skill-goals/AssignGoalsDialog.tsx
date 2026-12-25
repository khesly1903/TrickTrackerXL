import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  FormControlLabel,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Search, Star } from 'lucide-react';
import AppDialog from '../../components/AppDialog';
import DialogHeaderWithClose from '../../components/DialogHeaderWithClose';
import ScrollableDialogContent from '../../components/ScrollableDialogContent';
import { GOLD, goalStatus } from './goalStatus';

export interface AssignableItem {
  id: string;
  name: string;
  type: 'SKILL' | 'TRICK';
  stageName: string;
  // Omitted for class-wide assignment (no single student's status).
  status?: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: AssignableItem[];
  // Already goals this month — shown ticked and locked.
  assignedIds: Set<string>;
  onAssign: (ids: string[]) => Promise<void>;
}

const AssignGoalsDialog: React.FC<Props> = ({ open, onClose, title, subtitle, items, assignedIds, onAssign }) => {
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'all' | 'SKILL' | 'TRICK'>('all');
  const [showMastered, setShowMastered] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setType('all');
    setShowMastered(false);
    setSelected(new Set());
  }, [open]);

  const hasStatus = items.some((i) => i.status !== undefined);
  const groups = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    const map = new Map<string, AssignableItem[]>();
    for (const it of items) {
      if (type !== 'all' && it.type !== type) continue;
      if (!showMastered && it.status === 3 && !assignedIds.has(it.id)) continue;
      if (q && !it.name.toLocaleLowerCase().includes(q)) continue;
      const list = map.get(it.stageName) ?? [];
      list.push(it);
      map.set(it.stageName, list);
    }
    return [...map.entries()];
  }, [items, search, type, showMastered, assignedIds]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    setSaving(true);
    try {
      await onAssign([...selected]);
      onClose();
    } catch {
      // The caller reports the error; keep the dialog open to retry.
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogHeaderWithClose onClose={onClose}>
        {title}
        {subtitle && (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </DialogHeaderWithClose>
      <ScrollableDialogContent sx={{ pt: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 1 }}>
          <TextField
            fullWidth
            autoFocus
            placeholder="Search skills and tricks..."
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
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
            <ToggleButtonGroup exclusive value={type} onChange={(_, v) => v && setType(v)}>
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="SKILL">Skills</ToggleButton>
              <ToggleButton value="TRICK">Tricks</ToggleButton>
            </ToggleButtonGroup>
            {hasStatus && (
              <FormControlLabel
                control={<Switch checked={showMastered} onChange={(e) => setShowMastered(e.target.checked)} />}
                label={<Typography variant="body2">Show mastered</Typography>}
              />
            )}
          </Box>
        </Box>
        {groups.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            Nothing to assign here.
          </Typography>
        ) : (
          <List disablePadding dense>
            {groups.map(([stage, list]) => (
              <React.Fragment key={stage}>
                <ListSubheader disableSticky sx={{ px: 1, lineHeight: 2.5, fontWeight: 700, bgcolor: 'transparent' }}>
                  {stage}
                </ListSubheader>
                {list.map((it) => {
                  const locked = assignedIds.has(it.id);
                  // Unassessed (0) shows no status.
                  const st = it.status ? goalStatus(it.status) : null;
                  return (
                    <ListItemButton
                      key={it.id}
                      disabled={locked}
                      onClick={() => toggle(it.id)}
                      sx={{ borderRadius: 1 }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <Checkbox edge="start" checked={locked || selected.has(it.id)} tabIndex={-1} disableRipple />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            {it.type === 'TRICK' && <Star size={13} fill={GOLD} color={GOLD} />}
                            {it.name}
                          </Box>
                        }
                        secondary={locked ? 'Already a goal this month' : undefined}
                      />
                      {st && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: st.color }} />
                          <Typography variant="caption" color="text.secondary">
                            {st.label}
                          </Typography>
                        </Box>
                      )}
                    </ListItemButton>
                  );
                })}
              </React.Fragment>
            ))}
          </List>
        )}
      </ScrollableDialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
          {selected.size} selected
        </Typography>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={selected.size === 0 || saving}
          onClick={submit}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Assign{selected.size > 0 ? ` (${selected.size})` : ''}
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

export default AssignGoalsDialog;
