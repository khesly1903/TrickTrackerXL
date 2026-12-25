import React, { useLayoutEffect, useRef, useState } from 'react';
import { Box, Typography, alpha } from '@mui/material';
import type { BadgeKind, BadgeShape, CertificateMedalLogo, CertificateCornerSize, CertificateCornerStyle, CertificateSlot } from '../../api/types';
import BadgeMedal from './BadgeMedal';
import CertificateCorners, { CertificateSash, CertificateSwoosh, NotchedFrame, SteppedFrame } from './CertificateCorners';
import CertificateSeal from './CertificateSeal';
import { cornerSizeMm } from './certificateCornerStyles';
import { isPale, shineGradient, textOn } from './certificateColorSets';
import { resolveCertificateLayout, type CertificateItem, type LayoutFields } from './certificateLayout';

export interface CertificateSheetProps {
  academyName?: string | null;
  /** When the academy joined squadXL ("Certified by squadXL since <year>" under the medal). */
  academySince?: string | null;
  logoUrl?: string | null;
  /** Dark-background logo; only used as the medal when picked. */
  logoDarkUrl?: string | null;
  title: string;
  recipientName: string;
  body: string;
  context?: string;
  date: string;
  color: string;
  /** Level name ("Orange Belt"); printed as text so black & white copies still say it. */
  colorLabel?: string | null;
  signerName?: string | null;
  signerTitle?: string | null;
  /** Optional second signature, printed under the first. */
  signer2Name?: string | null;
  signer2Title?: string | null;
  /** Force one or two signature lines (blank certificates); default: two when a second signer is set. */
  twoSignatures?: boolean;
  /** Metallic gradient on the frame, ribbon and medal. */
  shine?: boolean;
  /** Ribboned rosette seal over the bottom-right corner. */
  seal?: boolean;
  /** Seal colour; null = the certificate colour. */
  sealColor?: string | null;
  sealRibbon?: string[];
  /** Uploaded picture used as the seal instead of the drawn rosette. */
  sealImage?: string | null;
  /** Ornament in the four corners inside the frame (SASH / NOTCHED span the sheet); null = none. */
  cornerStyle?: CertificateCornerStyle | null;
  cornerSize?: CertificateCornerSize | null;
  cornerBandColor?: string | null;
  /** What's printed and where (medal, date, signature); unset = all shown, default places. */
  layout?: Partial<LayoutFields>;
  /** logo: the academy logo as the medal (falls back to the image / icon when that logo is gone). */
  medal: { icon: string; kind: BadgeKind; shape?: BadgeShape | null; imageData?: string | null; logo?: CertificateMedalLogo | null };
}

const SERIF = 'Georgia, "Times New Roman", serif';

/** A value over a rule with its caption (date, signature). */
const SignatureLine: React.FC<{ name?: string | null; title: string; serif?: boolean }> = ({ name, title, serif = true }) => (
  <Box sx={{ width: '62mm', textAlign: 'center' }}>
    <Typography
      sx={
        serif
          ? { fontFamily: SERIF, fontStyle: 'italic', fontSize: '5mm', minHeight: '6.5mm' }
          : { fontSize: '4.4mm', minHeight: '6.5mm' }
      }
    >
      {name ?? ''}
    </Typography>
    <Box sx={{ borderTop: '0.3mm solid #999', mt: '1.2mm', pt: '0.6mm' }}>
      <Typography sx={{ fontSize: '3.2mm', color: '#666' }}>{title}</Typography>
    </Box>
  </Box>
);

/**
 * The printed certificate: one A4 landscape page, laid out in mm so the preview,
 * the dialog and the printout match. Use <CertificatePreview> to show it scaled.
 */
