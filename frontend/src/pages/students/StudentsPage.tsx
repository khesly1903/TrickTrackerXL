import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Card,
  Chip,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { KeyRound, Plus, Search, UsersRound } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import ArchivedToggle from '../../components/ArchivedToggle';
import StudentDialog from '../../components/people/StudentDialog';
import { listStudents } from '../../api/students.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { Student } from '../../api/types';
import { useToast } from '../../context/ToastContext';
import { ageFromDob, fullName, initials } from '../../utils/people';

export default function StudentsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [students, setStudents] = useState<Student[] | null>(null);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    // Small debounce so typing doesn't fire a request per key.
    const t = setTimeout(() => {
      listStudents({ search: search.trim() || undefined, includeArchived: showArchived })
        .then(setStudents)
        .catch((err) => showToast(apiErrorMessage(err, 'Could not load students.'), 'error'));
    }, 250);
    return () => clearTimeout(t);
  }, [search, showArchived, showToast]);

  return (
    <>
      <PageHeader
        title="Students"
        actions={
          <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setDialogOpen(true)}>
            New student
          </Button>
        }
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
        <TextField
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ maxWidth: { sm: 360 } }}
          fullWidth
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              ),
            },
          }}
        />
        <ArchivedToggle checked={showArchived} onChange={setShowArchived} />
      </Stack>

      {!students ? (
        <Loading />
      ) : students.length === 0 ? (
        <EmptyState
          icon={<UsersRound size={40} />}
          title={search ? 'No students match' : 'No students yet'}
          text={search ? undefined : 'Add your students, then enroll them in classes.'}
        />
      ) : (
        <Card>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>Age</TableCell>
                  <TableCell>Classes</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Guardian</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {students.map((s) => (
                  <TableRow
                    key={s.id}
                    hover
                    onClick={() => navigate(`/admin/students/${s.id}`)}
                    sx={{ cursor: 'pointer', opacity: s.isActive ? 1 : 0.55 }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light', fontSize: '0.8rem', fontWeight: 700 }}>
                          {initials(s)}
                        </Avatar>
                        <Typography fontWeight={600}>{fullName(s)}</Typography>
                        {s.login && (
                          <Tooltip title={`Portal login: ${s.login.username}`}>
                            <KeyRound size={14} color="#5B6675" />
                          </Tooltip>
                        )}
                        {!s.isActive && <Chip label="Archived" variant="outlined" />}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{ageFromDob(s.dob) ?? '—'}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {s.classes.length
                          ? s.classes.map((c) => <Chip key={c.id} label={c.name} variant="outlined" />)
                          : <Typography variant="body2" color="text.disabled">—</Typography>}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'text.secondary' }}>
                      {[s.guardianName, s.guardianPhone].filter(Boolean).join(' · ') || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <StudentDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(s) => {
          setDialogOpen(false);
          showToast('Student added.');
          navigate(`/admin/students/${s.id}`);
        }}
      />
    </>
  );
}
