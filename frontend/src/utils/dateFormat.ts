export type DateStyle = 'short_md' | 'short_dm' | 'long_md' | 'long_dm' | 'numeric_mdy' | 'numeric_dmy';

export interface DateFormatPreference {
  dateStyle: DateStyle;
  hour12: boolean;
  /** First day of the week; unset = derived from the academy timezone (see weekStart.ts). */
  weekStart?: 'monday' | 'sunday';
}

export const DEFAULT_DATE_FORMAT: DateFormatPreference = {
  dateStyle: 'short_md',
  hour12: true,
};

// Month-Day order reads naturally in en-US ("Sep 21"), Day-Month order in en-GB ("21 Sep").
const ORDER_LOCALE: Record<DateStyle, string> = {
  short_md: 'en-US',
  long_md: 'en-US',
  numeric_mdy: 'en-US',
  short_dm: 'en-GB',
  long_dm: 'en-GB',
  numeric_dmy: 'en-GB',
};

export const DATE_STYLE_OPTIONS: { value: DateStyle; label: string; example: string }[] = [
  { value: 'short_md', label: 'Sep 21', example: 'Sep 21' },
  { value: 'short_dm', label: '21 Sep', example: '21 Sep' },
  { value: 'long_md', label: 'September 21', example: 'September 21' },
  { value: 'long_dm', label: '21 September', example: '21 September' },
  { value: 'numeric_mdy', label: '09/21/2026 (MM/DD/YYYY)', example: '09/21/2026' },
  { value: 'numeric_dmy', label: '21/09/2026 (DD/MM/YYYY)', example: '21/09/2026' },
];

interface FormatDateOptions {
  includeYear?: boolean;
  includeWeekday?: boolean;
}

const toDate = (value: Date | string): Date => (value instanceof Date ? value : new Date(value));

export const formatDate = (
  value: Date | string,
  pref: DateFormatPreference = DEFAULT_DATE_FORMAT,
  opts: FormatDateOptions = {},
): string => {
  const date = toDate(value);
  const locale = ORDER_LOCALE[pref.dateStyle];
  const isNumeric = pref.dateStyle === 'numeric_mdy' || pref.dateStyle === 'numeric_dmy';
  const isLong = pref.dateStyle === 'long_md' || pref.dateStyle === 'long_dm';

  const intlOpts: Intl.DateTimeFormatOptions = isNumeric
    ? { day: '2-digit', month: '2-digit', year: 'numeric' }
    : {
        day: 'numeric',
        month: isLong ? 'long' : 'short',
        ...(opts.includeYear ? { year: 'numeric' as const } : {}),
        ...(opts.includeWeekday ? { weekday: 'short' as const } : {}),
      };

  return new Intl.DateTimeFormat(locale, intlOpts).format(date);
};

export const formatTime = (value: Date | string, pref: DateFormatPreference = DEFAULT_DATE_FORMAT): string =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hour12: pref.hour12 }).format(
    toDate(value),
  );

export const formatDateTime = (
  value: Date | string,
  pref: DateFormatPreference = DEFAULT_DATE_FORMAT,
  opts: FormatDateOptions = {},
): string => `${formatDate(value, pref, opts)}, ${formatTime(value, pref)}`;

// Session/booking/event times are stored wall-clock-in-UTC (the academy's local
// time labelled as UTC), so they must be read back in UTC, not the browser zone.
export const formatWallClockTime = (value: Date | string, pref: DateFormatPreference = DEFAULT_DATE_FORMAT): string =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', hour12: pref.hour12, timeZone: 'UTC' }).format(
    toDate(value),
  );

export const formatWallClockDate = (value: Date | string, pref: DateFormatPreference = DEFAULT_DATE_FORMAT): string =>
  new Intl.DateTimeFormat(ORDER_LOCALE[pref.dateStyle], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(toDate(value));
