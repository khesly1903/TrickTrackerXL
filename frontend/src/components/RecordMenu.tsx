import { useState } from 'react';
import { IconButton, ListItemIcon, Menu, MenuItem } from '@mui/material';
import { Archive, ArchiveRestore, EllipsisVertical, Trash2 } from 'lucide-react';
import { useConfirm } from '../context/ConfirmContext';

interface Props {
  /** e.g. "class", "student" */
  noun: string;
  isActive: boolean;
  archiveHint: string;
  onArchiveChange: (isActive: boolean) => Promise<void>;
  onDelete: () => Promise<void>;
}

/** ⋮ menu with Archive / Restore / Delete for a record page. */
export default function RecordMenu({ noun, isActive, archiveHint, onArchiveChange, onDelete }: Props) {
  const confirm = useConfirm();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const archive = async () => {
    setAnchor(null);
    if (isActive) {
      const ok = await confirm({ title: `Archive this ${noun}?`, message: archiveHint, confirmText: 'Archive', color: 'warning' });
      if (!ok) return;
    }
    await onArchiveChange(!isActive);
  };

  const remove = async () => {
    setAnchor(null);
    const ok = await confirm({
      title: `Delete this ${noun}?`,
      message: `This can't be undone. Only possible for a ${noun} with no history; otherwise archive it.`,
      confirmText: 'Delete',
      color: 'error',
    });
    if (ok) await onDelete();
  };

  return (
    <>
      <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="More actions">
        <EllipsisVertical size={20} />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={archive}>
          <ListItemIcon>{isActive ? <Archive size={16} /> : <ArchiveRestore size={16} />}</ListItemIcon>
          {isActive ? 'Archive' : 'Restore'}
        </MenuItem>
        <MenuItem onClick={remove} sx={{ color: 'error.main' }}>
          <ListItemIcon sx={{ color: 'inherit' }}>
            <Trash2 size={16} />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
    </>
  );
}
