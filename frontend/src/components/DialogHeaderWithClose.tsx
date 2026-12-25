import { DialogTitle, IconButton, Box } from '@mui/material';
import { X, ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  onClose: () => void;
  children: ReactNode;
  sx?: object;
  /** When provided, renders a back arrow before the title. */
  onBack?: () => void;
  /** When provided, renders truly centered between the title and the close X. */
  center?: ReactNode;
}

export default function DialogHeaderWithClose({ onClose, children, sx, onBack, center }: Props) {
  return (
    <DialogTitle
      sx={{
        display: 'grid',
        gridTemplateColumns: center ? 'auto 1fr auto' : 'auto 1fr',
        alignItems: 'center',
        gap: 1,
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        {onBack && (
          <IconButton size="small" onClick={onBack} sx={{ mr: 0.5 }}><ArrowLeft size={18} /></IconButton>
        )}
        {children}
      </Box>
      {center && (
        <Box sx={{ display: 'flex', justifyContent: 'center', minWidth: 0 }}>
          {center}
        </Box>
      )}
      <IconButton size="small" onClick={onClose} sx={{ justifySelf: 'end' }}><X size={18} /></IconButton>
    </DialogTitle>
  );
}
