import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import { CalendarClock, Plus, School, Users } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Loading from '../../components/Loading';
import EmptyState from '../../components/EmptyState';
import ArchivedToggle from '../../components/ArchivedToggle';
import ClassDialog from '../../components/classes/ClassDialog';
import { listClasses } from '../../api/classes.api';
import { apiErrorMessage } from '../../api/axiosInstance';
import type { ClassSummary } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fullName } from '../../utils/people';

/** Admin: all classes. Instructor: their own (read-only). */
export default function ClassesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const base = isAdmin ? '/admin/classes' : '/coach/classes';
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [classes, setClasses] = useState<ClassSummary[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const load = useCallback(() => {
    listClasses(showArchived)
      .then(setClasses)
      .catch((err) => showToast(apiErrorMessage(err, 'Could not load classes.'), 'error'));
  }, [showArchived, showToast]);

  useEffect(load, [load]);

  return (
    <>
      <PageHeader
        title={isAdmin ? 'Classes' : 'My classes'}
        subtitle={isAdmin ? undefined : user?.academyName}
        actions={
          isAdmin && (
            <Stack direction="row" spacing={2} alignItems="center">
              <ArchivedToggle checked={showArchived} onChange={setShowArchived} />
              <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setDialogOpen(true)}>
                New class
              </Button>
            </Stack>
          )
        }
      />

      {!classes ? (
        <Loading />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={<School size={40} />}
          title={isAdmin ? 'No classes yet' : 'No classes assigned'}
          text={
            isAdmin
              ? 'Create a class, pick its instructors, then add students.'
              : 'Your classes appear here once an admin adds you as an instructor.'
          }
          action={
            isAdmin && (
              <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setDialogOpen(true)}>
                New class
              </Button>
            )
          }
        />
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1fr 1fr 1fr' } }}>
          {classes.map((c) => (
            <Card key={c.id} sx={{ opacity: c.isActive ? 1 : 0.6 }}>
              <CardActionArea onClick={() => navigate(`${base}/${c.id}`)} sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="h6" sx={{ flexGrow: 1, lineHeight: 1.3 }} noWrap>
                      {c.name}
                    </Typography>
                    {c.levelNumber !== null && <Chip label={`Level ${c.levelNumber}`} color="secondary" />}
                    {!c.isActive && <Chip label="Archived" variant="outlined" />}
                  </Stack>
                  <Stack spacing={0.75} sx={{ color: 'text.secondary' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Users size={15} />
                      <Typography variant="body2">
                        {c.studentCount} student{c.studentCount === 1 ? '' : 's'}
                      </Typography>
                    </Stack>
                    {c.scheduleText && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <CalendarClock size={15} />
                        <Typography variant="body2">{c.scheduleText}</Typography>
                      </Stack>
                    )}
                    <Typography variant="body2" noWrap>
                      {c.instructors.length ? c.instructors.map(fullName).join(', ') : 'No instructor'}
                    </Typography>
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      )}

      <ClassDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(cls) => {
          setDialogOpen(false);
          showToast('Class created.');
          navigate(`${base}/${cls.id}`);
        }}
      />
    </>
  );
}
