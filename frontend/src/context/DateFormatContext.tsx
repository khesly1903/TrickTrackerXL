import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  DEFAULT_DATE_FORMAT,
  formatDate as formatDateWith,
  formatTime as formatTimeWith,
  formatDateTime as formatDateTimeWith,
  type DateFormatPreference,
} from '../utils/dateFormat';

// Same API as squadXL's DateFormatContext so ported components work unchanged.
// TrickTracker has no per-user date preference yet, so it's always the default.
interface DateFormatContextValue {
  preference: DateFormatPreference;
  formatDate: (value: Date | string, opts?: { includeYear?: boolean; includeWeekday?: boolean }) => string;
  formatTime: (value: Date | string) => string;
  formatDateTime: (value: Date | string, opts?: { includeYear?: boolean; includeWeekday?: boolean }) => string;
}

const DateFormatContext = createContext<DateFormatContextValue | null>(null);

export function DateFormatProvider({ children }: { children: ReactNode }) {
  const value = useMemo<DateFormatContextValue>(() => {
    const preference = DEFAULT_DATE_FORMAT;
    return {
      preference,
      formatDate: (v, opts) => formatDateWith(v, preference, opts),
      formatTime: (v) => formatTimeWith(v, preference),
      formatDateTime: (v, opts) => formatDateTimeWith(v, preference, opts),
    };
  }, []);
  return <DateFormatContext.Provider value={value}>{children}</DateFormatContext.Provider>;
}

export function useDateFormat(): DateFormatContextValue {
  const ctx = useContext(DateFormatContext);
  if (!ctx) throw new Error('useDateFormat must be used within DateFormatProvider');
  return ctx;
}
