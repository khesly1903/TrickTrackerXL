import React from 'react';
import { GlobalStyles } from '@mui/material';

/**
 * Print rules for a dialog with className="certificate-dialog": hides the app and
 * everything marked .no-print, and prints the sheet at its real size on one A4
 * landscape page ("Save as PDF" from the print dialog).
 */
const CertificatePrintStyles: React.FC = () => (
  <GlobalStyles
    styles={{
      '@media print': {
        '@page': { size: 'A4 landscape', margin: 0 },
        '#root': { display: 'none !important' },
        '.certificate-dialog .MuiBackdrop-root, .certificate-dialog .no-print': { display: 'none !important' },
        '.certificate-dialog .MuiDialog-container': { display: 'block !important', height: 'auto !important' },
        '.certificate-dialog .MuiDialog-paper': {
          margin: '0 !important',
          maxWidth: 'none !important',
          width: 'auto !important',
          boxShadow: 'none !important',
          borderRadius: '0 !important',
        },
        '.certificate-dialog .MuiDialogContent-root': { padding: '0 !important', overflow: 'visible !important' },
        '.certificate-dialog .certificate-print-layout': { display: 'block !important' },
        // Print the sheet at its real size (it's only scaled down on screen).
        '.certificate-dialog .certificate-scale': {
          aspectRatio: 'auto !important',
          overflow: 'visible !important',
          boxShadow: 'none !important',
          borderRadius: '0 !important',
        },
        '.certificate-dialog .certificate-scale-inner': { transform: 'none !important' },
      },
    }}
  />
);

export default CertificatePrintStyles;
