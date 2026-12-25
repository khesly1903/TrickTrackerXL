import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
} from '@mui/material';
import AppDialog from '../AppDialog';
import { Printer } from 'lucide-react';
import type { CertificateData } from '../../api/types';
import { getAwardCertificate } from '../../api/badges.api';
import { getMyCertificate } from '../../api/portal.api';
import { useDateFormat } from '../../context/DateFormatContext';
import { CertificatePreview } from './CertificateSheet';
import CertificatePrintStyles from './CertificatePrintStyles';
import { awardCertificateProps } from './certificateProps';

interface Props {
  awardId: string;
  /** admin = staff endpoint, portal = family / instructor endpoint. */
  source: 'admin' | 'portal';
  onClose: () => void;
}

// Print-ready certificate. Printing hides the app behind the dialog and lays the
// sheet out on one A4 landscape page ("Save as PDF" from the print dialog).
const CertificateDialog: React.FC<Props> = ({ awardId, source, onClose }) => {
  const { formatDate } = useDateFormat();
  const [data, setData] = useState<CertificateData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (source === 'admin' ? getAwardCertificate(awardId) : getMyCertificate(awardId))
      .then(setData)
      .catch(() => setError('Could not load this certificate.'));
  }, [awardId, source]);

  const award = data?.award;
  const def = award?.definition;

  return (
    <AppDialog open onClose={onClose} maxWidth="lg" fullWidth className="certificate-dialog">
      <CertificatePrintStyles />
      <DialogContent sx={{ p: 2 }}>
        {error ? (
          <Alert severity="error">{error}</Alert>
        ) : !data || !award || !def ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <CertificatePreview {...awardCertificateProps(data, formatDate)} />
        )}
      </DialogContent>
      <DialogActions className="no-print">
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={16} />} disabled={!data} onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

export default CertificateDialog;
