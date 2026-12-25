import { useEffect, useState } from 'react';
import { Alert, Autocomplete, Button, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import AppDialog from '../AppDialog';
import { apiErrorMessage } from '../../api/axiosInstance';
import { enrollStudents } from '../../api/classes.api';
import { listStudents } from '../../api/students.api';
import type { ClassDetail, Student } from '../../api/types';
import { fullName } from '../../utils/people';

interface Props {
  open: boolean;
  cls: ClassDetail;
  onClose: () => void;
  onSaved: (cls: ClassDetail) => void;
}

export default function EnrollDialog({ open, cls, onClose, onSaved }: Props) {
  const [options, setOptions] = useState<Student[]>([]);
  const [selected, setSelected] = useState<Student[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    setError('');
    const enrolled = new Set(cls.students.map((s) => s.id));
    listStudents()
      .then((all) => setOptions(all.filter((s) => !enrolled.has(s.id))))
      .catch((err) => setError(apiErrorMessage(err)));
  }, [open, cls]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      onSaved(await enrollStudents(cls.id, selected.map((s) => s.id)));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add students to {cls.name}</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Autocomplete
          multiple
          options={options}
          value={selected}
          onChange={(_e, v) => setSelected(v)}
          getOptionLabel={(o) => fullName(o)}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          filterSelectedOptions
          disableCloseOnSelect
          noOptionsText="No other active students"
          renderInput={(params) => <TextField {...params} label="Students" placeholder="Search by name" autoFocus />}
          sx={{ mt: 1 }}
        />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          A student who was in this class before gets their skill progress back.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSave} disabled={saving || selected.length === 0}>
          {saving ? 'Adding…' : `Add ${selected.length || ''} student${selected.length === 1 ? '' : 's'}`}
        </Button>
      </DialogActions>
    </AppDialog>
  );
}
