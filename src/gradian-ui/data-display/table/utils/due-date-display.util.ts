import { differenceInCalendarDays, startOfDay } from 'date-fns';
import { processFlowTranslationKeys } from '@/gradian-ui/shared/translations/process-flow';

/** Show near-due bell when remaining SLA window is at or below this fraction (20%). */
export const DUE_DATE_THRESHOLD_PERCENT = 0.2;

const OPEN_PROCESS_TASK_STATES = new Set(['open', 'active', 'waiting', 'running']);

/** End-of-day clock used by {@link normalizeDueDateForDisplay} for date-only values. */
export function isDueDateEndOfDaySentinel(date: Date): boolean {
  return (
    date.getHours() === 23 &&
    date.getMinutes() === 59 &&
    date.getSeconds() === 59
  );
}

/**
 * True when the value is a calendar date without a meaningful clock time
 * (e.g. `2026-10-22`, not `2026-10-22T14:30:00`).
 * Also treats local noon (date-picker commit) and end-of-day 23:59:59
 * (countdown normalize) as date-only so UI never surfaces a fake clock.
 */
export function isDueDateOnlyInput(dateInput: Date | string | null | undefined): boolean {
  if (dateInput == null) return false;
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (!trimmed) return false;
    if (
      !trimmed.includes('T') &&
      !trimmed.includes(':') &&
      (trimmed.length <= 10 || !trimmed.includes(' '))
    ) {
      return true;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return false;
    return isDueDateEndOfDaySentinel(parsed) || isLocalNoonDateOnly(parsed);
  }
  return (
    (dateInput.getHours() === 0 &&
      dateInput.getMinutes() === 0 &&
      dateInput.getSeconds() === 0 &&
      dateInput.getMilliseconds() === 0) ||
    isDueDateEndOfDaySentinel(dateInput) ||
    isLocalNoonDateOnly(dateInput)
  );
}

function isLocalNoonDateOnly(date: Date): boolean {
  return (
    date.getHours() === 12 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  );
}

/** Normalize date-only values to end of day (aligned with Countdown). */
export function normalizeDueDateForDisplay(dateInput: Date | string): Date {
  const isDateOnly = isDueDateOnlyInput(dateInput);
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

  if (isDateOnly) {
    const normalized = new Date(date);
    normalized.setHours(23, 59, 59, 999);
    return normalized;
  }

  return date;
}

/** Calendar days from today (start of day) until the due date (end of day). Negative = overdue. */
export function getCalendarDaysUntilDue(dueDate: Date | string, now: Date = new Date()): number {
  const due = normalizeDueDateForDisplay(dueDate);
  return differenceInCalendarDays(due, startOfDay(now));
}

/** Total calendar-day SLA window from start anchor to due date (minimum 1). */
export function getDueDateTotalCalendarDays(
  startAt: Date | string,
  dueAt: Date | string,
): number {
  const start = startOfDay(normalizeDueDateForDisplay(startAt));
  const due = normalizeDueDateForDisplay(dueAt);
  const total = differenceInCalendarDays(due, start);
  return Math.max(total, 1);
}

/** Fraction of SLA window still remaining (0–1). Overdue returns 0. */
export function getDueDateRemainingPercent(
  startAt: Date | string,
  dueAt: Date | string,
  now: Date = new Date(),
): number {
  const remainingDays = getCalendarDaysUntilDue(dueAt, now);
  if (remainingDays < 0) return 0;
  const totalDays = getDueDateTotalCalendarDays(startAt, dueAt);
  return Math.min(1, Math.max(0, remainingDays / totalDays));
}

export function isNearDueByPercentThreshold(
  startAt: Date | string | null | undefined,
  dueAt: Date | string | null | undefined,
  threshold: number = DUE_DATE_THRESHOLD_PERCENT,
  now: Date = new Date(),
): boolean {
  if (!startAt || !dueAt) return false;
  const remainingDays = getCalendarDaysUntilDue(dueAt, now);
  if (remainingDays < 0) return true;
  const percent = getDueDateRemainingPercent(startAt, dueAt, now);
  return percent <= threshold;
}

export function isOpenProcessTaskState(state: string | null | undefined): boolean {
  const normalized = state?.trim().toLowerCase();
  if (!normalized) return false;
  return OPEN_PROCESS_TASK_STATES.has(normalized);
}

export type CompletedDueDateVariance = 'early' | 'late' | 'on_time';

export function getCompletedDueDateVarianceDays(
  completedAt: Date | string,
  dueAt: Date | string,
): { kind: CompletedDueDateVariance; days: number } {
  const completed = startOfDay(normalizeDueDateForDisplay(completedAt));
  const due = startOfDay(normalizeDueDateForDisplay(dueAt));
  const diff = differenceInCalendarDays(completed, due);
  if (diff < 0) {
    return { kind: 'early', days: Math.abs(diff) };
  }
  if (diff > 0) {
    return { kind: 'late', days: diff };
  }
  return { kind: 'on_time', days: 0 };
}

