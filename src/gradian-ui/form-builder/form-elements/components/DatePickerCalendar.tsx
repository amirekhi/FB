'use client';

import React, { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import type { Locale as DayPickerLocale } from 'react-day-picker';
import { type DateRange } from 'react-day-picker';
import { format, addDays, addMonths, addYears, isSameDay, setHours, setMinutes, setSeconds } from 'date-fns';
import { Calendar as CalendarIcon, CalendarX2 } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';
import { baseInputClasses, getLabelClasses, errorTextClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import { Select } from './Select';
import { CalendarCaptionDropdown } from './CalendarCaptionDropdown';
import { MinusPositiveToggle } from './MinusPositiveToggle';
import { NumberInputAnimated } from './NumberInputAnimated';
import { CopyContent } from './CopyContent';
import { getLocale, toLocalNoon } from '@/gradian-ui/shared/utils/date-utils';
import { getDayPickerLocaleAndDir, getGregorianDayPickerLocaleAndDir } from '@/gradian-ui/shared/utils/date-picker-locale';
import { getDateForCalendar, PersianDate } from '@/gradian-ui/shared/utils/persian-date';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { getCalendarWeekDefaults } from '@/gradian-ui/shared/utils/language-availables';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { DIALOG_PORTAL_OVERLAY_Z } from '@/components/ui/dialog';

export type DatePickerCalendarMode = 'single' | 'range';
export type DatePickerCalendarTimeInput = false | true | 'startEnd';

export type WeekdayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

const WEEKDAY_TO_NUM: Record<WeekdayKey, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

/** Default range when minDate/maxDate omitted — keeps month/year dropdowns small (was 1900→+10yr, very heavy on open). */
const DEFAULT_RANGE_YEARS_BACK = 80;
const DEFAULT_RANGE_YEARS_FORWARD = 10;

export interface DatePickerCalendarPreset {
  label: string;
  /** When set, label is translated using this key; otherwise label is shown as-is. */
  translationKey?: string;
  getValue: () => Date | DateRange;
}

const DEFAULT_PRESETS: DatePickerCalendarPreset[] = [
  { label: 'Today', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_TODAY, getValue: () => new Date() },
  { label: 'Tomorrow', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_TOMORROW, getValue: () => addDays(new Date(), 1) },
  { label: 'In 3 days', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_IN_3_DAYS, getValue: () => addDays(new Date(), 3) },
  { label: 'In a week', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_IN_A_WEEK, getValue: () => addDays(new Date(), 7) },
  { label: 'In 2 weeks', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_IN_2_WEEKS, getValue: () => addDays(new Date(), 14) },
  { label: 'In a month', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_IN_ONE_MONTH, getValue: () => addMonths(new Date(), 1) },
  { label: 'In 3 months', translationKey: TRANSLATION_KEYS.DATE_PICKER_PRESET_IN_3_MONTHS, getValue: () => addMonths(new Date(), 3) },
];

export interface DatePickerCalendarProps {
  /** Locale from app (react-day-picker locale or code) */
  locale?: DayPickerLocale;
  /** Text direction from app */
  dir?: 'ltr' | 'rtl';
  /** Selection mode */
  mode?: DatePickerCalendarMode;
  /** When true, show Apply button to confirm; when false, selection applies immediately */
  showApply?: boolean;
  /** When false, hide the Clear Selection button. Defaults to true. */
  showClear?: boolean;
  /** Show month/year dropdowns */
  showSelectors?: boolean;
  /** Show week number column */
  showWeekNumber?: boolean;
  /** Time input: false, single time (true), or start/end (single date or range) */
  timeInput?: DatePickerCalendarTimeInput;
  /** Show preset buttons (e.g. Today, Tomorrow) */
  showPresets?: boolean;
  /** Custom presets when showPresets is true */
  presets?: DatePickerCalendarPreset[];
  /** Dates that cannot be selected */
  disabledDays?: Date[];
  /** Controlled value: single date or range. `null` = controlled empty (cleared). */
  value?: Date | DateRange | null | undefined;
  /** Change handler */
  onChange?: (value: Date | DateRange | undefined) => void;
  /** Placeholder for the trigger input */
  placeholder?: string;
  /** Label above the input */
  label?: string;
  /** Error message */
  error?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Required marker */
  required?: boolean;
  /** id for the trigger (accessibility) */
  id?: string;
  /** Additional class for the trigger */
  className?: string;
  /** Date format for display (default PP for single, PP–PP for range) */
  displayFormat?: string;
  /** First day of week (column). Defaults from calendar type (Shamsi→Sat, Gregorian→Sun). */
  firstWeekDay?: WeekdayKey;
  /** When true, days in holidayDays are shown with lighter text. */
  showHolidays?: boolean;
  /** Day-of-week keys to show as holidays (lighter) when showHolidays is true. Defaults: Shamsi Thu+Fri, Gregorian Sat+Sun. */
  holidayDays?: WeekdayKey[];
  /** Specific dates to show as holidays (lighter) when showHolidays is true. E.g. [new Date('2025-01-01'), ...]. */
  customHolidays?: Date[];
  /** When true, show a select in the popover to switch between Gregorian and Persian (Jalali) calendar. */
  allowChangeCalendar?: boolean;
  /** When true, show a "Today" button that jumps to the current month and selects today. */
  showToday?: boolean;
  /** Minimum selectable date; calendar navigation and month/year selector are limited to this range. */
  minDate?: Date;
  /** Maximum selectable date; calendar navigation and month/year selector are limited to this range. */
  maxDate?: Date;
  /** When true, renders a dynamic date calculation section (Today +/- offset by day/month/year). */
  showDateCalculation?: boolean;
  /** When true, renders calendar content inline (no trigger input/popover/drawer). */
  inline?: boolean;
  /**
   * Fires when the visible calendar month changes (e.g. next/prev month).
   * Useful when you want to sync external views with calendar navigation even if the selection doesn't change.
   */
  onDisplayedMonthChange?: (month: Date) => void;
  /** Fires when user switches between Gregorian/Persian calendar in the picker UI. */
  onCalendarTypeChange?: (calendarType: 'gregorian' | 'persian') => void;
  /** Controlled calendar type when allowChangeCalendar is true. */
  calendarType?: 'gregorian' | 'persian';
}

type DateCalculationUnit = 'day' | 'month' | 'year';

function formatDateForDisplay(
  value: Date | DateRange | undefined,
  mode: DatePickerCalendarMode,
  localeCode?: string,
  displayFormat?: string
): string {
  if (!value) return '';
  const df = displayFormat ?? (mode === 'range' ? 'PP' : 'PP');
  const locale = getLocale(localeCode);
  if (mode === 'single' && value instanceof Date) {
    return format(value, df, { locale });
  }
  if (mode === 'range' && typeof value === 'object' && 'from' in value) {
    const r = value as DateRange;
    if (r.from && r.to) {
      return `${format(r.from, df, { locale })} – ${format(r.to, df, { locale })}`;
    }
    if (r.from) return format(r.from, df, { locale });
  }
  return '';
}

function applyTimeToDate(date: Date, timeStr: string): Date {
  const [h = 0, m = 0, s = 0] = timeStr.split(':').map(Number);
  const d = setSeconds(setMinutes(setHours(date, h), m), s);
  return d;
}

function getStartOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function getEndOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function getMonthFromSelection(
  selection: Date | DateRange | undefined,
  dateLib?: ReturnType<typeof getDayPickerLocaleAndDir>['dateLib']
): Date | undefined {
  if (!selection) return undefined;
  if (selection instanceof Date) {
    return dateLib ? dateLib.startOfMonth(selection) : getStartOfMonth(selection);
  }
  const r = selection as DateRange;
  if (!r.from) return undefined;
  return dateLib ? dateLib.startOfMonth(r.from) : getStartOfMonth(r.from);
}

function normalizeCalendarDay(
  date: Date | undefined,
  dateLib?: ReturnType<typeof getDayPickerLocaleAndDir>['dateLib']
): Date | undefined {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) return undefined;
  return dateLib ? dateLib.startOfDay(date) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Date-only selections use local noon so consumers that serialize with
 * `toISOString().slice(0, 10)` keep the same calendar day in positive UTC offsets (e.g. Iran).
 */
function commitDateOnly(date: Date): Date {
  return toLocalNoon(date);
}

function commitSelectionWithoutTime(
  selected: Date | DateRange | undefined,
  mode: DatePickerCalendarMode
): Date | DateRange | undefined {
  if (!selected) return undefined;
  if (mode === 'single' && selected instanceof Date) return commitDateOnly(selected);
  if (mode === 'range' && typeof selected === 'object' && 'from' in selected) {
    const r = selected as DateRange;
    return {
      from: r.from ? commitDateOnly(r.from) : undefined,
      to: r.to ? commitDateOnly(r.to) : undefined,
    };
  }
  return selected;
}

function normalizeCalendarSelection(
  value: Date | DateRange | undefined,
  dateLib?: ReturnType<typeof getDayPickerLocaleAndDir>['dateLib']
): Date | DateRange | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return normalizeCalendarDay(value, dateLib);
  const r = value as DateRange;
  return {
    from: normalizeCalendarDay(r.from, dateLib),
    to: normalizeCalendarDay(r.to, dateLib),
  };
}

function addByCalendarUnit(
  baseDate: Date,
  unit: DateCalculationUnit,
  signedOffset: number,
  usePersianCalendar: boolean,
  jalaliDateLib?: ReturnType<typeof getDayPickerLocaleAndDir>['dateLib']
): Date {
  if (!Number.isFinite(signedOffset) || signedOffset === 0) return baseDate;
  if (!usePersianCalendar || !jalaliDateLib) {
    if (unit === 'month') return addMonths(baseDate, signedOffset);
    if (unit === 'year') return addYears(baseDate, signedOffset);
    return addDays(baseDate, signedOffset);
  }
  if (unit === 'day') return addDays(baseDate, signedOffset);

  const p = getDateForCalendar(baseDate, 'fa-IR');
  const y = p.getFullYear();
  const m = p.getMonth();
  const d = p.getDate();
  if (unit === 'year') {
    return jalaliDateLib.newDate(y + signedOffset, m, d);
  }
  return jalaliDateLib.newDate(y, m + signedOffset, d);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local HH:mm for `<input type="time">` and apply-time merge. */
function formatTimeHm(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function hasCommittedSelection(
  v: Date | DateRange | undefined,
  mode: DatePickerCalendarMode
): boolean {
  if (v === undefined) return false;
  if (mode === 'single') return v instanceof Date && !isNaN(v.getTime());
  const r = v as DateRange;
  return Boolean(r?.from);
}

function formatJalaliIso(date: Date): string {
  const p = getDateForCalendar(date, 'fa-IR');
  return `${p.getFullYear()}-${pad2(p.getMonth() + 1)}-${pad2(p.getDate())}`;
}

function formatJalaliSlash(date: Date): string {
  const p = getDateForCalendar(date, 'fa-IR');
  return `${p.getFullYear()}/${pad2(p.getMonth() + 1)}/${pad2(p.getDate())}`;
}

function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (digit) => String.fromCharCode(0x06f0 + Number(digit)));
}

export function DatePickerCalendar({
  locale,
  dir,
  mode = 'single',
  showApply = true,
  showClear = true,
  showSelectors = true,
  showWeekNumber = false,
  timeInput = false,
  showPresets = false,
  presets = DEFAULT_PRESETS,
  disabledDays = [],
  value,
  onChange,
  placeholder,
  label,
  error,
  disabled = false,
  required = false,
  id,
  className,
  displayFormat,
  firstWeekDay: firstWeekDayProp,
  showHolidays = false,
  holidayDays: holidayDaysProp,
  customHolidays = [],
  allowChangeCalendar = false,
  showToday = false,
  minDate,
  maxDate,
  showDateCalculation = false,
  inline = false,
  onDisplayedMonthChange,
  onCalendarTypeChange,
  calendarType: calendarTypeProp,
}: DatePickerCalendarProps) {
  const alternateCalendar = (process.env.NEXT_PUBLIC_ALTERNATE_CALENDAR ?? process.env.ALTERNATE_CALENDAR)?.toLowerCase();
  const showAlternateShamsi = alternateCalendar === 'shamsi';

  const storeLanguage = useLanguageStore((s) => s.language);
  const appLanguage = storeLanguage ?? useLanguageStore.getState().getLanguage();
  const defaultLang = getDefaultLanguage();
  const appLocaleOptions = useMemo(() => getDayPickerLocaleAndDir(appLanguage), [appLanguage]);
  const gregorianAppLocaleOptions = useMemo(() => getGregorianDayPickerLocaleAndDir(appLanguage), [appLanguage]);
  const { locale: appDayPickerLocale, dir: appDir, dateLib: appDateLib, numerals: appNumerals } = appLocaleOptions;

  const jalaliOptions = useMemo(() => getDayPickerLocaleAndDir('fa'), []);

  const [internalCalendarType, setInternalCalendarType] = useState<'gregorian' | 'persian'>(() =>
    calendarTypeProp ?? (appDateLib ? 'persian' : 'gregorian')
  );
  const isCalendarTypeControlled = calendarTypeProp !== undefined;
  const calendarType = isCalendarTypeControlled ? calendarTypeProp : internalCalendarType;
  const weekDefaults = useMemo(
    () => getCalendarWeekDefaults(calendarType === 'persian' ? 'jalali' : 'gregorian'),
    [calendarType],
  );
  const firstWeekDay = firstWeekDayProp ?? (weekDefaults.firstWeekDay as WeekdayKey);
  const holidayDays =
    holidayDaysProp ?? ([...weekDefaults.holidayDays] as WeekdayKey[]);

  const handleCalendarTypeChange = React.useCallback(
    (next: 'gregorian' | 'persian') => {
      if (!isCalendarTypeControlled) {
        setInternalCalendarType(next);
        return;
      }
      onCalendarTypeChange?.(next);
    },
    [isCalendarTypeControlled, onCalendarTypeChange],
  );

  const isPersianCalendar = allowChangeCalendar
    ? calendarType === 'persian'
    : Boolean(appDateLib);

  const resolvedLocale = isPersianCalendar
    ? jalaliOptions.locale
    : (locale ?? gregorianAppLocaleOptions.locale ?? appDayPickerLocale);
  const resolvedDir = isPersianCalendar ? jalaliOptions.dir : (dir ?? gregorianAppLocaleOptions.dir ?? appDir);
  const resolvedDateLib = isPersianCalendar
    ? allowChangeCalendar
      ? jalaliOptions.dateLib
      : appDateLib
    : undefined;
  const resolvedNumerals = isPersianCalendar
    ? allowChangeCalendar
      ? jalaliOptions.numerals
      : appNumerals
    : undefined;

  const [open, setOpen] = useState(false);
  // `null` means controlled-empty so clear does not flip the field to uncontrolled
  // (which previously left a stale internalValue on screen).
  const isControlled = value !== undefined;
  const controlledValue = value ?? undefined;
  const [internalValue, setInternalValue] = useState<Date | DateRange | undefined>(
    () => controlledValue,
  );
  const effectiveValue = isControlled ? controlledValue : internalValue;
  const [pending, setPending] = useState<Date | DateRange | undefined>(() => controlledValue);
  const [calendarMonth, setCalendarMonth] = useState<Date | undefined>(undefined);
  const prevCalendarTypeRef = useRef(calendarType);
  const [timeStart, setTimeStart] = useState<string>(() => {
    if (timeInput === true) {
      if (value instanceof Date) return formatTimeHm(value);
      return formatTimeHm(new Date());
    }
    if (timeInput === 'startEnd') {
      if (value && typeof value === 'object' && 'from' in value && (value as DateRange).from) {
        return formatTimeHm((value as DateRange).from!);
      }
      return formatTimeHm(new Date());
    }
    if (mode === 'single' && value instanceof Date) return formatTimeHm(value);
    if (mode === 'range' && value && typeof value === 'object' && 'from' in value) {
      const from = (value as DateRange).from;
      if (from) return formatTimeHm(from);
    }
    return '00:00';
  });
  const [timeEnd, setTimeEnd] = useState<string>(() => {
    if (timeInput === 'startEnd') {
      if (value && typeof value === 'object' && 'to' in value && (value as DateRange).to) {
        return formatTimeHm((value as DateRange).to!);
      }
      return formatTimeHm(new Date());
    }
    if (mode === 'range' && value && typeof value === 'object' && 'to' in value) {
      const to = (value as DateRange).to;
      if (to) return formatTimeHm(to);
    }
    return '23:59';
  });
  const [timeError, setTimeError] = useState<string | undefined>(undefined);
  const [dateCalcDirection, setDateCalcDirection] = useState<'plus' | 'minus'>('plus');
  const [dateCalcUnit, setDateCalcUnit] = useState<DateCalculationUnit>('day');
  const [dateCalcOffset, setDateCalcOffset] = useState<number>(0);

  const [isSmOrNarrower, setIsSmOrNarrower] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 639px)').matches;
  });
  useLayoutEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsSmOrNarrower(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const { resolvedTheme } = useTheme();
  const [hasDom, setHasDom] = useState(false);
  useEffect(() => setHasDom(true), []);
  const tailwindDark =
    hasDom &&
    typeof document !== 'undefined' &&
    (document.documentElement.classList.contains('dark') ||
      document.body.classList.contains('dark'));
  // Avoid hydration mismatches: prefer Tailwind dark mode classes over theme-dependent inline styles.
  // Keep isDark for potential logic, but do not use it to compute SSR-visible style attributes.
  const isDark = resolvedTheme === 'dark' || tailwindDark;

  const localeCode = resolvedLocale?.code ?? appLanguage;
  const presetLabelLang = isPersianCalendar ? 'fa' : appLanguage;
  const resolvedPlaceholder = placeholder ?? getT(TRANSLATION_KEYS.DATE_PICKER_PLACEHOLDER, appLanguage, defaultLang);
  const displayValue = useMemo(() => {
    const formatG = (d: Date) => format(d, 'yyyy-MM-dd');
    const formatP = (d: Date) => formatJalaliSlash(d);

    const formatPrimary = (d: Date) => (isPersianCalendar ? formatP(d) : formatG(d));
    const formatAlternate = (d: Date) => (isPersianCalendar ? formatG(d) : formatP(d));

    const buildValue = (v: Date | DateRange | undefined, formatter: (d: Date) => string): string => {
      if (!v) return '';
      if (mode === 'single' && v instanceof Date) return formatter(v);
      if (mode === 'range' && typeof v === 'object' && 'from' in v) {
        const r = v as DateRange;
        if (r.from && r.to) return `${formatter(r.from)} – ${formatter(r.to)}`;
        if (r.from) return formatter(r.from);
      }
      return '';
    };

    const base = buildValue(effectiveValue, formatPrimary);
    const alt = showAlternateShamsi ? buildValue(effectiveValue, formatAlternate) : '';
    const withAlt = showAlternateShamsi && base && alt ? `${base} (${alt})` : base;

    if (mode === 'single' && timeInput === 'startEnd' && base && timeStart.trim() && timeEnd.trim()) {
      return `${withAlt} ${timeStart} – ${timeEnd}`;
    }
    if (mode === 'single' && timeInput === true && base && effectiveValue instanceof Date) {
      return `${withAlt} ${formatTimeHm(effectiveValue)}`;
    }
    return withAlt;
  }, [
    effectiveValue,
    mode,
    localeCode,
    displayFormat,
    timeInput,
    timeStart,
    timeEnd,
    isPersianCalendar,
    showAlternateShamsi,
  ]);

  const startMonth = useMemo(() => {
    if (minDate) {
      return resolvedDateLib ? resolvedDateLib.startOfMonth(minDate) : getStartOfMonth(minDate);
    }
    const now = new Date();
    if (resolvedDateLib) {
      const nowJalali = getDateForCalendar(now, 'fa-IR');
      const jalaliYear = nowJalali.getFullYear();
      const startY = Math.max(1300, jalaliYear - DEFAULT_RANGE_YEARS_BACK);
      return resolvedDateLib.startOfMonth(resolvedDateLib.newDate(startY, 0, 1));
    }
    return getStartOfMonth(new Date(now.getFullYear() - DEFAULT_RANGE_YEARS_BACK, 0, 1));
  }, [minDate, resolvedDateLib]);
  const endMonth = useMemo(() => {
    if (maxDate) {
      return resolvedDateLib ? resolvedDateLib.endOfMonth(maxDate) : getEndOfMonth(maxDate);
    }
    const now = new Date();
    if (resolvedDateLib) {
      const nowJalali = getDateForCalendar(now, 'fa-IR');
      const jalaliYear = nowJalali.getFullYear();
      return resolvedDateLib.endOfMonth(
        resolvedDateLib.newDate(jalaliYear + DEFAULT_RANGE_YEARS_FORWARD, 11, 1)
      );
    }
    return getEndOfMonth(new Date(now.getFullYear() + DEFAULT_RANGE_YEARS_FORWARD, 11, 1));
  }, [maxDate, resolvedDateLib]);

  const startOfDayLocal = useCallback((d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()), []);
  const disabledMatcher = useMemo(() => {
    const minMaxMatcher =
      minDate != null || maxDate != null
        ? (date: Date) => {
            const day = startOfDayLocal(date);
            if (minDate != null && day < startOfDayLocal(minDate)) return true;
            if (maxDate != null && day > startOfDayLocal(maxDate)) return true;
            return false;
          }
        : undefined;
    const daysMatcher =
      disabledDays.length > 0 ? (date: Date) => disabledDays.some((d) => isSameDay(d, date)) : undefined;
    if (!minMaxMatcher && !daysMatcher) return undefined;
    return (date: Date) => (minMaxMatcher?.(date) ?? false) || (daysMatcher?.(date) ?? false);
  }, [minDate, maxDate, disabledDays, startOfDayLocal]);

  const weekStartsOn = WEEKDAY_TO_NUM[firstWeekDay] ?? 6;

  const holidayModifiers = useMemo(() => {
    if (!showHolidays) return undefined;
    const weekdayNums = holidayDays.map((d) => WEEKDAY_TO_NUM[d]).filter((n) => n !== undefined);
    const hasWeekdayHolidays = weekdayNums.length > 0;
    const hasCustomHolidays = customHolidays.length > 0;
    if (!hasWeekdayHolidays && !hasCustomHolidays) return undefined;
    const matcher = (date: Date) => {
      if (hasWeekdayHolidays && weekdayNums.includes(date.getDay())) return true;
      if (hasCustomHolidays && customHolidays.some((d) => isSameDay(d, date))) return true;
      return false;
    };
    return { holiday: matcher };
  }, [showHolidays, holidayDays, customHolidays]);

  const holidayModifiersClassNames = useMemo(
    () =>
      showHolidays && (holidayDays.length > 0 || customHolidays.length > 0)
        ? { holiday: '!text-slate-400 dark:!text-slate-500 opacity-80' }
        : undefined,
    [showHolidays, holidayDays, customHolidays]
  );

  const handleSelect = useCallback(
    (selected: Date | DateRange | undefined) => {
      if (showApply) {
        setPending(selected);
        setTimeError(undefined);
        const month = getMonthFromSelection(selected, resolvedDateLib);
        if (month) setCalendarMonth(month);
        return;
      }
      // DayPicker toggles off when re-clicking the selected day; ignore that when the field was never committed.
      if (selected === undefined && !hasCommittedSelection(effectiveValue, mode)) {
        return;
      }
      if (timeInput === 'startEnd' && (timeStart.trim() === '' || timeEnd.trim() === '')) {
        setTimeError(getT(TRANSLATION_KEYS.DATE_PICKER_ERROR_START_END_TIME_REQUIRED, appLanguage, defaultLang));
        return;
      }
      if (mode === 'single' && selected instanceof Date) {
        let final = selected;
        if (timeInput === true) {
          final = applyTimeToDate(selected, timeStart);
        } else if (timeInput === 'startEnd') {
          final = applyTimeToDate(selected, timeStart);
        } else {
          final = commitDateOnly(selected);
        }
        setOpen(false);
        if (!isControlled) setInternalValue(final);
        startTransition(() => {
          onChange?.(final);
        });
        return;
      }
      if (mode === 'range' && selected && typeof selected === 'object') {
        let from = (selected as DateRange).from;
        let to = (selected as DateRange).to;
        if (timeInput === 'startEnd' && from) {
          from = applyTimeToDate(from, timeStart);
          if (to) to = applyTimeToDate(to, timeEnd);
        } else if (!timeInput) {
          if (from) from = commitDateOnly(from);
          if (to) to = commitDateOnly(to);
        }
        setOpen(false);
        if (!isControlled) setInternalValue({ from, to });
        startTransition(() => {
          onChange?.({ from, to });
        });
        return;
      }
      const committed = !timeInput ? commitSelectionWithoutTime(selected, mode) : selected;
      setOpen(false);
      if (!isControlled) setInternalValue(committed);
      startTransition(() => {
        onChange?.(committed);
      });
    },
    [showApply, mode, timeInput, timeStart, timeEnd, onChange, appLanguage, defaultLang, isControlled, resolvedDateLib, effectiveValue]
  );

  /** Commit a prepared selection (shared by Apply + presets). */
  const commitSelection = useCallback(
    (selection: Date | DateRange | undefined) => {
      if (selection === undefined) {
        setPending(undefined);
        setInternalValue(undefined);
        setOpen(false);
        startTransition(() => {
          onChange?.(undefined);
        });
        return;
      }

      if (timeInput === true && timeStart.trim() === '') {
        setTimeError(getT(TRANSLATION_KEYS.DATE_PICKER_ERROR_TIME_REQUIRED, appLanguage, defaultLang));
        return;
      }
      if (timeInput === 'startEnd' && (timeStart.trim() === '' || timeEnd.trim() === '')) {
        setTimeError(
          getT(TRANSLATION_KEYS.DATE_PICKER_ERROR_START_END_TIME_REQUIRED, appLanguage, defaultLang),
        );
        return;
      }

      let final: Date | DateRange = selection;
      if (mode === 'single' && selection instanceof Date) {
        if (timeInput === true || timeInput === 'startEnd') {
          final = applyTimeToDate(selection, timeStart);
        } else {
          final = commitDateOnly(selection);
        }
      } else if (mode === 'range' && typeof selection === 'object' && 'from' in selection) {
        let from = selection.from;
        let to = selection.to;
        if (timeInput === 'startEnd') {
          if (from) from = applyTimeToDate(from, timeStart);
          if (to) to = applyTimeToDate(to, timeEnd);
        } else if (!timeInput) {
          if (from) from = commitDateOnly(from);
          if (to) to = commitDateOnly(to);
        }
        final = { from, to };
      } else if (!timeInput) {
        final = commitSelectionWithoutTime(selection, mode) ?? selection;
      }

      setTimeError(undefined);
      setPending(final);
      setOpen(false);
      if (!isControlled) setInternalValue(final);
      startTransition(() => {
        onChange?.(final);
      });
    },
    [
      appLanguage,
      defaultLang,
      isControlled,
      mode,
      onChange,
      timeEnd,
      timeInput,
      timeStart,
    ],
  );

  const handleApply = useCallback(() => {
    commitSelection(pending);
  }, [commitSelection, pending]);

  const handleClear = useCallback(() => {
    setPending(undefined);
    setInternalValue(undefined);
    setTimeError(undefined);
    if (timeInput === true) {
      setTimeStart(formatTimeHm(new Date()));
    } else if (timeInput === 'startEnd') {
      const hm = formatTimeHm(new Date());
      setTimeStart(hm);
      setTimeEnd(hm);
    }
    setOpen(false);
    startTransition(() => {
      onChange?.(undefined);
    });
  }, [timeInput, onChange]);

  const handlePresetClick = useCallback(
    (preset: DatePickerCalendarPreset) => {
      let v: Date | DateRange | undefined = preset.getValue();
      if (mode === 'range' && v instanceof Date) {
        v = { from: v, to: v };
      }
      if (!timeInput) {
        v = commitSelectionWithoutTime(v, mode);
      } else if (v instanceof Date) {
        // Keep calendar day; time stamped in commitSelection.
        v = normalizeCalendarDay(v, resolvedDateLib) ?? v;
      } else if (v && typeof v === 'object' && 'from' in v) {
        v = normalizeCalendarSelection(v, resolvedDateLib) as DateRange;
      }

      const month = getMonthFromSelection(v, resolvedDateLib);
      if (month) setCalendarMonth(month);

      // Always paint the calendar with the preset first…
      setPending(v);
      // …then commit immediately so shortcuts don't require a second Apply tap.
      commitSelection(v);
    },
    [commitSelection, mode, resolvedDateLib, timeInput],
  );

  const handleTodayClick = useCallback(() => {
    const today = new Date();
    const hm = formatTimeHm(today);
    if (timeInput === true) {
      setTimeStart(hm);
      setTimeError(undefined);
    } else if (timeInput === 'startEnd') {
      setTimeStart(hm);
      setTimeEnd(hm);
      setTimeError(undefined);
    }
    const startOfTodayMonth = resolvedDateLib
      ? resolvedDateLib.startOfMonth(today)
      : getStartOfMonth(today);
    setCalendarMonth(startOfTodayMonth);
    if (mode === 'single') {
      const pendingToday = timeInput ? today : commitDateOnly(today);
      setPending(pendingToday);
      if (!showApply) {
        const finalSingle =
          timeInput === true
            ? applyTimeToDate(today, hm)
            : timeInput === 'startEnd'
              ? applyTimeToDate(today, hm)
              : commitDateOnly(today);
        setOpen(false);
        if (!isControlled) setInternalValue(finalSingle);
        startTransition(() => {
          onChange?.(finalSingle);
        });
      }
    } else {
      const fromPending = timeInput ? today : commitDateOnly(today);
      const toPending = timeInput ? today : commitDateOnly(today);
      setPending({ from: fromPending, to: toPending });
      if (!showApply) {
        let from = fromPending;
        let to = toPending;
        if (timeInput === 'startEnd') {
          from = applyTimeToDate(today, hm);
          to = applyTimeToDate(today, hm);
        }
        setOpen(false);
        if (!isControlled) setInternalValue({ from, to });
        startTransition(() => {
          onChange?.({ from, to });
        });
      }
    }
  }, [mode, showApply, onChange, resolvedDateLib, isControlled, timeInput]);

  React.useEffect(() => {
    if (!isControlled) return;
    setInternalValue(controlledValue);
    setPending(controlledValue);
  }, [controlledValue, isControlled]);

  React.useEffect(() => {
    if (!allowChangeCalendar || prevCalendarTypeRef.current === calendarType) return;
    prevCalendarTypeRef.current = calendarType;
    if (!isCalendarTypeControlled) {
      onCalendarTypeChange?.(calendarType);
    }
    const draft = pending ?? effectiveValue;
    const anchorDate =
      mode === 'single' && draft instanceof Date
        ? draft
        : mode === 'range' && draft && typeof draft === 'object' && 'from' in draft
          ? (draft as DateRange).from
          : new Date();
    const monthAnchor =
      anchorDate instanceof Date
        ? resolvedDateLib
          ? resolvedDateLib.startOfMonth(anchorDate)
          : getStartOfMonth(anchorDate)
        : resolvedDateLib
          ? resolvedDateLib.startOfMonth(new Date())
          : getStartOfMonth(new Date());
    setCalendarMonth(monthAnchor);
  }, [calendarType, allowChangeCalendar, resolvedDateLib, mode, pending, effectiveValue, isCalendarTypeControlled, onCalendarTypeChange]);

  React.useEffect(() => {
    if (!isControlled || controlledValue === undefined) return;
    if (timeInput !== true && timeInput !== 'startEnd') return;
    if (mode === 'single' && controlledValue instanceof Date) {
      setTimeStart(formatTimeHm(controlledValue));
    } else if (
      mode === 'range' &&
      controlledValue &&
      typeof controlledValue === 'object' &&
      'from' in controlledValue
    ) {
      const r = controlledValue as DateRange;
      if (r.from) setTimeStart(formatTimeHm(r.from));
      if (timeInput === 'startEnd' && r.to) setTimeEnd(formatTimeHm(r.to));
    }
  }, [controlledValue, isControlled, mode, timeInput]);

  /** Draft (pending) applies while the overlay is open or inline; when closed, rely on committed value only. */
  const useDraftSelection = inline || open;

  const prevOpenRef = useRef(false);
  React.useLayoutEffect(() => {
    if (!inline) return;
    if (!hasCommittedSelection(effectiveValue, mode)) {
      if (timeInput === true || timeInput === 'startEnd') {
        // Keep existing pending draft; don't allocate a fresh `now` each layout.
        setPending((prev) => {
          if (mode === 'single' && prev instanceof Date) return prev;
          if (mode === 'range' && prev && typeof prev === 'object' && 'from' in prev) {
            return prev;
          }
          const now = new Date();
          return mode === 'single' ? now : { from: now, to: now };
        });
      } else {
        setPending((prev) => (prev === undefined ? prev : undefined));
      }
    } else {
      setPending((prev) => (prev === effectiveValue ? prev : effectiveValue));
      if (mode === 'single' && effectiveValue instanceof Date && timeInput === true) {
        setTimeStart(formatTimeHm(effectiveValue));
      } else if (mode === 'range' && effectiveValue && typeof effectiveValue === 'object' && 'from' in effectiveValue) {
        const r = effectiveValue as DateRange;
        if (r.from) setTimeStart(formatTimeHm(r.from));
        if (timeInput === 'startEnd' && r.to) setTimeEnd(formatTimeHm(r.to));
      }
    }
  }, [inline, effectiveValue, mode, timeInput]);

  React.useLayoutEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;

    if (justOpened) {
      if (!hasCommittedSelection(effectiveValue, mode)) {
        if (timeInput === true || timeInput === 'startEnd') {
          const now = new Date();
          const hm = formatTimeHm(now);
          setPending(mode === 'single' ? now : { from: now, to: now });
          setTimeStart(hm);
          if (timeInput === 'startEnd') setTimeEnd(hm);
          setTimeError(undefined);
        } else {
          setPending(undefined);
        }
      } else {
        setPending(effectiveValue);
        if (mode === 'single' && effectiveValue instanceof Date && timeInput === true) {
          setTimeStart(formatTimeHm(effectiveValue));
        } else if (mode === 'range' && effectiveValue && typeof effectiveValue === 'object' && 'from' in effectiveValue) {
          const r = effectiveValue as DateRange;
          if (r.from) setTimeStart(formatTimeHm(r.from));
          if (timeInput === 'startEnd' && r.to) setTimeEnd(formatTimeHm(r.to));
        }
      }

      const selectionForMonth = hasCommittedSelection(effectiveValue, mode) ? effectiveValue : new Date();
      const target =
        getMonthFromSelection(selectionForMonth, resolvedDateLib) ??
        (resolvedDateLib != null ? resolvedDateLib.startOfMonth(new Date()) : getStartOfMonth(new Date()));
      const clamped =
        startMonth != null && target < startMonth
          ? startMonth
          : endMonth != null && target > endMonth
            ? endMonth
            : target;
      setCalendarMonth(clamped);
    }
  }, [open, effectiveValue, mode, timeInput, startMonth, endMonth, resolvedDateLib]);

  const selectedSingleRaw =
    mode === 'single'
      ? ((useDraftSelection ? (pending ?? effectiveValue) : effectiveValue) as Date | undefined)
      : undefined;
  const selectedRangeRaw =
    mode === 'range'
      ? ((useDraftSelection ? (pending ?? effectiveValue) : effectiveValue) as DateRange | undefined)
      : undefined;
  const selectedSingle = useMemo(
    () => normalizeCalendarDay(selectedSingleRaw, resolvedDateLib),
    [selectedSingleRaw, resolvedDateLib]
  );
  const selectedRange = useMemo(
    () => normalizeCalendarSelection(selectedRangeRaw, resolvedDateLib) as DateRange | undefined,
    [selectedRangeRaw, resolvedDateLib]
  );
  const calendarToday = useMemo(
    () => (resolvedDateLib ? resolvedDateLib.today() : new Date()),
    [resolvedDateLib]
  );

  const defaultCalendarMonth =
    selectedSingle ??
    (selectedRange && typeof selectedRange === 'object' && 'from' in selectedRange
      ? selectedRange.from
      : undefined) ??
    new Date();
  const displayedMonth = calendarMonth ?? defaultCalendarMonth;
  const handleMonthChange = useCallback(
    (date: Date) => {
      const normalized =
        resolvedDateLib != null
          ? resolvedDateLib.startOfMonth(date)
          : getStartOfMonth(date);
      setCalendarMonth(normalized);
      onDisplayedMonthChange?.(normalized);
    },
    [resolvedDateLib, onDisplayedMonthChange]
  );
  const displayedMonthClamped =
    startMonth != null && displayedMonth < startMonth
      ? startMonth
      : endMonth != null && displayedMonth > endMonth
        ? endMonth
        : displayedMonth;

  const triggerClasses = cn(
    baseInputClasses,
    // Match TextInput / NumberInput value size (`text-xs`), not body `FONT_SIZE_FOR_TEXTS`.
    'min-h-10 flex items-center justify-between gap-2 text-xs text-start direction-auto cursor-pointer disabled:cursor-default',
    // Ensure nested Lucide SVG keeps size/color (some field classNames or resets hide unnamed svg)
    '[&>svg]:shrink-0 [&>svg]:h-4 [&>svg]:w-4',
    error &&
      inputErrorBorderClasses,
    className
  );

  const triggerButton = (
    <button
      type="button"
      id={id}
      disabled={disabled}
      className={triggerClasses}
      aria-label={resolvedPlaceholder}
      aria-expanded={open}
    >
      <span
        className={cn(
          'min-w-0 flex-1 truncate',
          displayValue ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
        )}
      >
        {displayValue || resolvedPlaceholder}
      </span>
      <CalendarIcon
        className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 pointer-events-none"
        aria-hidden
      />
    </button>
  );

  const calculationBaseDate = useMemo(() => {
    if (mode === 'single' && selectedSingle instanceof Date) return selectedSingle;
    if (mode === 'range' && selectedRange?.from instanceof Date) return selectedRange.from;
    return new Date();
  }, [mode, selectedSingle, selectedRange]);
  const calculatedDate = useMemo(() => {
    const safeOffset = Number.isFinite(dateCalcOffset) ? Math.max(0, Math.floor(dateCalcOffset)) : 0;
    const signedOffset = dateCalcDirection === 'minus' ? -safeOffset : safeOffset;
    return addByCalendarUnit(
      calculationBaseDate,
      dateCalcUnit,
      signedOffset,
      isPersianCalendar,
      resolvedDateLib
    );
  }, [dateCalcDirection, dateCalcOffset, dateCalcUnit, calculationBaseDate, isPersianCalendar, resolvedDateLib]);
  const usePersianCalc = isPersianCalendar;
  const calculatedJalaliIso = useMemo(() => formatJalaliIso(calculatedDate), [calculatedDate]);
  const calculatedGregorianIso = useMemo(() => format(calculatedDate, 'yyyy-MM-dd'), [calculatedDate]);
  const calculatedJalaliDisplay = useMemo(
    () => (usePersianCalc || appLanguage === 'fa' ? toPersianDigits(calculatedJalaliIso) : calculatedJalaliIso),
    [calculatedJalaliIso, usePersianCalc, appLanguage]
  );
  const calendarPersianLabel = getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_PERSIAN, appLanguage, defaultLang);
  const calendarGregorianLabel = getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_GREGORIAN, appLanguage, defaultLang);
  const calculationBaseIso = useMemo(
    () => (usePersianCalc ? formatJalaliIso(calculationBaseDate) : format(calculationBaseDate, 'yyyy-MM-dd')),
    [calculationBaseDate, usePersianCalc]
  );
  const calcUnitDayLabel = getT(TRANSLATION_KEYS.DATE_PICKER_CALC_UNIT_DAY, appLanguage, defaultLang);
  const calcUnitMonthLabel = getT(TRANSLATION_KEYS.DATE_PICKER_CALC_UNIT_MONTH, appLanguage, defaultLang);
  const calcUnitYearLabel = getT(TRANSLATION_KEYS.DATE_PICKER_CALC_UNIT_YEAR, appLanguage, defaultLang);
  const dateCalculationLabel = getT(TRANSLATION_KEYS.DATE_PICKER_LABEL_DATE_CALCULATION, appLanguage, defaultLang);
  const calculatedDatePreview = useMemo(() => {
    const unitLabel =
      dateCalcUnit === 'month'
        ? calcUnitMonthLabel
        : dateCalcUnit === 'year'
          ? calcUnitYearLabel
          : calcUnitDayLabel;
    return `Selected Date ${dateCalcDirection === 'minus' ? '-' : '+'} ${dateCalcOffset || 0} ${unitLabel}`;
  }, [dateCalcDirection, dateCalcOffset, dateCalcUnit, calcUnitDayLabel, calcUnitMonthLabel, calcUnitYearLabel]);

  const calendarCaptionComponents = useMemo(
    () => ({
      Dropdown: (dropdownProps: React.ComponentProps<typeof CalendarCaptionDropdown>) => (
        <CalendarCaptionDropdown {...dropdownProps} />
      ),
    }),
    [],
  );

  const draftOrCommitted = useDraftSelection ? (pending ?? effectiveValue) : effectiveValue;
  const canClearSelection =
    hasCommittedSelection(effectiveValue, mode) || hasCommittedSelection(draftOrCommitted, mode);

  const showToolbar =
    allowChangeCalendar || showApply || showClear || (showToday && !showApply);

  const calendarBody = (
    <>
      {showToolbar && (
        <div className="px-2 py-1.5 flex items-center gap-1.5 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          {allowChangeCalendar && (
            <div className="flex-1 min-w-0">
              <Select
                config={{ name: 'date-picker-calendar-type' }}
                value={calendarType}
                onValueChange={(v) => handleCalendarTypeChange(v as 'gregorian' | 'persian')}
                options={[
                  { id: 'gregorian', label: getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_GREGORIAN, appLanguage, defaultLang) },
                  { id: 'persian', label: getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_PERSIAN, appLanguage, defaultLang) },
                ]}
                size="sm"
                enableSearch={false}
                enableGrouping={false}
                sortAtoZ={false}
                allowClear={false}
                className="min-h-7 text-xs !rounded-full"
                aria-label={getT(TRANSLATION_KEYS.DATE_PICKER_LABEL_CALENDAR, appLanguage, defaultLang)}
              />
            </div>
          )}
          {!allowChangeCalendar && <div className="flex-1 min-w-0" />}
          {showClear && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 shrink-0 p-0 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              onClick={handleClear}
              disabled={!canClearSelection}
              aria-label={getT(TRANSLATION_KEYS.BUTTON_CLEAR_SELECTION, appLanguage, defaultLang)}
              title={getT(TRANSLATION_KEYS.BUTTON_CLEAR_SELECTION, appLanguage, defaultLang)}
            >
              <CalendarX2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          )}
          {showApply && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 shrink-0 px-2.5 text-xs"
              onClick={() => setOpen(false)}
            >
              {getT(TRANSLATION_KEYS.BUTTON_CANCEL, appLanguage, defaultLang)}
            </Button>
          )}
          {showApply ? (
            <Button
              type="button"
              size="sm"
              onClick={handleApply}
              className="h-7 shrink-0 px-2.5 text-xs !bg-slate-900 !text-white hover:!bg-slate-800 dark:!bg-slate-100 dark:!text-slate-900 dark:hover:!bg-white"
            >
              {getT(TRANSLATION_KEYS.BUTTON_APPLY, appLanguage, defaultLang)}
            </Button>
          ) : showToday ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleTodayClick}
              className="h-7 shrink-0 px-2.5 text-xs !bg-slate-900 !text-white hover:!bg-slate-800 dark:!bg-slate-100 dark:!text-slate-900 dark:hover:!bg-white"
            >
              {getT(TRANSLATION_KEYS.DATE_PICKER_TODAY, appLanguage, defaultLang)}
            </Button>
          ) : null}
        </div>
      )}
      <div
        data-date-picker-calendar-row
        className={cn(
          'w-full flex gap-1 rounded-b-xl items-center justify-center bg-white dark:bg-slate-800',
          mode === 'range' ? 'flex-row' : 'flex-col sm:flex-row'
        )}
      >
        <div
          className={cn(
            'p-1 rounded-t-xl sm:rounded-l-xl justify-center flex bg-white dark:bg-slate-800',
            mode === 'range' && 'overflow-x-auto min-w-0'
          )}
        >
          {mode === 'single' ? (
            <Calendar
              key={isPersianCalendar ? 'persian' : 'gregorian'}
              mode="single"
              required={required}
              locale={resolvedLocale}
              dir={resolvedDir}
              {...(resolvedDateLib && { dateLib: resolvedDateLib })}
              {...(resolvedNumerals && { numerals: resolvedNumerals })}
              selected={selectedSingle}
              onSelect={handleSelect}
              today={calendarToday}
              month={
                resolvedDateLib
                  ? resolvedDateLib.startOfMonth(displayedMonthClamped)
                  : getStartOfMonth(displayedMonthClamped)
              }
              onMonthChange={handleMonthChange}
              defaultMonth={selectedSingle}
              captionLayout={showSelectors ? 'dropdown' : 'label'}
              showWeekNumber={showWeekNumber}
              startMonth={startMonth}
              endMonth={endMonth}
              disabled={disabledMatcher}
              numberOfMonths={1}
              weekStartsOn={weekStartsOn as 0 | 1 | 2 | 3 | 4 | 5 | 6}
              modifiers={holidayModifiers}
              modifiersClassNames={holidayModifiersClassNames}
              components={calendarCaptionComponents}
              className="mx-auto rounded-lg border-0 p-1 [--rdp-day-width:1.75rem] [--rdp-day-height:1.75rem] [--rdp-day_button-width:1.75rem] [--rdp-day_button-height:1.75rem] [&_button[data-day]]:!text-[11px] [&_.rdp-weekday]:!text-[10px]"
            />
          ) : (
            <Calendar
              key={isPersianCalendar ? 'persian' : 'gregorian'}
              mode="range"
              required={false}
              locale={resolvedLocale}
              dir={resolvedDir}
              {...(resolvedDateLib && { dateLib: resolvedDateLib })}
              {...(resolvedNumerals && { numerals: resolvedNumerals })}
              selected={selectedRange}
              onSelect={handleSelect}
              today={calendarToday}
              month={
                resolvedDateLib
                  ? resolvedDateLib.startOfMonth(displayedMonthClamped)
                  : getStartOfMonth(displayedMonthClamped)
              }
              onMonthChange={handleMonthChange}
              defaultMonth={(selectedRange as DateRange)?.from}
              captionLayout="label"
              showWeekNumber={showWeekNumber}
              startMonth={startMonth}
              endMonth={endMonth}
              disabled={disabledMatcher}
              numberOfMonths={2}
              weekStartsOn={weekStartsOn as 0 | 1 | 2 | 3 | 4 | 5 | 6}
              modifiers={holidayModifiers}
              modifiersClassNames={holidayModifiersClassNames}
              className={cn(
                'mx-auto rounded-lg border-0 inline-flex p-1',
                '[--rdp-day-width:1.85rem] [--rdp-day-height:1.85rem] [--rdp-day_button-width:1.85rem] [--rdp-day_button-height:1.85rem] [--rdp-months-gap:0.75rem]',
                '[&_button[data-day]]:!text-[11px] [&_.rdp-weekday]:!text-[10px]'
              )}
            />
          )}
        </div>
        {(timeInput === true || timeInput === 'startEnd') && (
          <div className="flex flex-col gap-1 p-1.5 border-t sm:border-t-0 sm:border-s border-slate-200 dark:border-slate-700 min-w-[110px] bg-white dark:bg-slate-800">
            {timeInput === 'startEnd' ? (
              <>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {getT(TRANSLATION_KEYS.DATE_PICKER_LABEL_START, appLanguage, defaultLang)}
                </label>
                <input
                  type="time"
                  value={timeStart}
                  onChange={(e) => {
                    setTimeStart(e.target.value);
                    setTimeError(undefined);
                  }}
                  onClick={(e) => {
                    const target = e.currentTarget as HTMLInputElement;
                    if (typeof target.showPicker === 'function') {
                      try {
                        target.showPicker();
                      } catch {
                        // Ignore – not all browsers allow programmatic showPicker
                      }
                    }
                  }}
                  className={cn(baseInputClasses, 'min-h-7 text-xs')}
                />
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {getT(TRANSLATION_KEYS.DATE_PICKER_LABEL_END, appLanguage, defaultLang)}
                </label>
                <input
                  type="time"
                  value={timeEnd}
                  onChange={(e) => {
                    setTimeEnd(e.target.value);
                    setTimeError(undefined);
                  }}
                  onClick={(e) => {
                    const target = e.currentTarget as HTMLInputElement;
                    if (typeof target.showPicker === 'function') {
                      try {
                        target.showPicker();
                      } catch {
                        // Best-effort only
                      }
                    }
                  }}
                  className={cn(baseInputClasses, 'min-h-7 text-xs')}
                />
              </>
            ) : (
              <>
                <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {getT(TRANSLATION_KEYS.DATE_PICKER_LABEL_TIME, appLanguage, defaultLang)}
                </label>
                <input
                  type="time"
                  value={timeStart}
                  onChange={(e) => {
                    setTimeStart(e.target.value);
                    setTimeError(undefined);
                  }}
                  onClick={(e) => {
                    const target = e.currentTarget as HTMLInputElement;
                    if (typeof target.showPicker === 'function') {
                      try {
                        target.showPicker();
                      } catch {
                        // Ignore unsupported browsers
                      }
                    }
                  }}
                  className={cn(baseInputClasses, 'min-h-7 text-xs')}
                />
              </>
            )}
            {timeError && (
              <p className={errorTextClasses} role="alert">
                {timeError}
              </p>
            )}
          </div>
        )}
        {showPresets && (
          <div className="grid grid-cols-2 sm:flex sm:flex-col gap-1 p-1.5 border-t sm:border-t-0 sm:border-s border-slate-200 dark:border-slate-700 min-w-[100px] bg-white dark:bg-slate-800">
            {presets.map((preset) => {
              const presetValue = preset.getValue();
              const presetDay =
                presetValue instanceof Date
                  ? presetValue
                  : presetValue && typeof presetValue === 'object' && 'from' in presetValue
                    ? presetValue.from
                    : undefined;
              const active =
                Boolean(presetDay) &&
                ((mode === 'single' &&
                  selectedSingle instanceof Date &&
                  isSameDay(selectedSingle, presetDay!)) ||
                  (mode === 'range' &&
                    selectedRange?.from instanceof Date &&
                    isSameDay(selectedRange.from, presetDay!)));

              return (
                <Button
                  key={preset.label}
                  type="button"
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 w-full justify-start px-2 text-[11px]"
                  aria-pressed={active}
                  onClick={() => handlePresetClick(preset)}
                >
                  {preset.translationKey
                    ? getT(preset.translationKey, presetLabelLang, defaultLang)
                    : preset.label}
                </Button>
              );
            })}
          </div>
        )}
      </div>
      {showDateCalculation && (
        <div className="border-t border-slate-200 dark:border-slate-700 px-1.5 py-1.5 space-y-1 bg-white dark:bg-slate-800">
          <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 after:ms-0.5 after:content-[':']">
            {dateCalculationLabel}
          </div>
          <div className="grid grid-cols-[auto_auto_auto] items-center justify-center gap-x-1 w-full min-w-0">
            <MinusPositiveToggle
              value={dateCalcDirection}
              onChange={(value) => setDateCalcDirection(value)}
              compact
              className="h-7! min-w-[64px] shrink-0"
            />
            <div>
              <NumberInputAnimated
                min={0}
                step={1}
                value={dateCalcOffset}
                onChange={(next) => setDateCalcOffset(Number(next ?? 0))}
                controlSize="sm"
                digitMinCh={1}
                digitMaxCh={3}
                digitMotion={{ duration: 0.12, y: 6 }}
              />
            </div>
            <div className="shrink-0 w-[72px]">
              <Select
                config={{ name: `${id || 'date-picker'}-date-calc-unit`, label: '' }}
                value={dateCalcUnit}
                onValueChange={(v) => setDateCalcUnit(v as DateCalculationUnit)}
                options={[
                  { id: 'day', label: calcUnitDayLabel },
                  { id: 'month', label: calcUnitMonthLabel },
                  { id: 'year', label: calcUnitYearLabel },
                ]}
                allowClear={false}
                enableSearch={false}
                enableGrouping={false}
                sortAtoZ={false}
                size="sm"
                className="h-7! text-[11px] !rounded-full"
              />
            </div>
          </div>
          <div className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 px-1.5 py-1">
            <div className="flex w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-xs font-normal text-slate-800 dark:text-slate-100">
              <div className="flex min-w-0 items-center gap-0.5">
                <span className="shrink-0 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {calendarPersianLabel}
                </span>
                <span className="tabular-nums">{calculatedJalaliDisplay}</span>
                <CopyContent content={calculatedJalaliIso} />
              </div>
              <span className="h-3 w-px shrink-0 bg-slate-300 dark:bg-slate-600" aria-hidden />
              <div className="flex min-w-0 items-center gap-0.5">
                <span className="shrink-0 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {calendarGregorianLabel}
                </span>
                <span className="tabular-nums">{calculatedGregorianIso}</span>
                <CopyContent content={calculatedGregorianIso} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const calendarContent = (
    <div
      className={cn(
        'flex flex-col bg-white dark:bg-slate-800',
        !inline && 'max-h-[min(90dvh,36rem)] overflow-y-auto overscroll-contain'
      )}
    >
      {calendarBody}
    </div>
  );

  if (inline) {
    return (
      <div className="w-full" dir={resolvedDir}>
        {calendarContent}
      </div>
    );
  }

  return (
    <div className="w-full" dir={resolvedDir}>
      {label && (
        <label
          htmlFor={id}
          className={getLabelClasses({ error: Boolean(error), required, disabled })}
        >
          {label}
        </label>
      )}
      {isSmOrNarrower ? (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerTrigger asChild>{triggerButton}</DrawerTrigger>
          <DrawerContent
            // FormModal uses elevatedStack=2 (~10057). Default elevated drawer (~10051)
            // paints behind it — match PopupPicker and sit above nested form hosts.
            elevated
            elevatedStack={4}
            className="w-full max-w-full p-0 border-0 border-t rounded-t-[1.75rem] shadow-lg border-slate-200 dark:border-slate-700 overflow-hidden max-h-[90dvh] flex flex-col **:data-date-picker-calendar-row:self-center"
            style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
            dir={resolvedDir}
          >
            <DrawerTitle className="sr-only">
              {resolvedPlaceholder}
            </DrawerTitle>
            <div className="w-full min-h-0 flex-1 flex flex-col overflow-hidden">
              {calendarContent}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
          <PopoverContent
            dir={resolvedDir}
            // z-9999 sat below elevated FormModal (~10053+). Use the shared portal
            // overlay layer so the calendar paints above dialog content.
            className="z-[10150] w-auto p-0 border rounded-xl shadow-lg border-slate-200 dark:border-slate-700 overflow-hidden"
            style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
            align="start"
            sideOffset={4}
          >
            {calendarContent}
          </PopoverContent>
        </Popover>
      )}
      {error && (
        <p className={errorTextClasses} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

DatePickerCalendar.displayName = 'DatePickerCalendar';
