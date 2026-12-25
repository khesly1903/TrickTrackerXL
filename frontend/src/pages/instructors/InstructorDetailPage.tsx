import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { ArrowLeft, Pencil } from 'lucide-react';
import Loading from '../../components/Loading';
import RecordMenu from '../../components/RecordMenu';
import DetailRows from '../../components/DetailRows';
import InstructorDialog from '../../components/people/InstructorDialog';
import LoginCard from '../../components/people/LoginCard';
import {
  createInstructorLogin,
  deleteInstructor,
  getInstructor,
  removeInstructorLogin,
  resetInstructorPassword,
  updateInstructor,
} from '../../api/instructors.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { Instructor } from '../../api/types';
import { useToast } from '../../context/ToastContext';
import { formatDate, fullName } from '../../utils/people';

export default function InstructorDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [instructor, setInstructor] = useState<Instructor | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(() => {
    getInstructor(id)
      .then(setInstructor)
      .catch((err) => {
        showToast(apiErrorMessage(err, 'Could not load the instructor.'), 'error');
        navigate('/admin/instructors', { replace: true });
      });
  }, [id, navigate, showToast]);

  useEffect(load, [load]);

  if (!instructor) return <Loading />;

  return (
    <>
      <Button component={RouterLink} to="/admin/instructors" startIcon={<ArrowLeft size={16} />} sx={{ mb: 1.5, ml: -1 }}>
        Instructors
      </Button>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexGrow: 1 }} flexWrap="wrap" useFlexGap>
          <Typography variant="h4">{fullName(instructor)}</Typography>
          {!instructor.isActive && <Chip label="Archived" variant="outlined" />}
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <Button variant="outlined" startIcon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          <RecordMenu
            noun="instructor"
            isActive={instructor.isActive}
            archiveHint="They disappear from lists and can't sign in. Their class assignments are kept."
            onArchiveChange={async (isActive) => {
              try {
                setInstructor(await updateInstructor(instructor.id, { isActive }));
                showToast(isActive ? 'Instructor restored.' : 'Instructor archived.');
              } catch (err) {
                showToast(apiErrorMessage(err), 'error');
              }
            }}
            onDelete={async () => {
              try {
                await deleteInstructor(instructor.id);
                showToast('Instructor deleted.');
                navigate('/admin/instructors', { replace: true });
              } catch (err) {
                showToast(apiErrorMessage(err), 'error');
              }
            }}
          />
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, alignItems: 'start' }}>
        <Stack spacing={2}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Profile
              </Typography>
              <DetailRows
                rows={[
                  ['Email', instructor.email],
                  ['Phone', instructor.phone],
                  ['Added', formatDate(instructor.createdAt)],
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Classes
              </Typography>
              {instructor.classes.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Not assigned to any class. Pick instructors when editing a class.
                </Typography>
              ) : (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {instructor.classes.map((c) => (
                    <Chip
                      key={c.id}
                      label={c.levelNumber !== null ? `${c.name} · L${c.levelNumber}` : c.name}
                      component={RouterLink}
                      to={`/admin/classes/${c.id}`}
                      clickable
                      variant="outlined"
                    />
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Stack>

        <LoginCard
          kind="instructor"
          profileActive={instructor.isActive}
          login={instructor.login && { identifier: instructor.login.email, lastLoginAt: instructor.login.lastLoginAt }}
          suggestedIdentifier={instructor.email ?? ''}
          onCreate={async (email, password) => {
            setInstructor(await createInstructorLogin(instructor.id, email, password));
          }}
          onReset={(password) => resetInstructorPassword(instructor.id, password)}
          onRemove={async () => {
            try {
              setInstructor(await removeInstructorLogin(instructor.id));
              showToast('Login removed.');
            } catch (err) {
              showToast(apiErrorMessage(err), 'error');
            }
          }}
        />
      </Box>

      <InstructorDialog
        open={editOpen}
        instructor={instructor}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setInstructor(updated);
          setEditOpen(false);
          showToast('Instructor saved.');
        }}
      />
    </>
  );
}
