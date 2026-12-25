import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Card,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { KeyRound, Plus, UserRoundCog } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import ArchivedToggle from '../../components/ArchivedToggle';
import InstructorDialog from '../../components/people/InstructorDialog';
import { listInstructors } from '../../api/instructors.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { Instructor } from '../../api/types';
import { useToast } from '../../context/ToastContext';
import { fullName, initials } from '../../utils/people';

export default function InstructorsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [instructors, setInstructors] = useState<Instructor[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    listInstructors(showArchived)
      .then(setInstructors)
      .catch((err) => showToast(apiErrorMessage(err, 'Could not load instructors.'), 'error'));
  }, [showArchived, showToast]);

  return (
    <>
      <PageHeader
        title="Instructors"
        actions={
          <Stack direction="row" spacing={2} alignItems="center">
            <ArchivedToggle checked={showArchived} onChange={setShowArchived} />
            <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setDialogOpen(true)}>
              New instructor
            </Button>
          </Stack>
        }
      />

      {!instructors ? (
        <Loading />
      ) : instructors.length === 0 ? (
        <EmptyState
          icon={<UserRoundCog size={40} />}
          title="No instructors yet"
          text="Add your coaches, give them a login, and assign them to classes."
        />
      ) : (
        <Card>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Classes</TableCell>
                  <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Contact</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {instructors.map((i) => (
                  <TableRow
                    key={i.id}
                    hover
                    onClick={() => navigate(`/admin/instructors/${i.id}`)}
                    sx={{ cursor: 'pointer', opacity: i.isActive ? 1 : 0.55 }}
                  >
                    <TableCell>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.8rem', fontWeight: 700 }}>
                          {initials(i)}
                        </Avatar>
                        <Typography fontWeight={600}>{fullName(i)}</Typography>
                        {i.login && (
                          <Tooltip title={`Portal login: ${i.login.email}`}>
                            <KeyRound size={14} color="#5B6675" />
                          </Tooltip>
                        )}
                        {!i.isActive && <Chip label="Archived" variant="outlined" />}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {i.classes.length
                          ? i.classes.map((c) => <Chip key={c.id} label={c.name} variant="outlined" />)
                          : <Typography variant="body2" color="text.disabled">—</Typography>}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, color: 'text.secondary' }}>
                      {[i.email, i.phone].filter(Boolean).join(' · ') || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      <InstructorDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(i) => {
          setDialogOpen(false);
          showToast('Instructor added.');
          navigate(`/admin/instructors/${i.id}`);
        }}
      />
    </>
  );
}
