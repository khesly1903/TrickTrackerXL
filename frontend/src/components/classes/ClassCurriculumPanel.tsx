import { useEffect, useState } from 'react';
import { Box, Card, CardContent, Chip, Typography } from '@mui/material';
import CurriculumPicker from '../../pages/classes/curriculum/CurriculumPicker';
import CurriculumMap from '../curriculum/CurriculumMap';
import Loading from '../Loading';
import { getCurriculum } from '../../api/curricula.api';
import type { ClassDetail, Curriculum } from '../../api/types';

interface Props {
  cls: ClassDetail;
  canManage: boolean;
  /** Called after the class's curriculum changed (progress may have been wiped). */
  onChanged: () => void;
}

/** Class page → Curriculum tab: the linked curriculum (admins can change it) and its map. */
export default function ClassCurriculumPanel({ cls, canManage, onChanged }: Props) {
  const curriculumId = cls.curriculum?.id ?? null;
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);

  useEffect(() => {
    if (!curriculumId) return;
    let alive = true;
    getCurriculum(curriculumId)
      .then((c) => alive && setCurriculum(c))
      .catch(() => alive && setCurriculum(null));
    return () => {
      alive = false;
    };
  }, [curriculumId]);

  const shown = curriculum && curriculum.id === curriculumId ? curriculum : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {canManage ? (
        <Card>
          <CardContent sx={{ p: 3 }}>
            <CurriculumPicker value={curriculumId} classId={cls.id} className={cls.name} onChange={onChanged} />
          </CardContent>
        </Card>
      ) : (
        !curriculumId && (
          <Typography color="text.secondary">This class has no curriculum yet.</Typography>
        )
      )}

      {curriculumId &&
        (shown ? (
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Typography variant="h6">{shown.name}</Typography>
              <Chip
                label={`${shown.stageCount} stage(s) · ${shown.skillCount} skill(s) · ${shown.trickCount} trick(s)`}
                variant="outlined"
              />
            </Box>
            <CurriculumMap curriculum={shown} height={520} />
          </Box>
        ) : (
          <Loading />
        ))}
    </Box>
  );
}
