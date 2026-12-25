import React, { useEffect, useState } from 'react';
import { Box, Chip, CircularProgress, Divider, IconButton, Tooltip, Typography } from '@mui/material';
import { FileText } from 'lucide-react';
import { getAwardCertificate, getBadgeAwards } from '../../api/badges.api';
import type { BadgeAward, CertificateData, UUID } from '../../api/types';
import { useDateFormat } from '../../context/DateFormatContext';
import BadgeMedal from './BadgeMedal';
import { awardContext } from './badgeUtils';
import CertificateDialog from './CertificateDialog';
import { CertificatePreview } from './CertificateSheet';
import { awardCertificateProps } from './certificateProps';

interface Props {
  /** Exactly one recipient. */
  studentId?: UUID;
  /** Smaller group headings, for use under a page/tab section title. */
  dense?: boolean;
  /** Show earned certificates as large sheet previews instead of medal tiles. */
  certificatePreviews?: boolean;
  contactId?: UUID;
  instructorId?: UUID;
}

// One earned certificate: the scaled sheet (click → print dialog) with name, date, origin.
const CertificateCard: React.FC<{ award: BadgeAward; onOpen: () => void }> = ({ award, onOpen }) => {
  const { formatDate } = useDateFormat();
  const [data, setData] = useState<CertificateData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getAwardCertificate(award.id)
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [award.id]);

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '0.75rem', overflow: 'hidden' }}>
      <Tooltip title="View / print certificate">
        <Box onClick={onOpen} sx={{ p: 1.5, pb: 0, cursor: 'pointer' }}>
          {data ? (
            <CertificatePreview {...awardCertificateProps(data, formatDate)} />
          ) : (
            <Box
              sx={{
                aspectRatio: '297 / 210',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'action.hover',
                borderRadius: '0.5rem',
              }}
            >
              {failed ? (
                <Typography variant="caption" color="text.secondary">
                  Preview unavailable
                </Typography>
              ) : (
                <CircularProgress size={20} />
              )}
            </Box>
          )}
        </Box>
      </Tooltip>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={700} noWrap>
            {award.definition.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {[formatDate(award.awardedAt, { includeYear: true }), award.className, awardContext(award)]
              .filter((x, i, arr) => x && arr.indexOf(x) === i)
              .join(' · ')}
          </Typography>
        </Box>
        <Chip label={award.awardedById ? 'Manual' : 'Auto'} variant="outlined" sx={{ height: '1.3rem', fontSize: '0.7rem' }} />
        <IconButton onClick={onOpen}>
          <FileText size={16} />
        </IconButton>
      </Box>
    </Box>
  );
};

// Admin view of everything one student / parent / instructor has earned, newest first,
// with badges and certificates kept apart.
const RecipientAwards: React.FC<Props> = ({ studentId, contactId, instructorId, dense, certificatePreviews }) => {
  const { formatDate } = useDateFormat();
  const [awards, setAwards] = useState<BadgeAward[] | null>(null);
  const [openCert, setOpenCert] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getBadgeAwards({ studentId, contactId, instructorId })
      .then((a) => alive && setAwards(a))
      .catch(() => alive && setAwards([]));
    return () => {
      alive = false;
    };
  }, [studentId, contactId, instructorId]);

  if (!awards) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  const heading = (title: string, count: number) =>
    dense ? (
      <Typography
        variant="caption"
        fontWeight={700}
        color="text.secondary"
        sx={{ display: 'block', mb: 1, textTransform: 'uppercase', letterSpacing: '0.04em' }}
      >
        {title} ({count})
      </Typography>
    ) : (
      <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
        {title} ({count})
      </Typography>
    );

  const section = (title: string, list: BadgeAward[], emptyText: string) => (
    <Box>
      {heading(title, list.length)}
      {list.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {emptyText}
        </Typography>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(11rem, 1fr))', gap: 1.5 }}>
          {list.map((a) => {
            const forText = [
              contactId && a.student ? `For ${a.student.name} ${a.student.surname}` : null,
              ...[a.className, awardContext(a)].filter((x, i, arr) => x && arr.indexOf(x) === i),
            ]
              .filter(Boolean)
              .join(' — ');
            return (
              <Box
                key={a.id}
                sx={{
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 0.75,
                  p: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: '0.5rem',
                }}
              >
                {a.definition.kind === 'CERTIFICATE' && (
                  <Tooltip title="View / print certificate">
                    <IconButton
                      onClick={() => setOpenCert(a.id)}
                      sx={{ position: 'absolute', top: '0.25rem', right: '0.25rem' }}
                    >
                      <FileText size={16} />
                    </IconButton>
                  </Tooltip>
                )}
                <BadgeMedal
                  icon={a.definition.icon}
                  color={a.color ?? a.definition.color}
                  shine={!!a.definition.shine}
                  kind={a.definition.kind}
                  shape={a.definition.shape}
                  imageData={a.definition.imageData}
                  size={44}
                />
                <Typography variant="body2" fontWeight={700} sx={{ width: '100%' }} noWrap>
                  {a.definition.name}
                </Typography>
                {forText && (
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
                    {forText}
                  </Typography>
                )}
                <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Typography variant="caption">{formatDate(a.awardedAt, { includeYear: true })}</Typography>
                  <Chip
                    label={a.awardedById ? 'Manual' : 'Auto'}
                    variant="outlined"
                    sx={{ height: '1.3rem', fontSize: '0.7rem' }}
                  />
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );

  // Certificates as the real printed sheet (scaled), like the curriculum's certificate cards.
  const certificateSheets = (list: BadgeAward[]) => (
    <Box>
      {heading('Certificates', list.length)}
      {list.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No certificates earned yet.
        </Typography>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(20rem, 1fr))', gap: 2 }}>
          {list.map((a) => (
            <CertificateCard key={a.id} award={a} onOpen={() => setOpenCert(a.id)} />
          ))}
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {section('Badges', awards.filter((a) => a.definition.kind === 'BADGE'), 'No badges earned yet.')}
      <Divider />
      {certificatePreviews
        ? certificateSheets(awards.filter((a) => a.definition.kind === 'CERTIFICATE'))
        : section('Certificates', awards.filter((a) => a.definition.kind === 'CERTIFICATE'), 'No certificates earned yet.')}
      {openCert && <CertificateDialog awardId={openCert} source="admin" onClose={() => setOpenCert(null)} />}
    </Box>
  );
};

export default RecipientAwards;
