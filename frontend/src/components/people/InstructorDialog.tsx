import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import AppDialog from '../AppDialog';
import { apiErrorMessage } from '../../api/axiosInstance';
import { createInstructor, updateInstructor } from '../../api/instructors.api';
import type { Instructor } from '../../api/types';
import { orNull } from '../../utils/people';

const EMPTY = { name: '', surname: '', phone: '', email: '' };

interface Props {
  open: boolean;
  instructor?: Instructor | null;
  onClose: () => void;
  onSaved: (instructor: Instructor) => void;
}

export default function InstructorDialog({ open, instructor, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      instructor
        ? { name: instructor.name, surname: instructor.surname, phone: instructor.phone ?? '', email: instructor.email ?? '' }
        : EMPTY,
    );
  }, [open, instructor]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const data = { name: form.name.trim(), surname: form.surname.trim(), phone: orNull(form.phone), email: orNull(form.email) };
    try {
      onSaved(instructor ? await updateInstructor(instructor.id, data) : await createInstructor(data));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{instructor ? 'Edit instructor' : 'New instructor'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="First name" value={form.name} onChange={set('name')} required fullWidth autoFocus />
              <TextField label="Last name" value={form.surname} onChange={set('surname')} required fullWidth />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="Email" type="email" value={form.email} onChange={set('email')} fullWidth />
              <TextField label="Phone" value={form.phone} onChange={set('phone')} fullWidth />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : instructor ? 'Save' : 'Add instructor'}
          </Button>
        </DialogActions>
      </form>
    </AppDialog>
  );
}
