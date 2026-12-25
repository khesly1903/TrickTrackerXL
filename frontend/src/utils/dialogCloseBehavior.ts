import { useSyncExternalStore } from 'react';

// What an outside (backdrop) click does to an AppDialog. Per device (localStorage),
// set in Settings → Appearance.
//  - protected: 1st click shakes + hint, 2nd click within 5 s asks to confirm
//  - direct:    closes straight away (plain MUI behaviour)
export type DialogCloseBehavior = 'protected' | 'direct';

export const DIALOG_CLOSE_BEHAVIORS: { id: DialogCloseBehavior; label: string; hint: string }[] = [
  { id: 'protected', label: 'Protected', hint: 'Shake & hint, then ask before closing' },
  { id: 'direct', label: 'Close directly', hint: 'Clicking outside closes it' },
];

const KEY = 'dialogCloseBehavior';
const listeners = new Set<() => void>();

function read(): DialogCloseBehavior {
  try {
    return localStorage.getItem(KEY) === 'direct' ? 'direct' : 'protected';
  } catch {
    return 'protected';
  }
}

let current: DialogCloseBehavior = read();

export function setDialogCloseBehavior(value: DialogCloseBehavior) {
  current = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* storage unavailable — keep in memory only */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useDialogCloseBehavior = () => useSyncExternalStore(subscribe, () => current);
