import { useState, type FormEvent } from 'react';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { apiErrorMessage } from '../api/axiosInstance';
import { ROLE_HOME } from '../utils/roles';

const browserTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

export default function SignupPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ academyName: '', firstName: '', lastName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ ...form, timezone: browserTimezone() });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not create the academy.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Create your academy" subtitle="You'll be its admin. Coaches and students are added later.">
      <form onSubmit={handleSubmit}>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Academy name" value={form.academyName} onChange={set('academyName')} autoFocus required fullWidth />
          <Stack direction="row" spacing={1.5}>
            <TextField label="First name" value={form.firstName} onChange={set('firstName')} autoComplete="given-name" required fullWidth />
            <TextField label="Last name" value={form.lastName} onChange={set('lastName')} autoComplete="family-name" required fullWidth />
          </Stack>
          <TextField label="Email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required fullWidth />
          <TextField
            label="Password"
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            helperText="At least 8 characters, with a letter and a number."
            required
            fullWidth
          />
          <Button type="submit" variant="contained" size="large" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create academy'}
          </Button>
          <Typography variant="body2" color="text.secondary" textAlign="center">
            Already have an account?{' '}
            <Link component={RouterLink} to="/login" fontWeight={600}>
              Sign in
            </Link>
          </Typography>
        </Stack>
      </form>
    </AuthShell>
  );
}
