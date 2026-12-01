import {
  parseISO,
  parse,
  isValid,
  differenceInYears,
  differenceInMonths,
  differenceInDays,
  addDays,
  addYears,
  addMonths,
  subYears,
  subMonths,
  subDays,
  format,
} from 'date-fns';
import { Age } from '../patientService/models';
import {
  DEFAULT_DATE_FORMAT,
  DEFAULT_DATE_FORMAT_STORAGE_KEY,
  DEFAULT_TIME_FORMAT,
} from './constants';
import { DATE_ERROR_MESSAGES } from './errors';

export interface FormatDateResult {
  formattedResult: string;
  error?: {
    title: string;
    message: string;
  };
}

export interface AgeDetails {
  year: number;
  month: number;
  day: number;
  ageInDays: number;
  ageText: string;
}

/**
 * Decomposes the gap between two dates into whole years, months, and days,
 * each remainder carried into the next unit (year remainder feeds the month
 * calculation, month remainder feeds the day calculation).
 */
function decomposeDuration(start: Date, end: Date): Age {
  const years = differenceInYears(end, start);
  const afterYears = addYears(start, years);
  const months = differenceInMonths(end, afterYears);
  const afterMonths = addMonths(afterYears, months);
  const days = differenceInDays(end, afterMonths);
  return { years, months, days };
}

export function computeAgeDetails(birthdate: string): AgeDetails | null {
  if (!birthdate) return null;
  const birth = parseISO(birthdate);
  if (!isValid(birth)) return null;
  const now = new Date();
  if (birth > now) return null;
  const ageInDays = differenceInDays(now, birth);
  const {
    years: year,
    months: month,
    days: day,
  } = decomposeDuration(birth, now);
  const ageText = `${year}y ${month}m ${day}d`;
  return { year, month, day, ageInDays, ageText };
}

export function calculateAge(dateString: string): Age | null {
  if (
    typeof dateString !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
  ) {
    return null; // Ensure input is a valid ISO date format
  }

  const birthDate = parseISO(dateString);
  if (!isValid(birthDate)) return null; // Invalid date check
  const today = new Date();
  if (birthDate > today) return null; // Future dates are invalid

  return decomposeDuration(birthDate, today);
}

/**
 * Interface for date parsing results
 */
interface DateParseResult {
  date: Date | null;
  error?: {
    title: string;
    message: string;
  };
}

/**
 * Safely parses a date string into a Date object.
 * @param dateString - The date string to parse.
 * @returns A DateParseResult object containing either a valid Date or an error.
 */
function safeParseDate(
  dateString: string,
  t: (key: string, options?: { count?: number }) => string,
): DateParseResult {
  if (!dateString?.trim()) {
    return {
      date: null,
      error: {
        title: t(DATE_ERROR_MESSAGES.PARSE_ERROR),
        message: t(DATE_ERROR_MESSAGES.EMPTY_OR_INVALID),
      },
    };
  }
  const parsedDate = parseISO(dateString);
  if (!isValid(parsedDate)) {
    return {
      date: null,
      error: {
        title: t(DATE_ERROR_MESSAGES.PARSE_ERROR),
        message: t(DATE_ERROR_MESSAGES.INVALID_FORMAT),
      },
    };
  }
  return { date: parsedDate };
}

/**
 * Formats a date string or Date object into the specified date format with locale support.
 * Automatically uses the user's preferred locale from getUserPreferredLocale() for language-specific
 * formatting such as month names and day names. Falls back to English (GB) if locale retrieval fails
 * or if the locale is not supported.
 *
 * @param date - The date string or Date object to format.
 * @param dateFormat - The date format to use (e.g., 'yyyy-MM-dd', 'dd/MM/yyyy', 'MMMM dd, yyyy').
 * @returns A FormatDateResult object containing either a formatted date string or an error.
 */
function formatDateGeneric(
  date: string | Date | number,
  dateFormat: string,
  t: (key: string, options?: { count?: number }) => string,
): FormatDateResult {
  if (date === null || date === undefined) {
    return {
      formattedResult: '',
      error: {
        title: t(DATE_ERROR_MESSAGES.FORMAT_ERROR),
        message: t(DATE_ERROR_MESSAGES.NULL_OR_UNDEFINED),
      },
    };
  }

  let dateToFormat: Date | null;

  if (typeof date === 'string') {
    const parseResult = safeParseDate(date, t);
    if (parseResult.error) {
      return {
        formattedResult: '',
        error: parseResult.error,
      };
    }
    dateToFormat = parseResult.date;
  } else {
    dateToFormat = new Date(date);
  }

  if (!isValid(dateToFormat) || !dateToFormat) {
    return {
      formattedResult: '',
      error: {
        title: t(DATE_ERROR_MESSAGES.PARSE_ERROR),
        message: t(DATE_ERROR_MESSAGES.INVALID_FORMAT),
      },
    };
  }

  return { formattedResult: format(dateToFormat, dateFormat) };
}

