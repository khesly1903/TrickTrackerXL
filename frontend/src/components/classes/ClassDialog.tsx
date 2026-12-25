import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Autocomplete, Button, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material';
import AppDialog from '../AppDialog';
import { apiErrorMessage } from '../../api/axiosInstance';
import { createClass, updateClass } from '../../api/classes.api';
import { listInstructors } from '../../api/instructors.api';
import type { ClassDetail, Instructor, PersonRef } from '../../api/types';
import { fullName, orNull } from '../../utils/people';

interface Props {
  open: boolean;
  cls?: ClassDetail | null;
  onClose: () => void;
  onSaved: (cls: ClassDetail) => void;
}

export default function ClassDialog({ open, cls, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [level, setLevel] = useState('');
  const [schedule, setSchedule] = useState('');
  const [instructors, setInstructors] = useState<PersonRef[]>([]);
  const [options, setOptions] = useState<Instructor[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(cls?.name ?? '');
    setLevel(cls?.levelNumber?.toString() ?? '');
    setSchedule(cls?.scheduleText ?? '');
    setInstructors(cls?.instructors ?? []);
    listInstructors()
      .then(setOptions)
      .catch(() => setOptions([]));
  }, [open, cls]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const data = {
      name: name.trim(),
      levelNumber: level === '' ? null : Number(level),
      scheduleText: orNull(schedule),
      instructorIds: instructors.map((i) => i.id),
    };
    try {
      onSaved(cls ? await updateClass(cls.id, data) : await createClass(data));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{cls ? 'Edit class' : 'New class'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="Class name" value={name} onChange={(e) => setName(e.target.value)} required fullWidth autoFocus />
              <TextField
                label="Level"
                type="number"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                sx={{ width: { sm: 140 } }}
                slotProps={{ htmlInput: { min: 0, max: 99 } }}
              />
            </Stack>
            <TextField
              label="Schedule"
              placeholder="e.g. Mon & Wed 17:00"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              fullWidth
            />
            <Autocomplete
              multiple
              options={options}
              value={instructors}
              onChange={(_e, v) => setInstructors(v)}
              getOptionLabel={(o) => fullName(o)}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              filterSelectedOptions
              renderInput={(params) => <TextField {...params} label="Instructors" />}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : cls ? 'Save' : 'Create class'}
          </Button>
        </DialogActions>
      </form>
    </AppDialog>
  );
}
