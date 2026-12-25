import React from 'react';
import { Box, Button, DialogActions, DialogContent, Typography } from '@mui/material';
import { PartyPopper } from 'lucide-react';
import type { BadgeAward } from '../../api/types';
import AppDialog from '../AppDialog';
import BadgeMedal from './BadgeMedal';
import { awardContext, awardTemplateValues, byDifficulty, fillTemplate } from './badgeUtils';

export interface EarnedBadges {
  studentName: string;
  studentAwards: BadgeAward[];
  instructorAwards: BadgeAward[];
}

interface Props {
  earned: EarnedBadges | null;
  onClose: () => void;
}

const Medals: React.FC<{ awards: BadgeAward[] }> = ({ awards }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 3 }}>
    {[...awards]
      .sort((a, b) => byDifficulty(a.definition, b.definition))
      .map((a) => (
        <BadgeMedal
          key={a.id}
          icon={a.definition.icon}
          color={a.color ?? a.definition.color}
                  shine={!!a.definition.shine}
          kind={a.definition.kind}
          shape={a.definition.shape}
          imageData={a.definition.imageData}
          size={72}
          ribbon={a.definition.ribbonText ? fillTemplate(a.definition.ribbonText, awardTemplateValues(a)) : undefined}
          label={a.definition.name}
          caption={awardContext(a) || undefined}
          tooltip={a.definition.description || undefined}
        />
      ))}
  </Box>
);

const instructorName = (a: BadgeAward) =>
  a.instructor ? `${a.instructor.name} ${a.instructor.surname}` : 'Instructor';

// Celebration shown after a tracker save that earned badges. Display-only.
const BadgeEarnedDialog: React.FC<Props> = ({ earned, onClose }) => {
  const byInstructor = new Map<string, BadgeAward[]>();
  for (const a of earned?.instructorAwards ?? []) {
    const key = a.instructorId ?? '';
    byInstructor.set(key, [...(byInstructor.get(key) ?? []), a]);
  }
  const studentCount = earned?.studentAwards.length ?? 0;

  return (
    <AppDialog open={!!earned} onClose={onClose} maxWidth="xs" fullWidth closeOnBackdrop>
      <DialogContent sx={{ textAlign: 'center', pt: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', color: '#C9A84C', mb: 1 }}>
          <PartyPopper size={36} />
        </Box>
        {studentCount > 0 && (
          <>
            <Typography variant="h6" fontWeight={800}>
              {earned!.studentName} earned {studentCount === 1 ? 'a new badge' : `${studentCount} new badges`}!
            </Typography>
            <Box sx={{ mt: 2.5 }}>
              <Medals awards={earned!.studentAwards} />
            </Box>
          </>
        )}
        {[...byInstructor.values()].map((awards) => (
          <Box key={awards[0].id} sx={{ mt: studentCount > 0 ? 4 : 0 }}>
            <Typography variant={studentCount > 0 ? 'subtitle1' : 'h6'} fontWeight={800}>
              {instructorName(awards[0])} earned {awards.length === 1 ? 'a badge' : `${awards.length} badges`} too
            </Typography>
            <Box sx={{ mt: 2 }}>
              <Medals awards={awards} />
            </Box>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'center', pb: 3 }}>
        <Button variant="contained" onClick={onClose}>
          Great!
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

export default BadgeEarnedDialog;