export type DueDateLabelFormatter = (key: string, params?: Record<string, string | number>) => string;

export function formatDueDateDistanceLabel(
  daysRemaining: number,
  t?: DueDateLabelFormatter,
): string {
  if (daysRemaining < 0) {
    const overdue = Math.abs(daysRemaining);
    if (t) {
      return overdue === 1
        ? t('PROCESS_FLOW_DUE_ONE_DAY_OVERDUE')
        : t('PROCESS_FLOW_DUE_DAYS_OVERDUE', { count: overdue });
    }
    return overdue === 1 ? '1 day overdue' : `${overdue} days overdue`;
  }
  if (daysRemaining === 0) {
    return t ? t('PROCESS_FLOW_DUE_TODAY') : 'Due today';
  }
  if (daysRemaining === 1) {
    return t ? t('PROCESS_FLOW_DUE_ONE_DAY_LEFT') : '1 day left';
  }
  return t
    ? t('PROCESS_FLOW_DUE_DAYS_LEFT', { count: daysRemaining })
    : `${daysRemaining} days left`;
}

export function formatCompletedDueDateVariance(
  completedAt: Date | string,
  dueAt: Date | string,
  t?: DueDateLabelFormatter,
): string {
  const { kind, days } = getCompletedDueDateVarianceDays(completedAt, dueAt);
  if (kind === 'on_time') {
    return t ? t('PROCESS_FLOW_DUE_ON_TIME') : 'On time';
  }
  if (kind === 'early') {
    if (t) {
      return days === 1
        ? t('PROCESS_FLOW_DUE_ONE_DAY_EARLY')
        : t('PROCESS_FLOW_DUE_DAYS_EARLY', { count: days });
    }
    return days === 1 ? '1 day early' : `${days} days early`;
  }
  if (t) {
    return days === 1
      ? t('PROCESS_FLOW_DUE_ONE_DAY_LATE')
      : t('PROCESS_FLOW_DUE_DAYS_LATE', { count: days });
  }
  return days === 1 ? '1 day late' : `${days} days late`;
}

export function resolveCompletedDueDateVarianceColor(
  completedAt: Date | string,
  dueAt: Date | string,
): 'green' | 'rose' | 'red' | 'slate' {
  const { kind, days } = getCompletedDueDateVarianceDays(completedAt, dueAt);
  if (kind === 'on_time') return 'slate';
  if (kind === 'early') return 'green';
  return days >= 3 ? 'red' : 'rose';
}

/** Wraps a key-only translator with `{param}` / `{{param}}` interpolation. */
export function createDueDateLabelFormatter(t: (key: string) => string): DueDateLabelFormatter {
  return (key, params) => {
    let label = t(key);
    if (params) {
      for (const [paramKey, value] of Object.entries(params)) {
        label = label
          .replaceAll(`{${paramKey}}`, String(value))
          .replaceAll(`{{${paramKey}}}`, String(value));
      }
    }
    return label;
  };
}

const PROCESS_FLOW_DUE_DATE_LABEL_KEYS: Record<string, string> = {
  PROCESS_FLOW_DUE_TODAY: processFlowTranslationKeys.PROCESS_FLOW_DUE_TODAY,
  PROCESS_FLOW_DUE_ONE_DAY_LEFT: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_LEFT,
  PROCESS_FLOW_DUE_DAYS_LEFT: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_LEFT,
  PROCESS_FLOW_DUE_ONE_DAY_OVERDUE: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_OVERDUE,
  PROCESS_FLOW_DUE_DAYS_OVERDUE: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_OVERDUE,
  PROCESS_FLOW_DUE_ON_TIME: processFlowTranslationKeys.PROCESS_FLOW_DUE_ON_TIME,
  PROCESS_FLOW_DUE_ONE_DAY_EARLY: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_EARLY,
  PROCESS_FLOW_DUE_DAYS_EARLY: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_EARLY,
  PROCESS_FLOW_DUE_ONE_DAY_LATE: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_LATE,
  PROCESS_FLOW_DUE_DAYS_LATE: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_LATE,
};

/** Maps process-flow translation keys for due-date labels. */
export function createProcessFlowDueDateLabelFormatter(
  t: (key: string) => string,
): DueDateLabelFormatter {
  const base = createDueDateLabelFormatter(t);
  return (key, params) => base(PROCESS_FLOW_DUE_DATE_LABEL_KEYS[key] ?? key, params);
}
