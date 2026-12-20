// Countdown Component with Odometer

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Clock, AlertCircle, Calendar } from 'lucide-react';
import { formatCustom, formatDate, formatDateTime } from '@/gradian-ui/shared/utils/date-utils';
import { getSupportedLocaleByCode } from '@/gradian-ui/shared/utils/language-availables';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DIALOG_PORTAL_OVERLAY_Z } from '@/components/ui/dialog';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';
import {
  formatDueDateDistanceLabel,
  getCalendarDaysUntilDue,
  isDueDateOnlyInput,
  type DueDateLabelFormatter,
} from '@/gradian-ui/data-display/table/utils/due-date-display.util';
import { processFlowTranslationKeys } from '@/gradian-ui/shared/translations/process-flow';
import { getOdometerPaddedDisplay } from './Countdown.odometer.util';

const Odometer = dynamic(() => import('react-odometerjs'), {
  ssr: false,
  loading: () => <span>00:00:00</span>
});

type CountdownTimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function normalizeToEndOfDay(dateInput: Date | string): Date {
  let isDateOnly = false;

  if (typeof dateInput === 'string') {
    const trimmedInput = dateInput.trim();
    isDateOnly =
      !trimmedInput.includes('T') &&
      !trimmedInput.includes(':') &&
      (trimmedInput.length <= 10 || !trimmedInput.includes(' '));
  } else {
    isDateOnly =
      dateInput.getHours() === 0 &&
      dateInput.getMinutes() === 0 &&
      dateInput.getSeconds() === 0 &&
      dateInput.getMilliseconds() === 0;
  }

  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

  if (isDateOnly) {
    const normalized = new Date(date);
    normalized.setHours(23, 59, 59, 999);
    return normalized;
  }

  return date;
}

function computeCountdownTimeLeft(
  expireDate: Date | string,
  startDate: Date | string | undefined,
  countUp: boolean,
  now: Date = new Date(),
): { timeLeft: CountdownTimeLeft; isExpired: boolean } {
  if (countUp && startDate) {
    const start = normalizeToEndOfDay(startDate);
    const difference = now.getTime() - start.getTime();

    if (difference < 0) {
      return { timeLeft: { days: 0, hours: 0, minutes: 0, seconds: 0 }, isExpired: false };
    }

    return {
      isExpired: false,
      timeLeft: {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((difference % (1000 * 60)) / 1000),
      },
    };
  }

  const expiry = normalizeToEndOfDay(expireDate);
  const difference = expiry.getTime() - now.getTime();

  if (difference <= 0) {
    return { timeLeft: { days: 0, hours: 0, minutes: 0, seconds: 0 }, isExpired: true };
  }

  return {
    isExpired: false,
    timeLeft: {
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
      minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((difference % (1000 * 60)) / 1000),
    },
  };
}

function CountdownTooltipCard({
  title,
  dateLabel,
  dir,
}: {
  title: string;
  dateLabel: string;
  dir: 'rtl' | 'ltr';
}) {
  return (
    <div dir={dir} className="w-[min(17rem,calc(100vw-2.5rem))] text-start">
      <div className="flex items-center gap-2 border-b border-rose-100/80 bg-rose-50 px-3 py-2 dark:border-rose-500/20 dark:bg-rose-950/40">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white shadow-[0_6px_14px_-6px_rgba(225,29,72,0.8)]">
          <IconRenderer iconName="CalendarClock" className="h-3.5 w-3.5" />
        </span>
        <span className="text-xs font-semibold text-rose-800 dark:text-rose-100">{title}</span>
      </div>
      <div className="px-3 py-2.5">
        <p
          dir="auto"
          className="rounded-xl bg-slate-50 px-2.5 py-2 text-xs font-medium tabular-nums leading-relaxed text-slate-800 dark:bg-slate-800/80 dark:text-slate-100"
        >
          {dateLabel}
        </p>
      </div>
    </div>
  );
}

