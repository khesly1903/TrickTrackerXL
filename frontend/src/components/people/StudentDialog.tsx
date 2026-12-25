import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import AppDialog from '../AppDialog';
import { apiErrorMessage } from '../../api/axiosInstance';
import { createStudent, updateStudent } from '../../api/students.api';
import type { Student } from '../../api/types';
import { orNull } from '../../utils/people';

const EMPTY = { name: '', surname: '', dob: '', phone: '', email: '', guardianName: '', guardianPhone: '', notes: '' };

interface Props {
  open: boolean;
  student?: Student | null;
  onClose: () => void;
  onSaved: (student: Student) => void;
}

export default function StudentDialog({ open, student, onClose, onSaved }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      student
        ? {
            name: student.name,
            surname: student.surname,
            dob: student.dob?.slice(0, 10) ?? '',
            phone: student.phone ?? '',
            email: student.email ?? '',
            guardianName: student.guardianName ?? '',
            guardianPhone: student.guardianPhone ?? '',
            notes: student.notes ?? '',
          }
        : EMPTY,
    );
  }, [open, student]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const data = {
      name: form.name.trim(),
      surname: form.surname.trim(),
      dob: form.dob || null,
      phone: orNull(form.phone),
      email: orNull(form.email),
      guardianName: orNull(form.guardianName),
      guardianPhone: orNull(form.guardianPhone),
      notes: orNull(form.notes),
    };
    try {
      onSaved(student ? await updateStudent(student.id, data) : await createStudent(data));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{student ? 'Edit student' : 'New student'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="First name" value={form.name} onChange={set('name')} required fullWidth autoFocus />
              <TextField label="Last name" value={form.surname} onChange={set('surname')} required fullWidth />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Date of birth"
                type="date"
                value={form.dob}
                onChange={set('dob')}
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField label="Phone" value={form.phone} onChange={set('phone')} fullWidth />
            </Stack>
            <TextField label="Email" type="email" value={form.email} onChange={set('email')} fullWidth />
            <Typography variant="overline" color="text.secondary" sx={{ pt: 1 }}>
              Parent / guardian
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: '0 !important' }}>
              <TextField label="Name" value={form.guardianName} onChange={set('guardianName')} fullWidth />
              <TextField label="Phone" value={form.guardianPhone} onChange={set('guardianPhone')} fullWidth />
            </Stack>
            <TextField label="Notes" value={form.notes} onChange={set('notes')} multiline minRows={2} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : student ? 'Save' : 'Add student'}
          </Button>
        </DialogActions>
      </form>
    </AppDialog>
  );
}
