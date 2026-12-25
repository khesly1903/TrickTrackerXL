import React, { useState } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import { FileText } from 'lucide-react';
import type { BadgeAward } from '../../api/types';
import { useDateFormat } from '../../context/DateFormatContext';
import BadgeMedal from './BadgeMedal';
import { awardContext, awardTemplateValues, byDifficulty, fillTemplate } from './badgeUtils';
import CertificateDialog from './CertificateDialog';

interface Props {
  awards: BadgeAward[];
  /** Title of the badges section. */
  title?: string;
  emptyText?: string;
  /** Where certificates are opened from; omit to make them non-clickable. */
  certificateSource?: 'admin' | 'portal';
  /** Leave out a section (badges / certificates) that has nothing in it. */
  hideEmptySections?: boolean;
}

// Easiest first (academy-set difficulty), then newest.
const sortAwards = (list: BadgeAward[]) =>
  [...list].sort(
    (a, b) => byDifficulty(a.definition, b.definition) || b.awardedAt.localeCompare(a.awardedAt),
  );

const BadgeShelf: React.FC<Props> = ({
  awards,
  title = 'Badges',
  emptyText = 'No badges yet — keep going!',
  certificateSource,
  hideEmptySections,
}) => {
  const { formatDate } = useDateFormat();
  const [openCert, setOpenCert] = useState<string | null>(null);
  const badges = sortAwards(awards.filter((a) => a.definition.kind === 'BADGE'));
  const certificates = sortAwards(awards.filter((a) => a.definition.kind === 'CERTIFICATE'));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {!(hideEmptySections && badges.length === 0) && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '0.75rem' }}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
            {title}
          </Typography>
          {badges.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {emptyText}
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {badges.map((a) => (
                <BadgeMedal
                  key={a.id}
                  icon={a.definition.icon}
                  color={a.color ?? a.definition.color}
                  shine={!!a.definition.shine}
                  kind={a.definition.kind}
                  shape={a.definition.shape}
                  imageData={a.definition.imageData}
                  ribbon={
                    a.definition.ribbonText ? fillTemplate(a.definition.ribbonText, awardTemplateValues(a)) : undefined
                  }
                  label={a.definition.name}
                  caption={awardContext(a) || undefined}
                  tooltip={
                    <>
                      {a.definition.description && <div>{a.definition.description}</div>}
                      {a.className && a.stageId && <div>{a.className}</div>}
                      <div>Earned {formatDate(a.awardedAt)}</div>
                    </>
                  }
                />
              ))}
            </Box>
          )}
        </Paper>
      )}

      {!(hideEmptySections && certificates.length === 0) && (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '0.75rem' }}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
            Certificates
          </Typography>
          {certificates.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No certificates yet.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {certificates.map((a) => (
                <Box
                  key={a.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1.25,
                    border: 1,
                    borderColor: 'divider',
                    borderLeft: `4px solid ${a.color ?? a.definition.color}`,
                    borderRadius: '0.5rem',
                  }}
                >
                  <BadgeMedal
                    icon={a.definition.icon}
                    color={a.color ?? a.definition.color}
                  shine={!!a.definition.shine}
                    kind={a.definition.kind}
                    shape={a.definition.shape}
                    imageData={a.definition.imageData}
                    size={40}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      {a.definition.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {[a.className, awardContext(a)].filter((x, i, arr) => x && arr.indexOf(x) === i).join(' — ')}
                      {a.className || awardContext(a) ? ' · ' : ''}
                      Earned {formatDate(a.awardedAt)}
                    </Typography>
                  </Box>
                  {certificateSource && (
                    <Button
                      variant="outlined"
                      startIcon={<FileText size={14} />}
                      onClick={() => setOpenCert(a.id)}
                      sx={{ flexShrink: 0 }}
                    >
                      View / print
                    </Button>
                  )}
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      )}

      {openCert && certificateSource && (
        <CertificateDialog awardId={openCert} source={certificateSource} onClose={() => setOpenCert(null)} />
      )}
    </Box>
  );
};

export default BadgeShelf;
