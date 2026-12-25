import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Copy, RefreshCw } from 'lucide-react';
import AppDialog from '../AppDialog';
import { apiErrorMessage } from '../../api/axiosInstance';
import { generatePassword } from '../../utils/people';
import { useToast } from '../../context/ToastContext';

export type LoginKind = 'student' | 'instructor';

interface Props {
  open: boolean;
  kind: LoginKind;
  /** Set when resetting the password of an existing login. */
  existingIdentifier?: string;
  suggestedIdentifier?: string;
  onClose: () => void;
  onSubmit: (identifier: string, password: string) => Promise<void>;
}

/**
 * Create a portal login or set a new password. The admin hands the credentials
 * over, so they're shown once at the end with a copy button.
 */
export default function LoginDialog({ open, kind, existingIdentifier, suggestedIdentifier, onClose, onSubmit }: Props) {
  const { showToast } = useToast();
  const isReset = !!existingIdentifier;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ identifier: string; password: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setIdentifier(existingIdentifier ?? suggestedIdentifier ?? '');
    setPassword(generatePassword());
    setError('');
    setDone(null);
  }, [open, existingIdentifier, suggestedIdentifier]);

  const label = kind === 'student' ? 'Username' : 'Email';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit(identifier.trim(), password);
      setDone({ identifier: identifier.trim().toLowerCase(), password });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!done) return;
    try {
      await navigator.clipboard.writeText(`${label}: ${done.identifier}\nPassword: ${done.password}`);
      showToast('Copied.');
    } catch {
      showToast('Could not copy. Select the text instead.', 'error');
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="xs" fullWidth closeOnBackdrop={!!done}>
      {done ? (
        <>
          <DialogTitle>{isReset ? 'Password changed' : 'Login created'}</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Share these with the {kind}. The password won't be shown again.
            </Typography>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover', fontFamily: 'monospace', fontSize: '0.95rem' }}>
              <div>
                {label}: <b>{done.identifier}</b>
              </div>
              <div>
                Password: <b>{done.password}</b>
              </div>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button startIcon={<Copy size={16} />} onClick={copy}>
              Copy
            </Button>
            <Button variant="contained" onClick={onClose}>
              Done
            </Button>
          </DialogActions>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <DialogTitle>{isReset ? 'Set a new password' : `Create ${kind} login`}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label={label}
                type={kind === 'instructor' ? 'email' : 'text'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={isReset}
                helperText={kind === 'student' && !isReset ? 'Letters, numbers, dot, underscore or dash.' : undefined}
                required
                fullWidth
                autoFocus={!isReset}
              />
              <TextField
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                helperText="At least 8 characters, with a letter and a number."
                required
                fullWidth
                slotProps={{
                  input: {
                    sx: { fontFamily: 'monospace' },
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title="Generate another">
                          <IconButton edge="end" onClick={() => setPassword(generatePassword())}>
                            <RefreshCw size={16} />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }}
              />
              {isReset && (
                <Typography variant="caption" color="text.secondary">
                  The {kind} will be signed out on every device.
                </Typography>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving…' : isReset ? 'Set password' : 'Create login'}
            </Button>
          </DialogActions>
        </form>
      )}
    </AppDialog>
  );
}