function CountdownWithTooltip({
  title,
  dateLabel,
  language,
  className,
  children,
}: {
  title: string;
  dateLabel: string;
  language: string;
  className?: string;
  children: React.ReactNode;
}) {
  const textDir = isRTL(language) ? 'rtl' : 'ltr';
  const stopCardClick = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <TooltipProvider delayDuration={150} skipDelayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn('inline-flex w-fit max-w-full min-w-0 cursor-help', className)}
            aria-label={`${title}: ${dateLabel}`}
            data-tooltip-trigger="true"
            onClick={stopCardClick}
            onMouseDown={stopCardClick}
            onPointerDown={stopCardClick}
          >
            {children}
          </div>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          align="center"
          sideOffset={8}
          style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
          className="z-10150 max-w-none rounded-2xl border-rose-100/90 bg-white p-0 shadow-[0_18px_40px_-20px_rgba(190,18,60,0.45),0_8px_18px_-12px_rgba(15,23,42,0.22)] dark:border-rose-900/70 dark:bg-slate-900"
          onClick={stopCardClick}
          onPointerDown={stopCardClick}
          avoidCollisions
          collisionPadding={12}
          // Keep the popover anchored to the countdown chip (RTL + dense inbox rows).
          sticky="partial"
        >
          <CountdownTooltipCard title={title} dateLabel={dateLabel} dir={textDir} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export interface CountdownProps {
  startDate?: Date | string;
  expireDate: Date | string;
  includeTime?: boolean;
  className?: string;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
  fieldLabel?: string | Array<Record<string, string>>;
  countUp?: boolean; // If true, counts up from startDate to now instead of down to expireDate
  /** Print/static views: plain text instead of Odometer (avoids broken digit layout without odometer CSS). */
  static?: boolean;
  /**
   * `minimal` — compact inline counter for cards (no pink box).
   * `default` — bordered countdown block.
   */
  density?: 'default' | 'minimal';
}

