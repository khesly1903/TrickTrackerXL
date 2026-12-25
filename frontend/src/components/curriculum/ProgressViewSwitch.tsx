import React, { useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { Curriculum } from '../../api/types';
import CurriculumMap from './CurriculumMap';

interface Props {
  curriculum: Curriculum | null | undefined;
  statusBySkillId: Map<string, number>;
  bestBySkillId?: Map<string, number>;
  onSkillClick?: (curriculumSkillId: string, at: { top: number; left: number }) => void;
  /** The existing list view. */
  children: React.ReactNode;
  mapHeight?: number;
}

// List / Map switch for one student's progress on a curriculum (read-only map).
const ProgressViewSwitch: React.FC<Props> = ({ curriculum, statusBySkillId, bestBySkillId, onSkillClick, children, mapHeight = 460 }) => {
  const [view, setView] = useState<'list' | 'map'>('list');
  if (!curriculum || curriculum.stages.length === 0) return <>{children}</>;
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
        <ToggleButtonGroup exclusive value={view} onChange={(_e, v) => v && setView(v)}>
          <ToggleButton value="list">List</ToggleButton>
          <ToggleButton value="map">Map</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      {view === 'map' ? (
        <CurriculumMap
          curriculum={curriculum}
          statusBySkillId={statusBySkillId}
          bestBySkillId={bestBySkillId}
          onSkillClick={onSkillClick}
          height={mapHeight}
        />
      ) : (
        children
      )}
    </Box>
  );
};

export default ProgressViewSwitch;