/**
 * Detects the browser's locale date format using Intl.DateTimeFormat API
 * and converts it to a date-fns compatible format string.
 *
 * @returns Date format string in date-fns format (e.g., 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd')
 *          Falls back to DEFAULT_DATE_FORMAT (dd/MM/yyyy) if parsing fails
 */
export function getBrowserLocaleDateFormat(): string {
  try {
    const parts = new Intl.DateTimeFormat().formatToParts(new Date());

    const tokenMap: Record<string, string> = {
      day: 'dd',
      month: 'MM',
      year: 'yyyy',
    };

    return parts
      .map((part) => {
        return (
          tokenMap[part.type] || (part.type === 'literal' ? part.value : '')
        );
      })
      .join('');
  } catch {
    return DEFAULT_DATE_FORMAT;
  }
}

/**
 * Universal date/time formatting method that retrieves the date format with intelligent fallback.
 *
 * Fallback priority:
 * 1. localStorage (user-configured format)
 * 2. In date-fns, the token P represents the localized date. It automatically adjusts based on the user's locale.
 * 3. DATE_FORMAT constant (final fallback)
 *
 * @param date - The date to format (string, Date object, or timestamp in milliseconds)
 * @param t - Translation function for error messages (default: identity function)
 * @param includeTime - Whether to append time to the format (default: false)
 *                      When true, always adds 12-hour time format (h:mm a)
 * @returns FormatDateResult with formatted string or error
 *
 * @example
 * // Date only (uses localStorage or browser locale)
 * formatDateTime(date) // "28/03/2024" (UK) or "03/28/2024" (US)
 *
 * @example
 * // Date with time (always 12-hour format)
 * formatDateTime(date, t, true) // "28/03/2024 2:30 PM"
 */
export function formatDateTime(
  date: string | Date | number,
  t?: (key: string, options?: { count?: number }) => string,
  includeTime: boolean = false,
  dateFormat?: string,
): FormatDateResult {
  const translationFn = t ?? ((key: string) => key);

  let finalFormat: string;
  try {
    finalFormat =
      dateFormat ??
      localStorage.getItem(DEFAULT_DATE_FORMAT_STORAGE_KEY) ??
      getBrowserLocaleDateFormat();
  } catch {
    finalFormat = DEFAULT_DATE_FORMAT;
  }

  if (includeTime && !dateFormat) {
    finalFormat = `${finalFormat} ${DEFAULT_TIME_FORMAT}`;
  }

  return formatDateGeneric(date, finalFormat, translationFn);
}

/**
 * Calculates onset date by subtracting duration from given date
 * @param givenDate - The given date as baseline
 * @param durationValue - The duration value to subtract
 * @param durationUnit - The unit of duration ('days', 'months', 'years')
 * @returns Calculated onset date or undefined if inputs are invalid
 */
export function calculateOnsetDate(
  givenDate: Date,
  durationValue: number | null,
  durationUnit: 'days' | 'months' | 'years' | null,
): Date | undefined {
  if (
    !givenDate ||
    !isValid(givenDate) ||
    durationValue === null ||
    durationValue === undefined ||
    !durationUnit ||
    typeof durationValue !== 'number'
  ) {
    return undefined;
  }

  const onsetDate = new Date(givenDate);

  switch (durationUnit) {
    case 'days':
      return subDays(onsetDate, durationValue);
    case 'months':
      return subMonths(onsetDate, durationValue);
    case 'years':
      return subYears(onsetDate, durationValue);
    default:
      return undefined;
  }
}

/**
 * Formats a date string into a compound relative duration for use with i18n templates.
 * Decomposes the exact gap between the date and now into years/months/days (same
 * decomposition as calculateAge/getFormattedAge) and renders only the non-zero
 * components, abbreviated and space-separated (e.g. "1 y 6 m 10 d", "2 y", "10 d").
 * A same-day date shows "0 d" rather than an empty string.
 *
 * @param date - ISO date string to format (e.g., "2025-06-17T07:02:38.000Z" or "2025-06-17")
 * @returns FormatDateResult with compound duration (e.g., "1 y 6 m 10 d", "2 y", "0 d")
 */
