'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';
import { Countdown } from '@/gradian-ui/form-builder/form-elements/components/Countdown';
import {
  formatDisplayDateLikeTable,
  type DisplayDateFormatVariant,
} from '@/gradian-ui/data-display/table/utils/display-date-format';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import {
  DUE_DATE_THRESHOLD_PERCENT,
  createDueDateLabelFormatter,
  createProcessFlowDueDateLabelFormatter,
  formatCompletedDueDateVariance,
  formatDueDateDistanceLabel,
  getCalendarDaysUntilDue,
  getCompletedDueDateVarianceDays,
  getDueDateRemainingPercent,
  getDueDateTotalCalendarDays,
  isNearDueByPercentThreshold,
  isOpenProcessTaskState,
  isDueDateOnlyInput,
  normalizeDueDateForDisplay,
  resolveCompletedDueDateVarianceColor,
  type DueDateLabelFormatter,
} from '@/gradian-ui/data-display/table/utils/due-date-display.util';
import {
  getDefaultLanguage,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';

export type DueDateTierColor = 'green' | 'amber' | 'red' | 'rose';

export interface DueDateDisplayTier {
  /** Upper bound (more days remaining). `null` = no upper limit (far future). */
  dateDiffDaysFrom: number | null;
  /** Lower bound (fewer days remaining). `null` = no lower limit (due soon / overdue). */
  dateDiffDayTo: number | null;
  color: DueDateTierColor;
  showCountDown: boolean;
}

/** Default urgency tiers for table due-date cells (days remaining until due). */
export const DEFAULT_DUE_DATE_DISPLAY_TIERS: DueDateDisplayTier[] = [
  { dateDiffDaysFrom: null, dateDiffDayTo: 30, color: 'green', showCountDown: false },
  { dateDiffDaysFrom: 30, dateDiffDayTo: 15, color: 'amber', showCountDown: false },
  { dateDiffDaysFrom: 15, dateDiffDayTo: 5, color: 'rose', showCountDown: false },
  { dateDiffDaysFrom: 5, dateDiffDayTo: null, color: 'red', showCountDown: false },
];

const TABLE_DATE_CELL_ICON_CLASS =
  'h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400 print:h-2.5 print:w-2.5';

export {
  DUE_DATE_THRESHOLD_PERCENT,
  createDueDateLabelFormatter,
  createProcessFlowDueDateLabelFormatter,
  formatCompletedDueDateVariance,
  formatDueDateDistanceLabel,
  getCalendarDaysUntilDue,
  getCompletedDueDateVarianceDays,
  getDueDateRemainingPercent,
  getDueDateTotalCalendarDays,
  isDueDateOnlyInput,
  isNearDueByPercentThreshold,
  isOpenProcessTaskState,
  normalizeDueDateForDisplay,
  resolveCompletedDueDateVarianceColor,
  type DueDateLabelFormatter,
};

export function daysRemainingMatchesTier(daysRemaining: number, tier: DueDateDisplayTier): boolean {
  const upper = tier.dateDiffDaysFrom;
  const lower = tier.dateDiffDayTo;

  if (upper === null && lower !== null) {
    return daysRemaining > lower;
  }
  if (upper !== null && lower === null) {
    return daysRemaining <= upper;
  }
  if (upper !== null && lower !== null) {
    return daysRemaining > lower && daysRemaining <= upper;
  }
  return false;
}

export function resolveDueDateDisplayTier(
  daysRemaining: number,
  tiers: DueDateDisplayTier[] = DEFAULT_DUE_DATE_DISPLAY_TIERS,
): DueDateDisplayTier {
  const match = tiers.find((tier) => daysRemainingMatchesTier(daysRemaining, tier));
  return match ?? tiers[tiers.length - 1]!;
}

export interface RenderDueDateTableCellOptions {
  includeTime?: boolean;
  lang?: string | null;
  dateFormatVariant?: DisplayDateFormatVariant;
  fieldLabel?: string;
  tiers?: DueDateDisplayTier[];
  className?: string;
  /** Print/static views: date only — no relative distance badge or live countdown. */
  omitDueDateDistance?: boolean;
  /** Print/plain-text views: date only — no calendar icon prefix. */
  omitDateIcon?: boolean;
  /** Completed task: show early/late vs this timestamp instead of days remaining. */
  completedAt?: Date | string | null;
  labelFormatter?: DueDateLabelFormatter;
}

export function isDueDateField(field: { role?: string; name?: string } | null | undefined): boolean {
  if (!field) return false;
  return field.role === 'duedate' || field.name === 'dueDate' || field.name === 'duedate';
}

export function renderDueDateTableCell(
  dueDate: Date | string,
  options?: RenderDueDateTableCellOptions,
): React.ReactNode {
  // Date-only values must not surface end-of-day 23:59 in expired / distance labels.
  const includeTime =
    (options?.includeTime ?? false) && !isDueDateOnlyInput(dueDate);
  const lang = options?.lang;
  const dateFormatVariant = options?.dateFormatVariant ?? 'table';
  const tiers = options?.tiers ?? DEFAULT_DUE_DATE_DISPLAY_TIERS;
  const labelFormatter = options?.labelFormatter;
  const normalizedDue = normalizeDueDateForDisplay(dueDate);
  const formattedDate = formatDisplayDateLikeTable(
    normalizedDue,
    includeTime,
    lang,
    dateFormatVariant,
  );

  const clusterDir = isRTL(lang || getDefaultLanguage()) ? 'rtl' : 'ltr';

  if (options?.omitDueDateDistance) {
    // Match start-date cell: same icon + bold value typography for print.
    const valueClass =
      'min-w-0 shrink whitespace-nowrap text-xs font-bold leading-relaxed tabular-nums text-slate-900 dark:text-slate-100';
    return (
      <span
        className={cn(
          'print-date-field-value inline-flex w-full min-w-0 flex-nowrap whitespace-nowrap',
          valueClass,
          options?.omitDateIcon ? 'min-w-0' : 'items-center gap-1.5',
          options?.className,
        )}
        dir={clusterDir}
      >
        <span className={valueClass} dir="ltr">
          {formattedDate}
        </span>
        {options?.omitDateIcon ? null : (
          <IconRenderer iconName="Calendar" className={TABLE_DATE_CELL_ICON_CLASS} />
        )}
      </span>
    );
  }

  if (options?.completedAt) {
    const varianceLabel = formatCompletedDueDateVariance(
      options.completedAt,
      normalizedDue,
      labelFormatter,
    );
    const varianceColor = resolveCompletedDueDateVarianceColor(options.completedAt, normalizedDue);
    const badgeVariant = getValidBadgeVariant(varianceColor);

    return (
      <div className={cn('inline-flex min-w-0 flex-col gap-1.5', options?.className)}>
        <span
          className={cn(
            'inline-flex w-full min-w-0 whitespace-nowrap text-slate-700 dark:text-slate-300',
            options?.omitDateIcon ? undefined : 'items-center gap-1.5',
          )}
          dir={clusterDir}
        >
          <span className="min-w-0 text-xs font-medium tabular-nums" dir="ltr">
            {formattedDate}
          </span>
          {options?.omitDateIcon ? null : (
            <IconRenderer iconName="Calendar" className={TABLE_DATE_CELL_ICON_CLASS} />
          )}
        </span>
        <Badge variant={badgeVariant} className="w-fit gap-1 px-2 py-0.5 font-medium shadow-sm">
          <span dir="auto">{varianceLabel}</span>
          <IconRenderer iconName="Clock" className="h-3 w-3 shrink-0 opacity-80" />
        </Badge>
      </div>
    );
  }

  const daysRemaining = getCalendarDaysUntilDue(normalizedDue);
  const tier = resolveDueDateDisplayTier(daysRemaining, tiers);

  if (tier.showCountDown) {
    return (
      <Countdown
        expireDate={normalizedDue}
        includeTime={includeTime}
        size="sm"
        showIcon
        fieldLabel={options?.fieldLabel}
        className={cn('w-max max-w-none', options?.className)}
      />
    );
  }

  const distanceLabel = formatDueDateDistanceLabel(daysRemaining, labelFormatter);
  const badgeVariant = getValidBadgeVariant(tier.color);

  return (
    <div className={cn('inline-flex min-w-0 flex-col gap-1.5', options?.className)}>
      <span
        className={cn(
          'inline-flex w-full min-w-0 whitespace-nowrap text-slate-700 dark:text-slate-300',
          options?.omitDateIcon ? undefined : 'items-center gap-1.5',
        )}
        dir={clusterDir}
      >
        <span className="min-w-0 text-xs font-medium tabular-nums" dir="ltr">
          {formattedDate}
        </span>
        {options?.omitDateIcon ? null : (
          <IconRenderer iconName="Calendar" className={TABLE_DATE_CELL_ICON_CLASS} />
        )}
      </span>
      <Badge variant={badgeVariant} className="w-fit gap-1 px-2 py-0.5 font-medium shadow-sm">
        <span dir="auto">{distanceLabel}</span>
        <IconRenderer
          iconName={daysRemaining < 0 ? 'AlertCircle' : 'Clock'}
          className="h-3 w-3 shrink-0 opacity-80"
        />
      </Badge>
    </div>
  );
}
