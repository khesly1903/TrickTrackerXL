import React from 'react';
import { Box, ButtonBase, Tooltip, Typography, alpha } from '@mui/material';
import { Award, CalendarDays, PenLine } from 'lucide-react';
import type { CertificateSlot } from '../../api/types';
import { ALLOWED_SLOTS, CERTIFICATE_SLOTS, ITEM_LABELS, SLOT_LABELS, type CertificateItem } from './certificateLayout';

const ITEM_ICONS: Record<CertificateItem, React.FC<{ size?: number }>> = {
  medal: Award,
  date: CalendarDays,
  signature: PenLine,
  signature2: PenLine,
};

// Square centres on the mini page, in % of its width / height.
const SLOT_POS: Record<CertificateSlot, { left: string; top: string }> = {
  TOP_LEFT: { left: '15%', top: '20%' },
  TOP_CENTER: { left: '50%', top: '20%' },
  TOP_RIGHT: { left: '85%', top: '20%' },
  BOTTOM_LEFT: { left: '15%', top: '80%' },
  BOTTOM_CENTER: { left: '50%', top: '80%' },
  BOTTOM_RIGHT: { left: '85%', top: '80%' },
};

interface Props {
  item: CertificateItem;
  value: CertificateSlot;
  /** Slots held by the other shown items. */
  taken: Partial<Record<CertificateSlot, CertificateItem>>;
  onChange: (slot: CertificateSlot) => void;
}

/** A mini A4 page with one square per slot: click a free square to move the item there. */
const CertificateSlotPicker: React.FC<Props> = ({ item, value, taken, onChange }) => {
  const Icon = ITEM_ICONS[item];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
      <Box
        role="radiogroup"
        aria-label={`${ITEM_LABELS[item]} position`}
        sx={{
          position: 'relative',
          width: 200,
          aspectRatio: '297 / 210',
          borderRadius: '0.375rem',
          border: '2px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          flexShrink: 0,
        }}
      >
        {/* Title / name / text lines, so it reads as a certificate. */}
        <Box sx={{ position: 'absolute', left: '50%', top: '40%', transform: 'translateX(-50%)', width: '36%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
          <Box sx={{ width: '100%', height: 6, borderRadius: 3, bgcolor: 'action.selected' }} />
          <Box sx={{ width: '70%', height: 4, borderRadius: 2, bgcolor: 'action.hover' }} />
          <Box sx={{ width: '85%', height: 4, borderRadius: 2, bgcolor: 'action.hover' }} />
        </Box>
        {CERTIFICATE_SLOTS.map((slot) => {
          const selected = slot === value;
          const owner = selected ? undefined : taken[slot];
          // Slots this item can't use: only drawn when another item sits there (for context).
          if (!ALLOWED_SLOTS[item].includes(slot) && !owner) return null;
          const OwnerIcon = owner ? ITEM_ICONS[owner] : null;
          return (
            <Tooltip
              key={slot}
              title={owner ? `${SLOT_LABELS[slot]} — used by ${ITEM_LABELS[owner]}` : SLOT_LABELS[slot]}
            >
              {/* span keeps the tooltip working on a disabled square */}
              <Box
                component="span"
                sx={{ position: 'absolute', ...SLOT_POS[slot], transform: 'translate(-50%, -50%)' }}
              >
                <ButtonBase
                  role="radio"
                  aria-checked={selected}
                  aria-label={SLOT_LABELS[slot]}
                  disabled={!!owner}
                  onClick={() => !selected && onChange(slot)}
                  sx={(t) => ({
                    width: 30,
                    height: 30,
                    borderRadius: '0.375rem',
                    border: '2px',
                    borderStyle: selected || owner ? 'solid' : 'dashed',
                    borderColor: selected ? 'primary.main' : owner ? 'transparent' : 'text.disabled',
                    bgcolor: selected ? 'primary.main' : owner ? 'action.disabledBackground' : 'transparent',
                    color: selected ? 'primary.contrastText' : 'text.disabled',
                    transition: 'background-color 120ms, border-color 120ms',
                    '&:hover': selected || owner ? undefined : { borderColor: 'primary.main', bgcolor: alpha(t.palette.primary.main, 0.08) },
                    '&.Mui-focusVisible': { outline: `2px solid ${t.palette.primary.main}`, outlineOffset: 2 },
                  })}
                >
                  {selected ? <Icon size={16} /> : OwnerIcon ? <OwnerIcon size={14} /> : null}
                </ButtonBase>
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600}>
          {SLOT_LABELS[value]}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', maxWidth: 220 }}>
          Click a free square to move it. Grey squares are used by another item.
        </Typography>
      </Box>
    </Box>
  );
};

export default CertificateSlotPicker;
