import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import { ArrowLeft, CalendarClock, ClipboardCheck, GraduationCap, Pencil, UserMinus, UserPlus, Users } from 'lucide-react';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import RecordMenu from '../../components/RecordMenu';
import ClassDialog from '../../components/classes/ClassDialog';
import EnrollDialog from '../../components/classes/EnrollDialog';
import ClassCurriculumPanel from '../../components/classes/ClassCurriculumPanel';
import TrackerDialog from '../tracker/TrackerDialog';
import { deleteClass, getClass, unenrollStudent, updateClass } from '../../api/classes.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { ClassDetail } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { ageFromDob, formatDate, fullName, initials } from '../../utils/people';

export default function ClassDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const base = isAdmin ? '/admin/classes' : '/coach/classes';
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [tab, setTab] = useState<'students' | 'curriculum'>('students');
  const [trackerOpen, setTrackerOpen] = useState(false);

  const load = useCallback(() => {
    getClass(id)
      .then(setCls)
      .catch((err) => {
        showToast(apiErrorMessage(err, 'Could not load the class.'), 'error');
        navigate(base, { replace: true });
      });
  }, [id, base, navigate, showToast]);

  useEffect(load, [load]);

  if (!cls) return <Loading />;

  const removeStudent = async (studentId: string, name: string) => {
    const ok = await confirm({
      title: `Remove ${name} from ${cls.name}?`,
      message: 'Their skill progress is kept and comes back if they are added again.',
      confirmText: 'Remove',
      color: 'warning',
    });
    if (!ok) return;
    try {
      await unenrollStudent(cls.id, studentId);
      load();
    } catch (err) {
      showToast(apiErrorMessage(err), 'error');
    }
  };

  return (
    <>
      <Button component={RouterLink} to={base} startIcon={<ArrowLeft size={16} />} sx={{ mb: 1.5, ml: -1 }}>
        {isAdmin ? 'Classes' : 'My classes'}
      </Button>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Box sx={{ flexGrow: 1 }}>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="h4">{cls.name}</Typography>
            {cls.levelNumber !== null && <Chip label={`Level ${cls.levelNumber}`} color="secondary" />}
            {!cls.isActive && <Chip label="Archived" variant="outlined" />}
          </Stack>
          <Stack direction="row" spacing={2.5} sx={{ mt: 1, color: 'text.secondary' }} flexWrap="wrap" useFlexGap>
            {cls.scheduleText && (
              <Stack direction="row" spacing={0.75} alignItems="center">
                <CalendarClock size={16} />
                <Typography variant="body2">{cls.scheduleText}</Typography>
              </Stack>
            )}
            <Typography variant="body2">
              Instructors: {cls.instructors.length ? cls.instructors.map(fullName).join(', ') : 'none'}
            </Typography>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <GraduationCap size={16} />
              <Typography variant="body2">{cls.curriculum?.name ?? 'No curriculum'}</Typography>
            </Stack>
          </Stack>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          {cls.isActive && cls.curriculum && cls.students.length > 0 && (
            <Button variant="contained" startIcon={<ClipboardCheck size={16} />} onClick={() => setTrackerOpen(true)}>
              Open tracker
            </Button>
          )}
        {isAdmin && (
          <>
            <Button variant="outlined" startIcon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <RecordMenu
              noun="class"
              isActive={cls.isActive}
              archiveHint="It disappears from lists and instructors' portals. Students and their progress are kept."
              onArchiveChange={async (isActive) => {
                try {
                  setCls(await updateClass(cls.id, { isActive }));
                  showToast(isActive ? 'Class restored.' : 'Class archived.');
                } catch (err) {
                  showToast(apiErrorMessage(err), 'error');
                }
              }}
              onDelete={async () => {
                try {
                  await deleteClass(cls.id);
                  showToast('Class deleted.');
                  navigate(base, { replace: true });
                } catch (err) {
                  showToast(apiErrorMessage(err), 'error');
                }
              }}
            />
          </>
        )}
        </Stack>
      </Box>

      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="students" label={`Students (${cls.students.length})`} />
        <Tab value="curriculum" label="Curriculum" />
      </Tabs>

      {tab === 'curriculum' && <ClassCurriculumPanel cls={cls} canManage={isAdmin} onChanged={load} />}

      {tab === 'students' && (
      <Card>
        <Box sx={{ display: 'flex', alignItems: 'center', px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Students ({cls.students.length})
          </Typography>
          {isAdmin && cls.isActive && (
            <Button variant="contained" startIcon={<UserPlus size={16} />} onClick={() => setEnrollOpen(true)}>
              Add students
            </Button>
          )}
        </Box>
        {cls.students.length === 0 ? (
          <Box sx={{ p: 2.5 }}>
            <EmptyState icon={<Users size={36} />} title="No students in this class" />
          </Box>
        ) : (
          <List disablePadding>
            {cls.students.map((s) => {
              const age = ageFromDob(s.dob);
              return (
                <ListItem
                  key={s.id}
                  divider
                  secondaryAction={
                    isAdmin && (
                      <Tooltip title="Remove from class">
                        <IconButton edge="end" onClick={() => removeStudent(s.id, fullName(s))}>
                          <UserMinus size={18} />
                        </IconButton>
                      </Tooltip>
                    )
                  }
                >
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'primary.light', fontSize: '0.85rem', fontWeight: 700 }}>{initials(s)}</Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      isAdmin ? (
                        <Link component={RouterLink} to={`/admin/students/${s.id}`} underline="hover" color="inherit" fontWeight={600}>
                          {fullName(s)}
                        </Link>
                      ) : (
                        <Typography fontWeight={600}>{fullName(s)}</Typography>
                      )
                    }
                    secondary={[age !== null ? `${age} yrs` : null, `Joined ${formatDate(s.enrolledAt)}`].filter(Boolean).join(' · ')}
                  />
                </ListItem>
              );
            })}
          </List>
        )}
      </Card>
      )}

      <TrackerDialog open={trackerOpen} cls={cls} onClose={() => { setTrackerOpen(false); load(); }} />

      {isAdmin && (
        <>
          <ClassDialog
            open={editOpen}
            cls={cls}
            onClose={() => setEditOpen(false)}
            onSaved={(updated) => {
              setCls(updated);
              setEditOpen(false);
              showToast('Class saved.');
            }}
          />
          <EnrollDialog
            open={enrollOpen}
            cls={cls}
            onClose={() => setEnrollOpen(false)}
            onSaved={(updated) => {
              setCls(updated);
              setEnrollOpen(false);
              showToast('Students added.');
            }}
          />
        </>
      )}
    </>
  );
}
