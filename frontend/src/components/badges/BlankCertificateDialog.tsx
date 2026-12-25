import React, { useState } from 'react';
import { Box, Button, DialogActions, DialogContent, FormControlLabel, Switch, TextField, Typography } from '@mui/material';
import { Printer } from 'lucide-react';
import AppDialog from '../AppDialog';
import DialogHeaderWithClose from '../DialogHeaderWithClose';
import type { BadgeDefinition, AcademyProfile } from '../../api/types';
import { CertificatePreview } from './CertificateSheet';
import CertificatePrintStyles from './CertificatePrintStyles';
import { DEFAULT_CERTIFICATE_TEXT, fillTemplate } from './badgeUtils';

// Printed in the body text where a value is left blank, to be written in by hand.
const BLANK = '____________________';

interface Props {
  certificate: BadgeDefinition;
  academy: AcademyProfile | null;
  onClose: () => void;
}

/**
 * Print a certificate without an award: every field is editable, and anything left
 * empty prints as a blank line to fill in by hand. Nothing is saved.
 */
const BlankCertificateDialog: React.FC<Props> = ({ certificate: c, academy, onClose }) => {
  const [student, setStudent] = useState('');
  const [date, setDate] = useState('');
  const [context, setContext] = useState('');
  const [text, setText] = useState(c.certificateText || DEFAULT_CERTIFICATE_TEXT);
  const [signerName, setSignerName] = useState(c.signerName ?? '');
  const [signerTitle, setSignerTitle] = useState(c.signerTitle ?? '');
  const [signer2Name, setSigner2Name] = useState(c.signer2Name ?? '');
  const [signer2Title, setSigner2Title] = useState(c.signer2Title ?? '');
  const [twoSignatures, setTwoSignatures] = useState(!!(c.signer2Name || c.signer2Title));

  const body = fillTemplate(text, {
    student: student.trim() || BLANK,
    badge: c.name,
    date: date.trim() || BLANK,
    class: context.trim() || null,
  });

  return (
    <AppDialog open onClose={onClose} maxWidth="lg" fullWidth className="certificate-dialog">
      <CertificatePrintStyles />
      <Box className="no-print">
        <DialogHeaderWithClose onClose={onClose}>Print blank certificate</DialogHeaderWithClose>
      </Box>
      <DialogContent sx={{ p: 2 }}>
        <Box
          className="certificate-print-layout"
          sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '320px minmax(0, 1fr)' }, gap: 2.5, alignItems: 'start' }}
        >
          <Box className="no-print" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Empty fields print as blank lines to fill in by hand. Nothing here is saved.
            </Typography>
            <TextField label="Student name" value={student} onChange={(e) => setStudent(e.target.value)} placeholder="Blank" />
            <TextField label="Date" value={date} onChange={(e) => setDate(e.target.value)} placeholder="Blank" />
            <TextField
              label="Class / stage line"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Hidden when empty"
            />
            <TextField
              label="Certificate text"
              multiline
              minRows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              helperText="{student} and {date} use the fields above (blank line when empty)."
            />
            <TextField label="Signed by" value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Blank" />
            <TextField label="Signer title" value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} placeholder="Signature" />
            <FormControlLabel
              control={<Switch checked={twoSignatures} onChange={(e) => setTwoSignatures(e.target.checked)} />}
              label="Second signature"
            />
            {twoSignatures && (
              <>
                <TextField
                  label="Second signer"
                  value={signer2Name}
                  onChange={(e) => setSigner2Name(e.target.value)}
                  placeholder="Blank"
                />
                <TextField
                  label="Second signer title"
                  value={signer2Title}
                  onChange={(e) => setSigner2Title(e.target.value)}
                  placeholder="Signature"
                />
              </>
            )}
          </Box>
          <Box sx={{ position: { md: 'sticky' }, top: 0 }}>
            <CertificatePreview
              academyName={academy?.name}
              academySince={academy?.createdAt}
              logoUrl={academy?.logoUrl}
              logoDarkUrl={academy?.logoDarkUrl}
              title={c.name}
              recipientName={student.trim()}
              body={body}
              context={context.trim() || undefined}
              date={date.trim()}
              color={c.color}
              colorLabel={c.colorLabel}
              signerName={signerName.trim()}
              signerTitle={signerTitle.trim()}
              signer2Name={twoSignatures ? signer2Name.trim() : ''}
              signer2Title={twoSignatures ? signer2Title.trim() : ''}
              twoSignatures={twoSignatures}
              shine={!!c.shine}
              seal={!!c.showSeal}
              sealColor={c.sealColor}
              sealRibbon={c.sealRibbon}
              sealImage={c.sealImage}
              cornerStyle={c.cornerStyle}
              cornerSize={c.cornerSize}
              cornerBandColor={c.cornerBandColor}
              layout={c}
              medal={{ icon: c.icon, kind: c.kind, shape: c.shape, imageData: c.imageData, logo: c.medalLogo }}
            />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions className="no-print">
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={16} />} onClick={() => window.print()}>
          Print / Save as PDF
        </Button>
      </DialogActions>
    </AppDialog>
  );
};

export default BlankCertificateDialog;
