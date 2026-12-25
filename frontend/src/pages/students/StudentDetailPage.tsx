import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { ArrowLeft, Pencil } from 'lucide-react';
import Loading from '../../components/Loading';
import RecordMenu from '../../components/RecordMenu';
import DetailRows from '../../components/DetailRows';
import StudentDialog from '../../components/people/StudentDialog';
import LoginCard from '../../components/people/LoginCard';
import StudentBadgeShelf from '../../components/badges/StudentBadgeShelf';
import StudentSkillProgressTab from './StudentSkillProgressTab';
import {
  createStudentLogin,
  deleteStudent,
  getStudent,
  removeStudentLogin,
  resetStudentPassword,
  updateStudent,
} from '../../api/students.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { Student } from '../../api/types';
import { useToast } from '../../context/ToastContext';
import { ageFromDob, formatDate, fullName } from '../../utils/people';

const suggestUsername = (s: Student) =>
  `${s.name}.${s.surname[0] ?? ''}`.toLowerCase().normalize('NFKD').replace(/[^a-z0-9._-]/g, '');

export default function StudentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [student, setStudent] = useState<Student | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(() => {
    getStudent(id)
      .then(setStudent)
      .catch((err) => {
        showToast(apiErrorMessage(err, 'Could not load the student.'), 'error');
        navigate('/admin/students', { replace: true });
      });
  }, [id, navigate, showToast]);

  useEffect(load, [load]);

  if (!student) return <Loading />;
  const age = ageFromDob(student.dob);

  return (
    <>
      <Button component={RouterLink} to="/admin/students" startIcon={<ArrowLeft size={16} />} sx={{ mb: 1.5, ml: -1 }}>
        Students
      </Button>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexGrow: 1 }} flexWrap="wrap" useFlexGap>
          <Typography variant="h4">{fullName(student)}</Typography>
          {!student.isActive && <Chip label="Archived" variant="outlined" />}
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <Button variant="outlined" startIcon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          <RecordMenu
            noun="student"
            isActive={student.isActive}
            archiveHint="They disappear from lists and can't sign in. Classes, progress and badges are kept."
            onArchiveChange={async (isActive) => {
              try {
                setStudent(await updateStudent(student.id, { isActive }));
                showToast(isActive ? 'Student restored.' : 'Student archived.');
              } catch (err) {
                showToast(apiErrorMessage(err), 'error');
              }
            }}
            onDelete={async () => {
              try {
                await deleteStudent(student.id);
                showToast('Student deleted.');
                navigate('/admin/students', { replace: true });
              } catch (err) {
                showToast(apiErrorMessage(err), 'error');
              }
            }}
          />
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, alignItems: 'start' }}>
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Profile
            </Typography>
            <DetailRows
              rows={[
                ['Date of birth', student.dob ? `${formatDate(student.dob)}${age !== null ? ` (${age} yrs)` : ''}` : null],
                ['Phone', student.phone],
                ['Email', student.email],
                ['Guardian', [student.guardianName, student.guardianPhone].filter(Boolean).join(' · ')],
                ['Notes', student.notes],
                ['Added', formatDate(student.createdAt)],
              ]}
            />
          </CardContent>
        </Card>

        <Stack spacing={2}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Classes
              </Typography>
              {student.classes.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Not in any class. Add them from a class page.
                </Typography>
              ) : (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {student.classes.map((c) => (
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

          <LoginCard
            kind="student"
            profileActive={student.isActive}
            login={student.login && { identifier: student.login.username, lastLoginAt: student.login.lastLoginAt }}
            suggestedIdentifier={suggestUsername(student)}
            onCreate={async (username, password) => {
              setStudent(await createStudentLogin(student.id, username, password));
            }}
            onReset={(password) => resetStudentPassword(student.id, password)}
            onRemove={async () => {
              try {
                setStudent(await removeStudentLogin(student.id));
                showToast('Login removed.');
              } catch (err) {
                showToast(apiErrorMessage(err), 'error');
              }
            }}
          />
        </Stack>
      </Box>

      <Box sx={{ mt: 2 }}>
        <StudentSkillProgressTab classes={student.classes} />
      </Box>

      <Card sx={{ mt: 2 }}>
        <CardContent sx={{ p: 3 }}>
          <StudentBadgeShelf
            studentId={student.id}
            source="admin"
            title="Badges & certificates"
            emptyText="No badges or certificates yet. They're awarded automatically as skills are tracked."
          />
        </CardContent>
      </Card>

      <StudentDialog
        open={editOpen}
        student={student}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setStudent(updated);
          setEditOpen(false);
          showToast('Student saved.');
        }}
      />
    </>
  );
}
