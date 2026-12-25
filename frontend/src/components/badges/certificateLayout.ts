import type { BadgeDefinition, CertificateSlot } from '../../api/types';

/** The certificate items whose place can be chosen. */
export type CertificateItem = 'medal' | 'date' | 'signature' | 'signature2';
/** Items with their own on/off switch (the second signature follows the first). */
export type ToggleableItem = Exclude<CertificateItem, 'signature2'>;

export const CERTIFICATE_SLOTS: CertificateSlot[] = ['TOP_LEFT', 'TOP_CENTER', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_CENTER', 'BOTTOM_RIGHT'];
const BOTTOM_SLOTS: CertificateSlot[] = ['BOTTOM_LEFT', 'BOTTOM_CENTER', 'BOTTOM_RIGHT'];

export const SLOT_LABELS: Record<CertificateSlot, string> = {
  TOP_LEFT: 'Top left',
  TOP_CENTER: 'Top centre',
  TOP_RIGHT: 'Top right',
  BOTTOM_LEFT: 'Bottom left',
  BOTTOM_CENTER: 'Bottom centre',
  BOTTOM_RIGHT: 'Bottom right',
};

export const ITEM_LABELS: Record<CertificateItem, string> = {
  medal: 'Medal',
  date: 'Date',
  signature: 'Signature',
  signature2: 'Second signature',
};

export const DEFAULT_SLOTS: Record<CertificateItem, CertificateSlot> = {
  date: 'BOTTOM_LEFT',
  medal: 'BOTTOM_CENTER',
  signature: 'BOTTOM_RIGHT',
  signature2: 'BOTTOM_CENTER',
};

/** Slots each item may use: date and signatures only along the bottom. */
export const ALLOWED_SLOTS: Record<CertificateItem, CertificateSlot[]> = {
  medal: CERTIFICATE_SLOTS,
  date: BOTTOM_SLOTS,
  signature: BOTTOM_SLOTS,
  signature2: BOTTOM_SLOTS,
};

export type LayoutFields = Pick<
  BadgeDefinition,
  | 'showMedal'
  | 'medalPosition'
  | 'showDate'
  | 'datePosition'
  | 'showSignature'
  | 'signaturePosition'
  | 'signatureSplit'
  | 'signature2Position'
>;

export const SHOW_FIELD = { medal: 'showMedal', date: 'showDate', signature: 'showSignature' } as const;
export const POSITION_FIELD = {
  medal: 'medalPosition',
  date: 'datePosition',
  signature: 'signaturePosition',
  signature2: 'signature2Position',
} as const;

const medalInBottomRow = (f: Partial<LayoutFields>) =>
  f.showMedal !== false && !(f.medalPosition ?? DEFAULT_SLOTS.medal).startsWith('TOP');

/**
 * Two signatures may sit apart only when the medal isn't in the bottom row (top or hidden);
 * otherwise they stack in one place.
 */
export const canSplitSignatures = (f: Partial<LayoutFields>, hasSecondSigner: boolean) =>
  hasSecondSigner && f.showSignature !== false && !medalInBottomRow(f);

// Who keeps a contested slot. A second signature without a saved place takes the first free one.
const PRIORITY: CertificateItem[] = ['signature', 'date', 'signature2', 'medal'];

/**
 * Where each shown item goes (hidden → absent). Two shown items never share a slot:
 * a loser (or a slot the item may not use) moves to its default slot, else the first free allowed one.
 */
export const resolveCertificateLayout = (
  f: Partial<LayoutFields>,
  hasSecondSigner = false,
): Partial<Record<CertificateItem, CertificateSlot>> => {
  const split = !!f.signatureSplit && canSplitSignatures(f, hasSecondSigner);
  const out: Partial<Record<CertificateItem, CertificateSlot>> = {};
  const taken = new Set<CertificateSlot>();
  for (const item of PRIORITY) {
    if (item === 'signature2' ? !split : f[SHOW_FIELD[item]] === false) continue;
    const wanted = f[POSITION_FIELD[item]] ?? (item === 'signature2' ? null : DEFAULT_SLOTS[item]);
    // A displaced medal goes up top (centre first), keeping the bottom row for the rest.
    const fallback = item === 'medal' ? ['TOP_CENTER' as const, ...ALLOWED_SLOTS.medal] : ALLOWED_SLOTS[item];
    const slot = [wanted, ...(item === 'signature2' ? [] : [DEFAULT_SLOTS[item]]), ...fallback].find(
      (s): s is CertificateSlot => !!s && ALLOWED_SLOTS[item].includes(s) && !taken.has(s),
    )!;
    taken.add(slot);
    out[item] = slot;
  }
  return out;
};
