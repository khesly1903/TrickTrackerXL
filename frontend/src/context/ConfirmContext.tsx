import React, { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from '@mui/material';

// App-wide confirm dialog — use instead of window.confirm():
//   const confirm = useConfirm();
//   if (!(await confirm({ title: 'Move to Trash?', confirmText: 'Move to Trash' }))) return;
// Three-way choice (extra outlined button between Cancel and Confirm):
//   const choose = useConfirmChoice();
//   const pick = await choose({ title, confirmText: 'Approve', secondaryText: 'Record separately' });
//   // 'confirm' | 'secondary' | 'cancel'
// Same look as AppDialog's close confirmation.

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** Confirm button colour — 'error' for destructive actions. */
  color?: 'primary' | 'error' | 'warning';
  icon?: ReactNode;
  /** Optional third button (outlined); only reported by useConfirmChoice. */
  secondaryText?: string;
}

export type ConfirmChoice = 'confirm' | 'secondary' | 'cancel';
type ChoiceFn = (options: ConfirmOptions) => Promise<ConfirmChoice>;

const ConfirmContext = createContext<ChoiceFn>(async () => 'cancel');

export const useConfirm = () => {
  const choose = useContext(ConfirmContext);
  return useCallback(async (options: ConfirmOptions) => (await choose(options)) === 'confirm', [choose]);
};

export const useConfirmChoice = () => useContext(ConfirmContext);

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((v: ConfirmChoice) => void) | null>(null);

  const confirm = useCallback<ChoiceFn>((opts) => {
    resolver.current?.('cancel');
    setOptions(opts);
    setOpen(true);
    return new Promise<ConfirmChoice>((resolve) => { resolver.current = resolve; });
  }, []);

  const finish = (value: ConfirmChoice) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpen(false);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={open} onClose={() => finish('cancel')} maxWidth="xs" fullWidth
        TransitionProps={{ onExited: () => setOptions(null) }}
      >
        <DialogContent>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            {options?.icon && <Box sx={{ display: 'flex', mt: '0.15rem' }}>{options.icon}</Box>}
            <Box>
              <Typography fontWeight={700} sx={{ mb: 0.5 }}>{options?.title}</Typography>
              {options?.message && (
                <Typography variant="body2" color="text.secondary" component="div">{options.message}</Typography>
              )}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => finish('cancel')}>{options?.cancelText ?? 'Cancel'}</Button>
          {options?.secondaryText && (
            <Button variant="outlined" color={options.color ?? 'primary'} onClick={() => finish('secondary')}>{options.secondaryText}</Button>
          )}
          <Button variant="contained" color={options?.color ?? 'primary'} onClick={() => finish('confirm')} autoFocus>
            {options?.confirmText ?? 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </ConfirmContext.Provider>
  );
};
