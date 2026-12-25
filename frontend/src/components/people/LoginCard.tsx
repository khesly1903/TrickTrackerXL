import { useState } from 'react';
import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { KeyRound, UserRoundX } from 'lucide-react';
import LoginDialog, { type LoginKind } from './LoginDialog';
import { useConfirm } from '../../context/ConfirmContext';
import { formatDate } from '../../utils/people';

interface Props {
  kind: LoginKind;
  login: { identifier: string; lastLoginAt: string | null } | null;
  profileActive: boolean;
  suggestedIdentifier?: string;
  onCreate: (identifier: string, password: string) => Promise<void>;
  onReset: (password: string) => Promise<void>;
  onRemove: () => Promise<void>;
}

/** Portal login section on a student / instructor page. */
export default function LoginCard({ kind, login, profileActive, suggestedIdentifier, onCreate, onReset, onRemove }: Props) {
  const confirm = useConfirm();
  const [dialog, setDialog] = useState<'create' | 'reset' | null>(null);
  const portal = kind === 'student' ? 'student portal' : 'instructor portal';

  const handleRemove = async () => {
    const ok = await confirm({
      title: 'Remove portal login?',
      message: `They won't be able to sign in to the ${portal}. Their profile and history stay.`,
      confirmText: 'Remove login',
      color: 'error',
    });
    if (ok) await onRemove();
  };

  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Portal login
        </Typography>
        {login ? (
          <>
            <Box sx={{ mb: 2 }}>
              <Typography fontWeight={600}>{login.identifier}</Typography>
              <Typography variant="body2" color="text.secondary">
                {!profileActive
                  ? 'Disabled while archived'
                  : login.lastLoginAt
                    ? `Last signed in ${formatDate(login.lastLoginAt)}`
                    : 'Never signed in'}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" startIcon={<KeyRound size={16} />} onClick={() => setDialog('reset')}>
                New password
              </Button>
              <Button color="error" startIcon={<UserRoundX size={16} />} onClick={handleRemove}>
                Remove login
              </Button>
            </Stack>
          </>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              No login yet. Create one so they can use the {portal}.
            </Typography>
            <Button
              variant="contained"
              startIcon={<KeyRound size={16} />}
              onClick={() => setDialog('create')}
              disabled={!profileActive}
            >
              Create login
            </Button>
          </>
        )}
      </CardContent>
      <LoginDialog
        open={dialog !== null}
        kind={kind}
        existingIdentifier={dialog === 'reset' ? login?.identifier : undefined}
        suggestedIdentifier={suggestedIdentifier}
        onClose={() => setDialog(null)}
        onSubmit={(identifier, password) => (dialog === 'reset' ? onReset(password) : onCreate(identifier, password))}
      />
    </Card>
  );
}