export function formatDateDistance(
  date: string,
  t: (key: string, options?: { count?: number }) => string,
): FormatDateResult {
  if (date === null || date === undefined) {
    return {
      formattedResult: '',
      error: {
        title: t(DATE_ERROR_MESSAGES.FORMAT_ERROR),
        message: t(DATE_ERROR_MESSAGES.NULL_OR_UNDEFINED),
      },
    };
  }

  if (typeof date !== 'string') {
    return {
      formattedResult: '',
      error: {
        title: t(DATE_ERROR_MESSAGES.FORMAT_ERROR),
        message: t(DATE_ERROR_MESSAGES.INVALID_FORMAT),
      },
    };
  }

  const parseResult = safeParseDate(date, t);
  if (parseResult.error) {
    return {
      formattedResult: '',
      error: parseResult.error,
    };
  }

  const now = new Date();
  const onset = parseResult.date!;

  const { years, months, days } = decomposeDuration(onset, now);

  const components: Array<[number, string]> = [
    [years, 'DATE_DISTANCE_YEAR_SHORT'],
    [months, 'DATE_DISTANCE_MONTH_SHORT'],
    [days, 'DATE_DISTANCE_DAY_SHORT'],
  ];

  const parts = components
    .filter(([value]) => value > 0)
    .map(([value, key]) => `${value} ${t(key)}`);

  // Same-day onset: all components are zero, so show "0 d" instead of an empty string.
  const formattedResult =
    parts.length > 0 ? parts.join(' ') : `0 ${t('DATE_DISTANCE_DAY_SHORT')}`;

  return { formattedResult };
}

/**
 * Converts a 12-hour time string and meridiem to total minutes since midnight.
 * @param time - Time string in HH:MM format (e.g., '09:30', '12:00')
 * @param meridiem - 'AM' or 'PM'
 * @returns Total minutes since midnight
 */
export const timeToMinutes = (time: string, meridiem: 'AM' | 'PM'): number => {
  const [hoursStr, minutesStr] = time.split(':');
  let hours = Number.parseInt(hoursStr, 10);
  const minutes = Number.parseInt(minutesStr, 10);
  if (meridiem === 'AM') {
    if (hours === 12) hours = 0;
  } else if (hours !== 12) hours += 12;
  return hours * 60 + minutes;
};

/**
 * Adds minutes to a 12-hour time string, returning the resulting time and meridiem.
 * Handles noon/midnight crossings and wraps around past midnight.
 * @param time - Time string in HH:MM format (e.g., '09:30', '12:00')
 * @param meridiem - 'AM' or 'PM'
 * @param mins - Number of minutes to add
 * @returns Object with the resulting time string and meridiem
 */