export const Countdown: React.FC<CountdownProps> = ({
  startDate,
  expireDate,
  includeTime = true,
  className = '',
  showIcon = true,
  size = 'md',
  fieldLabel,
  countUp = false,
  static: staticDisplay = false,
  density = 'default',
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const [timeLeft, setTimeLeft] = useState<CountdownTimeLeft>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
  const [isExpired, setIsExpired] = useState(false);
  const [mounted, setMounted] = useState(false);

  const staticCountdown = useMemo(() => {
    if (!staticDisplay) return null;
    return computeCountdownTimeLeft(expireDate, startDate, countUp);
  }, [staticDisplay, expireDate, startDate, countUp]);

  const displayTimeLeft = staticDisplay ? staticCountdown!.timeLeft : timeLeft;
  const displayIsExpired = staticDisplay ? staticCountdown!.isExpired : isExpired;

  useEffect(() => {
    if (!staticDisplay) {
      setMounted(true);
    }
  }, [staticDisplay]);

  useEffect(() => {
    if (staticDisplay) return;

    const calculateTimeLeft = () => {
      const { timeLeft: nextTimeLeft, isExpired: nextIsExpired } = computeCountdownTimeLeft(
        expireDate,
        startDate,
        countUp,
      );
      setIsExpired(nextIsExpired);
      setTimeLeft(nextTimeLeft);
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(interval);
  }, [expireDate, startDate, countUp, staticDisplay]);

  if (!staticDisplay && !mounted) {
    return null;
  }

  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  // Normalize expireDate for display
  const normalizedExpireDate = normalizeToEndOfDay(expireDate);
  const normalizedStartDate = startDate ? normalizeToEndOfDay(startDate) : null;
  // Date-only inputs are normalized to 23:59 for countdown math — never show that clock time.
  const effectiveIncludeTime =
    includeTime &&
    !isDueDateOnlyInput(expireDate) &&
    !isDueDateOnlyInput(normalizedExpireDate) &&
    !(startDate != null && countUp && isDueDateOnlyInput(startDate));

  const expiredOnLabel = getT(TRANSLATION_KEYS.COUNTDOWN_EXPIRED_ON, language, defaultLang) || 'Due Date';
  const expiresLabel = getT(TRANSLATION_KEYS.COUNTDOWN_EXPIRES, language, defaultLang) || 'Due Date';
  const startedLabel = getT(TRANSLATION_KEYS.COUNTDOWN_STARTED, language, defaultLang) || 'Started';
  const defaultDueLabel = getT(TRANSLATION_KEYS.LABEL_DUE_DATE, language, defaultLang) || 'Due Date';

  const useJalali = getSupportedLocaleByCode(language)?.calendar === 'jalali';
  const formatCountdownDate = (date: Date) => {
    if (!effectiveIncludeTime) {
      // Compact numeric date only (no 23:59 sentinel).
      return formatCustom(date, useJalali ? 'yyyy/MM/dd' : 'yyyy-MM-dd', language);
    }
    // Compact numeric due-date; Jalali when the active language calendar is shamsi.
    return formatCustom(date, useJalali ? 'yyyy/MM/dd HH:mm' : 'yyyy-MM-dd HH:mm', language);
  };
  const formatTooltipDate = (date: Date) =>
    effectiveIncludeTime ? formatDateTime(date, language) : formatDate(date, language);

  const isMinimal = density === 'minimal';
  const resolvedFieldLabel = resolveDisplayLabel(fieldLabel).trim();
  const isGenericDueLabel =
    !resolvedFieldLabel ||
    resolvedFieldLabel === 'Due Date' ||
    resolvedFieldLabel === defaultDueLabel;
  const dueDateLabelFormatter: DueDateLabelFormatter = (key, params) => {
    const keyMap: Record<string, string> = {
      PROCESS_FLOW_DUE_TODAY: processFlowTranslationKeys.PROCESS_FLOW_DUE_TODAY,
      PROCESS_FLOW_DUE_ONE_DAY_LEFT: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_LEFT,
      PROCESS_FLOW_DUE_DAYS_LEFT: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_LEFT,
      PROCESS_FLOW_DUE_ONE_DAY_OVERDUE: processFlowTranslationKeys.PROCESS_FLOW_DUE_ONE_DAY_OVERDUE,
      PROCESS_FLOW_DUE_DAYS_OVERDUE: processFlowTranslationKeys.PROCESS_FLOW_DUE_DAYS_OVERDUE,
    };
    let label = getT(keyMap[key] ?? key, language, defaultLang) || key;
    if (params) {
      for (const [paramKey, value] of Object.entries(params)) {
        label = label
          .replaceAll(`{${paramKey}}`, String(value))
          .replaceAll(`{{${paramKey}}}`, String(value));
      }
    }
    return label;
  };
  const daysUntilDue = getCalendarDaysUntilDue(normalizedExpireDate);
  const distanceLabel = formatDueDateDistanceLabel(daysUntilDue, dueDateLabelFormatter);
  const tooltipTitle = countUp
    ? resolvedFieldLabel || startedLabel
    : isGenericDueLabel
      ? displayIsExpired
        ? expiredOnLabel
        : expiresLabel
      : resolvedFieldLabel;
  const tooltipDate = formatTooltipDate(
    countUp && normalizedStartDate ? normalizedStartDate : normalizedExpireDate,
  );

  if (displayIsExpired && !countUp) {
    const overdueSuffix = daysUntilDue < 0 ? ` (${distanceLabel})` : '';
    return (
      <CountdownWithTooltip
        title={tooltipTitle}
        dateLabel={`${formatTooltipDate(normalizedExpireDate)}${overdueSuffix}`}
        language={language}
        className={className}
      >
        <div className="flex flex-col gap-0.5">
          <div className={`flex items-center gap-1.5 ${isMinimal ? 'text-red-500' : 'text-red-600'}`}>
            {showIcon && <AlertCircle className={`${size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-5 w-5'} shrink-0`} />}
            <span className={`font-medium tabular-nums ${sizeClasses[size]}`} dir="auto">
              {expiredOnLabel}: {formatCountdownDate(normalizedExpireDate)}
              {overdueSuffix}
            </span>
          </div>
        </div>
      </CountdownWithTooltip>
    );
  }

  const unitValueClass = isMinimal
    ? `shrink-0 tabular-nums text-slate-700 dark:text-slate-200 ${sizeClasses[size]}`
    : `shrink-0 tabular-nums text-slate-900 ${sizeClasses[size]}`;
  const unitSuffixClass = `shrink-0 text-slate-400 ${sizeClasses[size]}`;

  const renderStaticUnit = (value: number, suffix: string, pad = true) => (
    <>
      <span className={unitValueClass}>
        {pad ? String(value).padStart(2, '0') : String(value)}
      </span>
      <span className={unitSuffixClass}>{suffix}</span>
    </>
  );

  const renderOdometerUnit = (value: number, suffix: string) => {
    const { odometerValue, hideLeadingFraction } = getOdometerPaddedDisplay(value);
    return (
      <>
        <div className="relative inline-flex shrink-0 text-slate-900">
          <Odometer value={odometerValue} theme="minimal" />
          {hideLeadingFraction != null ? (
            <div
              className="absolute left-0 top-0 bottom-0 bg-red-50"
              style={{ width: `${hideLeadingFraction * 100}%` }}
            />
          ) : null}
        </div>
        <span className={`shrink-0 text-slate-500 ${sizeClasses[size]}`}>{suffix}</span>
      </>
    );
  };

  const renderTimeValues = () => {
    if (staticDisplay || isMinimal) {
      return (
        <>
          {displayTimeLeft.days > 0 && renderStaticUnit(displayTimeLeft.days, 'd', false)}
          {(displayTimeLeft.days > 0 || displayTimeLeft.hours > 0) &&
            renderStaticUnit(displayTimeLeft.hours, 'h')}
          {(displayTimeLeft.days > 0 || displayTimeLeft.hours > 0 || displayTimeLeft.minutes > 0) &&
            renderStaticUnit(displayTimeLeft.minutes, 'm')}
          {effectiveIncludeTime && !isMinimal && renderStaticUnit(displayTimeLeft.seconds, 's')}
          {effectiveIncludeTime && isMinimal && displayTimeLeft.days === 0 &&
            renderStaticUnit(displayTimeLeft.seconds, 's')}
        </>
      );
    }

    return (
      <>
        {displayTimeLeft.days > 0 && renderOdometerUnit(displayTimeLeft.days, 'd')}
        {(displayTimeLeft.days > 0 || displayTimeLeft.hours > 0) &&
          renderOdometerUnit(displayTimeLeft.hours, 'h')}
        {(displayTimeLeft.days > 0 || displayTimeLeft.hours > 0 || displayTimeLeft.minutes > 0) &&
          renderOdometerUnit(displayTimeLeft.minutes, 'm')}
        {effectiveIncludeTime && renderOdometerUnit(displayTimeLeft.seconds, 's')}
      </>
    );
  };

  if (isMinimal) {
    return (
      <CountdownWithTooltip
        title={tooltipTitle}
        dateLabel={tooltipDate}
        language={language}
        className={className}
      >
        <div dir="ltr" className="flex min-w-0 flex-col items-end gap-0.5 text-end">
          <div className="inline-flex min-w-0 flex-nowrap items-center gap-1 whitespace-nowrap">
            {showIcon && (
              <Clock
                className={`${size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 text-rose-500/90`}
              />
            )}
            <span className="inline-flex flex-nowrap items-center gap-0.5">{renderTimeValues()}</span>
          </div>
          {!countUp ? (
            <div className="flex min-w-0 items-center gap-1 text-slate-400">
              <Calendar className="h-2.5 w-2.5 shrink-0" />
              <span className="min-w-0 truncate text-[10px] leading-none">
                {formatCountdownDate(normalizedExpireDate)}
              </span>
            </div>
          ) : null}
          {countUp && normalizedStartDate ? (
            <div className="flex min-w-0 items-center gap-1 text-slate-400">
              <Calendar className="h-2.5 w-2.5 shrink-0" />
              <span className="min-w-0 truncate text-[10px] leading-none">
                {formatCountdownDate(normalizedStartDate)}
              </span>
            </div>
          ) : null}
        </div>
      </CountdownWithTooltip>
    );
  }

  return (
    <CountdownWithTooltip
      title={tooltipTitle}
      dateLabel={tooltipDate}
      language={language}
      className={className}
    >
      <div dir="ltr" className="flex flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {showIcon && (
            <Clock
              className={`${size === 'sm' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 text-red-500`}
            />
          )}
          <div className="inline-flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2 py-1">
            {renderTimeValues()}
          </div>
        </div>

        {/* Expiration date display (only for count down) or start date display (for count up) */}
        {!countUp && (
          <div className="flex min-w-0 items-end gap-1.5 whitespace-normal text-slate-500">
            <Calendar className="h-3 w-3 shrink-0" />
            <span className={`min-w-0 ${sizeClasses[size]}`}>
              {expiresLabel}: {formatCountdownDate(normalizedExpireDate)}
            </span>
          </div>
        )}
        {countUp && normalizedStartDate && (
          <div className="flex min-w-0 items-end gap-1.5 whitespace-normal text-slate-500">
            <Calendar className="h-3 w-3 shrink-0" />
            <span className={`min-w-0 ${sizeClasses[size]}`}>
              {startedLabel}: {formatCountdownDate(normalizedStartDate)}
            </span>
          </div>
        )}
      </div>
    </CountdownWithTooltip>
  );
};

Countdown.displayName = 'Countdown';