export const CertificateSheet: React.FC<CertificateSheetProps> = ({
  academyName,
  academySince,
  logoUrl,
  logoDarkUrl,
  title,
  recipientName,
  body,
  context,
  date,
  color,
  colorLabel,
  signerName,
  signerTitle,
  signer2Name,
  signer2Title,
  twoSignatures,
  shine,
  seal,
  sealColor,
  sealRibbon,
  sealImage,
  cornerStyle,
  cornerSize,
  cornerBandColor,
  layout,
  medal,
}) => {
  // Pale colours (white, cream, platinum…) get a dark edge so they show on paper.
  const edge = isPale(color) ? '#8a8a8a' : color;
  const secondSigner = twoSignatures ?? !!(signer2Name?.trim() || signer2Title?.trim());
  const slots = resolveCertificateLayout(layout ?? {}, secondSigner);
  const medalLogo = medal.logo === 'DARK' ? logoDarkUrl : medal.logo === 'LIGHT' ? logoUrl : null;
  const items: Record<CertificateItem, React.ReactNode> = {
    medal: (
      <BadgeMedal
        icon={medal.icon}
        color={color}
        kind={medal.kind}
        shape={medal.shape ?? undefined}
        imageData={medalLogo || medal.imageData}
        fit={medalLogo ? 'contain' : 'cover'}
        shine={shine}
        size={88}
      />
    ),
    date: <SignatureLine name={date} title="Date" serif={false} />,
    // Second signature stacks under the first, unless it has its own place.
    signature: (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '5mm' }}>
        <SignatureLine name={signerName} title={signerTitle || 'Signature'} />
        {secondSigner && !slots.signature2 && <SignatureLine name={signer2Name} title={signer2Title || 'Signature'} />}
      </Box>
    ),
    signature2: <SignatureLine name={signer2Name} title={signer2Title || 'Signature'} />,
  };
  const at = (slot: CertificateSlot) => {
    const item = (Object.keys(slots) as CertificateItem[]).find((k) => slots[k] === slot);
    return item ? items[item] : null;
  };
  // Top corners: fixed, in line with the bottom row's sides — already clear of every
  // corner ornament size, so picking one doesn't move them.
  const topCorner = { top: '13mm', left: '22mm', right: '22mm' } as const;
  const cornerMm = cornerSizeMm(cornerSize);
  // Inside the 3.2mm frame border of the 279×192mm framed box.
  const innerW = 297 - 18 - 6.4;
  const innerH = 210 - 18 - 6.4;
  return (
    <Box
      className="certificate-sheet"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        width: '297mm',
        height: '210mm',
        boxSizing: 'border-box',
        p: '9mm',
        bgcolor: '#fffdf7',
        color: '#2b2b2b',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          height: '100%',
          boxSizing: 'border-box',
          border: `3.2mm solid ${shine ? 'transparent' : color}`,
          // Shine: paint the gradient under a transparent border, paper inside it.
          background: shine ? `linear-gradient(#fffdf7, #fffdf7) padding-box, ${shineGradient(color)} border-box` : undefined,
          boxShadow: `0 0 0 0.3mm ${edge}, inset 0 0 0 0.3mm ${edge}`,
          // Notched / stepped frames replace the plain inner line.
          outline: cornerStyle === 'NOTCHED' || cornerStyle === 'STEPPED' ? 'none' : `0.3mm solid ${alpha(edge, 0.55)}`,
          outlineOffset: '-6.5mm',
          px: '22mm',
          pt: colorLabel ? '15mm' : '13mm',
          pb: '11mm',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '3.2mm',
        }}
      >
        {cornerStyle && <CertificateCorners style={cornerStyle} color={edge} size={`${cornerMm}mm`} />}
        {cornerStyle === 'NOTCHED' && <NotchedFrame width={innerW} height={innerH} color={edge} notch={cornerMm / 2} />}
        {cornerStyle === 'STEPPED' && <SteppedFrame width={innerW} height={innerH} color={edge} step={cornerMm / 3.5} />}
        {colorLabel && (
          <Box
            sx={{
              position: 'absolute',
              top: '-3.2mm',
              left: '50%',
              transform: 'translateX(-50%)',
              background: shine ? shineGradient(color) : color,
              color: textOn(color),
              textShadow: shine ? (textOn(color) === '#ffffff' ? '0 0.2mm 0.4mm rgba(0,0,0,0.35)' : '0 0.2mm 0.3mm rgba(255,255,255,0.6)') : undefined,
              border: `0.3mm solid ${edge}`,
              borderTop: 'none',
              px: '9mm',
              py: '2mm',
              borderRadius: '0 0 2mm 2mm',
              fontSize: '4mm',
              fontWeight: 800,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {colorLabel}
          </Box>
        )}
        {/* Top centre: above the logo / academy name, in the flow. */}
        {at('TOP_CENTER')}
        {logoUrl ? (
          <Box component="img" src={logoUrl} alt="" sx={{ maxHeight: '16mm', maxWidth: '60mm', objectFit: 'contain' }} />
        ) : null}
        {academyName && (
          <Typography sx={{ letterSpacing: '0.3em', fontSize: '3.6mm', fontWeight: 700, color: '#555' }}>
            {academyName.toUpperCase()}
          </Typography>
        )}
        <Typography sx={{ fontFamily: SERIF, fontSize: '12mm', fontWeight: 700, lineHeight: 1.1 }}>{title}</Typography>
        <Typography sx={{ fontSize: '3.6mm', letterSpacing: '0.18em', color: '#666' }}>PRESENTED TO</Typography>
        <Typography
          sx={{
            fontFamily: SERIF,
            fontStyle: 'italic',
            fontSize: '20mm',
            lineHeight: 1.15,
            maxWidth: '100%',
            // Left blank (filled in by hand): keep a wide writing line.
            minWidth: recipientName ? undefined : '150mm',
            minHeight: '23mm',
            borderBottom: `0.6mm solid ${alpha(edge, 0.7)}`,
            px: '12mm',
            pb: '1.2mm',
          }}
        >
          {recipientName}
        </Typography>
        <Typography sx={{ maxWidth: '190mm', fontSize: '4.6mm', lineHeight: 1.45, mt: '1.5mm', whiteSpace: 'pre-line' }}>
          {body}
        </Typography>
        {context && <Typography sx={{ fontSize: '4mm', color: '#555' }}>{context}</Typography>}

        <Box sx={{ flex: 1 }} />
        {at('TOP_LEFT') && <Box sx={{ position: 'absolute', top: topCorner.top, left: topCorner.left }}>{at('TOP_LEFT')}</Box>}
        {at('TOP_RIGHT') && <Box sx={{ position: 'absolute', top: topCorner.top, right: topCorner.right }}>{at('TOP_RIGHT')}</Box>}
        {/* Fixed thirds, so an item stays put when its neighbours are hidden. */}
        <Box
          sx={{
            width: '100%',
            boxSizing: 'border-box',
            // Keep the bottom-right item clear of the seal.
            pr: seal ? '14mm' : 0,
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'end',
            gap: '4mm',
          }}
        >
          <Box sx={{ justifySelf: 'start' }}>{at('BOTTOM_LEFT')}</Box>
          <Box sx={{ justifySelf: 'center' }}>{at('BOTTOM_CENTER')}</Box>
          <Box sx={{ justifySelf: 'end' }}>{at('BOTTOM_RIGHT')}</Box>
        </Box>
        {/* Platform credit, low between the signatures and the frame. */}
        <Box
          sx={{
            position: 'absolute',
            bottom: '4.2mm',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '1mm',
            opacity: 0.75,
          }}
        >
          <Box component="img" src="/squadxl-icon-navy.png" alt="" sx={{ height: '3.2mm', width: 'auto' }} />
          <Typography sx={{ fontSize: '2.6mm', color: '#777', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
            Certified by squadXL{academySince ? ` since ${new Date(academySince).getFullYear()}` : ''}
          </Typography>
        </Box>
      </Box>
      {cornerStyle === 'SASH' && (
        <CertificateSash
          color={edge}
          band={cornerBandColor}
          shine={shine}
          background={shine ? shineGradient(color) : color}
          size={`${Math.round(cornerMm * 2.2)}mm`}
        />
      )}
      {cornerStyle === 'SWOOSH' && (
        <CertificateSwoosh width={297} height={210} size={cornerMm * 2.6} color={color} band={cornerBandColor} shine={shine} />
      )}
      {seal && (
        <Box sx={{ position: 'absolute', right: '3mm', bottom: '3mm', zIndex: 2 }}>
          {sealImage ? (
            <Box component="img" src={sealImage} alt="" sx={{ width: '36mm', height: '36mm', objectFit: 'contain', display: 'block', mb: '8mm' }} />
          ) : (
            <CertificateSeal color={sealColor} ribbon={sealRibbon} width="36mm" />
          )}
        </Box>
      )}
    </Box>
  );
};

// 297mm at 96 dpi.
const SHEET_PX = 1122.5;

/** The sheet scaled to the container's width (keeps the A4 landscape ratio). */
export const CertificatePreview: React.FC<CertificateSheetProps & { shadow?: boolean }> = ({ shadow = true, ...props }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / SHEET_PX);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <Box
      ref={ref}
      className="certificate-scale"
      sx={{
        width: '100%',
        aspectRatio: '297 / 210',
        overflow: 'hidden',
        position: 'relative',
        borderRadius: '0.25rem',
        boxShadow: shadow ? '0 1px 6px rgba(0,0,0,0.18)' : 'none',
      }}
    >
      <Box
        className="certificate-scale-inner"
        sx={{ transform: `scale(${scale})`, transformOrigin: 'top left', visibility: scale ? 'visible' : 'hidden' }}
      >
        <CertificateSheet {...props} />
      </Box>
    </Box>
  );
};

export default CertificateSheet;
