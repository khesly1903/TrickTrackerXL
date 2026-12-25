import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Snackbar,
  Typography,
  type DialogProps,
} from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { useDialogCloseBehavior } from '../utils/dialogCloseBehavior';

// App-wide Dialog: use this instead of MUI's <Dialog> for every dialog.
// An outside (backdrop) click doesn't close it: the first click shakes it and shows
// a hint, a second click within 5 s asks whether to close and lose unsaved changes.
// Esc, the ✕ button and Cancel still close as usual. Settings → Appearance can
// switch a device to "Close directly" (plain MUI behaviour).

const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-0.5rem); }
  40% { transform: translateX(0.5rem); }
  60% { transform: translateX(-0.3rem); }
  80% { transform: translateX(0.3rem); }
`;

const SECOND_CLICK_MS = 5000;

export interface AppDialogProps extends DialogProps {
  /** Close straight away on an outside click (read-only dialogs). */
  closeOnBackdrop?: boolean;
}

const AppDialog = React.forwardRef<HTMLDivElement, AppDialogProps>(function AppDialog(
  { closeOnBackdrop, onClose, sx, open, ...rest },
  ref,
) {
  const behavior = useDialogCloseBehavior();
  const [shaking, setShaking] = useState(false);
  const [hint, setHint] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const lastBackdropClick = useRef(0);
  const pendingEvent = useRef<object>({});

  // A reopened dialog starts over at the shake + hint step.
  useEffect(() => {
    if (!open) lastBackdropClick.current = 0;
  }, [open]);

  const shakeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(shakeTimer.current), []);

  const handleClose: DialogProps['onClose'] = (event, reason) => {
    if (reason !== 'backdropClick' || closeOnBackdrop || behavior === 'direct' || !onClose) {
      onClose?.(event, reason);
      return;
    }
    const now = Date.now();
    if (now - lastBackdropClick.current <= SECOND_CLICK_MS) {
      lastBackdropClick.current = 0;
      pendingEvent.current = event;
      setHint(false);
      setConfirmOpen(true);
      return;
    }
    lastBackdropClick.current = now;
    setShaking(true);
    clearTimeout(shakeTimer.current);
    shakeTimer.current = setTimeout(() => setShaking(false), 400);
    setHint(true);
  };

  return (
    <>
      <Dialog
        ref={ref}
        open={open}
        onClose={handleClose}
        sx={[
          // The global scrollbar is thin and pale — easy to miss in a long dialog, so
          // scrollable dialog areas get a wider, always-visible one.
          (theme) => ({
            '& .MuiDialogContent-root, & .MuiDialog-paper': {
              scrollbarWidth: 'auto',
              scrollbarColor: `${theme.palette.text.disabled} ${theme.palette.action.hover}`,
              '&::-webkit-scrollbar': { width: '10px', height: '10px' },
              '&::-webkit-scrollbar-track': { background: theme.palette.action.hover, borderRadius: '5px' },
              '&::-webkit-scrollbar-thumb': {
                backgroundColor: theme.palette.text.disabled,
                borderRadius: '5px',
                border: `2px solid transparent`,
                backgroundClip: 'padding-box',
              },
              '&::-webkit-scrollbar-thumb:hover': { backgroundColor: theme.palette.text.secondary },
            },
          }),
          shaking && { '& .MuiDialog-paper': { animation: `${shake} 0.4s ease-in-out` } },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
        {...rest}
      />
      <Snackbar
        open={open && hint}
        autoHideDuration={SECOND_CLICK_MS}
        onClose={(_e, reason) => reason !== 'clickaway' && setHint(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        message="To close, use ✕ or Cancel"
      />
      <Dialog open={open && confirmOpen} onClose={() => setConfirmOpen(false)} maxWidth="xs" fullWidth>
        <DialogContent>
          <Typography fontWeight={700} sx={{ mb: 0.5 }}>
            Close this window?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Any unsaved changes will be lost.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setConfirmOpen(false)}>
            Keep editing
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              setConfirmOpen(false);
              onClose?.(pendingEvent.current, 'backdropClick');
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
});

export default AppDialog;