export const addMinutesToTime = (
  time: string,
  meridiem: 'AM' | 'PM',
  mins: number,
): { time: string; meridiem: 'AM' | 'PM' } => {
  const MINUTES_PER_DAY = 24 * 60;
  const rawTotal = timeToMinutes(time, meridiem) + mins;
  // normalise so negative offsets wrap backwards instead of yielding a negative time
  const totalMinutes =
    ((rawTotal % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hours12 = hours24 % 12 || 12;
  return {
    time: `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    meridiem: hours24 < 12 ? 'AM' : 'PM',
  };
};

export const getTodayDate = (): Date => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

/**
 * Calculate and format age for display with age-appropriate formatting.
 *
 * Display rules:
 * - ≤ 90 days: Shows days only (e.g., "45 Days")
 * - 91 days to < 1 year: Shows months + days only (e.g., "3 Months 15 Days")
 * - ≥ 1 year: Shows years + months + days (e.g., "2 Years 3 Months 15 Days")
 *
 * @param birthDate - Birth date in milliseconds (timestamp) or ISO date string (yyyy-mm-dd)
 * @param t - Optional translation function for Y/M/D labels
 * @returns Formatted age string
 */
export function getFormattedAge(
  birthDate: number | string,
  t?: (key: string, options?: { count?: number }) => string,
): string {
  const birthDateObj =
    typeof birthDate === 'string' ? parseISO(birthDate) : new Date(birthDate);
  const today = new Date();

  const { years, months, days } = decomposeDuration(birthDateObj, today);

  const translationKeys = {
    years: 'YEARS',
    months: 'MONTHS',
    days: 'DAYS',
  };

  const fallbackUnits = {
    years: ' years',
    months: ' months',
    days: ' days',
  };

  const totalDays = differenceInDays(today, birthDateObj);

  if (totalDays <= 90) {
    const dayUnit = t
      ? t(translationKeys.days, { count: totalDays })
      : fallbackUnits.days;
    return `${totalDays}${dayUnit}`;
  }

  const ageComponents: Array<[number, string, string]> =
    years >= 1
      ? [
          [years, translationKeys.years, fallbackUnits.years],
          [months, translationKeys.months, fallbackUnits.months],
          [days, translationKeys.days, fallbackUnits.days],
        ]
      : [
          [months, translationKeys.months, fallbackUnits.months],
          [days, translationKeys.days, fallbackUnits.days],
        ];

  const parts = ageComponents.map(([value, key, fallback]) => {
    const unit = t ? t(key, { count: value }) : fallback;
    return `${value}${unit}`;
  });

  return parts.join(' ');
}
/**
 * Sorts an array of objects by a date field
 * @param array - Array of objects to sort
 * @param dateField - The field name containing the date value
 * @param ascending - Sort order: true for ascending (oldest first), false for descending (newest first)
 * @returns sorted array
 */
/**
 * Mapping of FHIR/UCUM duration unit codes to their equivalent in days.
 * Used to convert duration values into a common unit for date calculations.
 */
export const DURATION_UNIT_TO_DAYS: Record<string, number> = {
  d: 1,
  wk: 7,
  mo: 30,
  a: 365,
  h: 1 / 24,
  min: 1 / 1440,
  s: 1 / 86400,
};

/**
 * Calculates an end date by adding a duration to a start date.
 * @param startDate - The start date (Date object or ISO string)
 * @param duration - The duration value
 * @param durationUnit - The FHIR/UCUM duration unit code (e.g., 'd', 'wk', 'mo')
 * @returns The calculated end date
 * @throws Error if the start date is invalid
 */
export const calculateEndDate = (
  startDate: Date | string,
  duration: number,
  durationUnit: string,
): Date => {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  // Validate that the date is valid
  if (isNaN(start.getTime())) {
    throw new Error(`Invalid date: ${startDate}`);
  }
  const daysMultiplier = DURATION_UNIT_TO_DAYS[durationUnit] ?? 1;
  const totalDays = duration * daysMultiplier;
  return addDays(start, totalDays);
};

/**
 * Checks whether two date ranges overlap.
 * Uses inclusive comparison: ranges that share an endpoint are considered overlapping.
 */
export const doDateRangesOverlap = (
  start1: Date,
  end1: Date,
  start2: Date,
  end2: Date,
): boolean => {
  return start1 <= end2 && start2 <= end1;
};

export function sortByDate(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  array: any[],
  dateField: string,
  ascending: boolean = false,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any[] {
  if (!array || !Array.isArray(array)) return [];

  return array.sort((a, b) => {
    const dateA = new Date(a[dateField]);
    const dateB = new Date(b[dateField]);

    // Handle invalid dates
    if (isNaN(dateA.getTime()) && isNaN(dateB.getTime())) return 0;
    if (isNaN(dateA.getTime())) return 1;
    if (isNaN(dateB.getTime())) return -1;

    const diff = dateA.getTime() - dateB.getTime();
    return ascending ? diff : -diff;
  });
}

/**
 * Converts 12-hour time format (with AM/PM) to 24-hour format
 * @param timeStr - Time string in 12-hour format (e.g., "02:30 PM", "11:45 AM")
 * @returns Time string in 24-hour format (e.g., "14:30", "11:45"), or empty string if invalid
 */
export function convertTo24HourFormat(timeStr: string): string {
  if (!timeStr?.trim()) return '';

  const parsed = parse(timeStr, 'hh:mm aa', new Date());
  if (!isValid(parsed)) return '';

  return format(parsed, 'HH:mm');
}

/**
 * Converts a time string in 12-hour format (with AM/PM) to total minutes since midnight.
 * Useful for time comparisons and calculations.
 * @param timeStr - Time string in 12-hour format (e.g., "09:00 AM", "02:30 PM")
 * @returns Total minutes since midnight, or null if the input is invalid
 */
export function getTimeInMinutes(timeStr: string): number | null {
  const time24 = convertTo24HourFormat(timeStr);
  if (!time24) return null;
  const [hours, minutes] = time24.split(':').map(Number);
  return hours * 60 + minutes;
}

export const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}T/.test(value);

/**
 * Formats a moment as the browser's local date/time followed by its long time
 * zone name, e.g. "6/15/2026, 10:00:00 AM Coordinated Universal Time". It is
 * shown beside the server time when the two clocks disagree, so it follows the
 * browser locale rather than the configured Bahmni date format. The legacy
 * login took the last word of Date.toString() instead, which cut a long zone
 * name down to "ime"; this keeps the whole name.
 */
export function formatBrowserDateTimeWithZone(now: Date = new Date()): string {
  // The long zone name is the one Date.toString() puts in trailing parentheses.
  const zoneName =
    /\(([^)]+)\)\s*$/.exec(now.toString())?.[1] ??
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `${now.toLocaleString()} ${zoneName}`;
}
