'use client';

import { useMemo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { DatePickerCalendar } from '@/gradian-ui/form-builder/form-elements/components/DatePickerCalendar';
import { cn } from '@/gradian-ui/shared/utils';
import { formatLocalDateIso, parseLocalDateIso } from '@/gradian-ui/shared/utils/date-utils';
import {
  getDefaultLanguage,
  getT,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export type DateRangeIsoValue = {
  from: string;
  to: string;
};

export type DateRangePresetDef = {
  id: string;
  label: string;
  getRange: () => DateRangeIsoValue;
};

export type DateRangePresetFieldProps = {
  from: string;
  to: string;
  onChange: (next: DateRangeIsoValue) => void;
  /** Quick-select chips under the date fields. */
  presets?: DateRangePresetDef[];
  fromLabel?: string;
  toLabel?: string;
  dir?: 'ltr' | 'rtl';
  className?: string;
  /** Optional controls aligned under the presets (e.g. day/week/month). */
  trailing?: ReactNode;
  idPrefix?: string;
  disabled?: boolean;
};

function toIsoDate(d: Date): string {
  return formatLocalDateIso(d);
}

function parseIsoDate(value?: string): Date | undefined {
  return parseLocalDateIso(value?.slice(0, 10));
}

function buildDefaultPlannerWindow(pastDays = 7, futureDays = 7): DateRangeIsoValue {
  const now = new Date();
  const from = new Date(now);
  from.setDate(from.getDate() - pastDays);
  const to = new Date(now);
  to.setDate(to.getDate() + futureDays);
  return { from: toIsoDate(from), to: toIsoDate(to) };
}

/** Built-in relative window presets (planner / filters). */
export function createDefaultDateRangePresets(labels?: {
  next3?: string;
  next7?: string;
  last7?: string;
  last14?: string;
  around14?: string;
}): DateRangePresetDef[] {
  return [
    {
      id: 'next3',
      label: labels?.next3 ?? 'Next 3 days',
      getRange: () => {
        const now = new Date();
        const to = new Date(now);
        to.setDate(to.getDate() + 3);
        return { from: toIsoDate(now), to: toIsoDate(to) };
      },
    },
    {
      id: 'next7',
      label: labels?.next7 ?? 'Next 7 days',
      getRange: () => {
        const now = new Date();
        const to = new Date(now);
        to.setDate(to.getDate() + 7);
        return { from: toIsoDate(now), to: toIsoDate(to) };
      },
    },
    {
      id: 'last7',
      label: labels?.last7 ?? 'Last 7 days',
      getRange: () => {
        const now = new Date();
        const from = new Date(now);
        from.setDate(from.getDate() - 7);
        return { from: toIsoDate(from), to: toIsoDate(now) };
      },
    },
    {
      id: 'last14',
      label: labels?.last14 ?? 'Last 2 weeks',
      getRange: () => {
        const now = new Date();
        const from = new Date(now);
        from.setDate(from.getDate() - 14);
        return { from: toIsoDate(from), to: toIsoDate(now) };
      },
    },
    {
      id: 'around14',
      label: labels?.around14 ?? '±7 days',
      getRange: () => buildDefaultPlannerWindow(7, 7),
    },
  ];
}

/**
 * From/To date range with DatePickerCalendar + optional preset chips.
 * Stacked vertically so labels and controls share a consistent column alignment.
 */
export function DateRangePresetField({
  from,
  to,
  onChange,
  presets,
  fromLabel,
  toLabel,
  dir,
  className,
  trailing,
  idPrefix = 'date-range',
  disabled = false,
}: DateRangePresetFieldProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const resolvedDir = dir ?? (isRTL(language) ? 'rtl' : 'ltr');
  const persian = language.toLowerCase().startsWith('fa');

  const resolvedFromLabel =
    fromLabel ?? getT(TRANSLATION_KEYS.LABEL_FROM, language, defaultLang) ?? (persian ? 'از' : 'From');
  const resolvedToLabel =
    toLabel ?? getT(TRANSLATION_KEYS.LABEL_TO, language, defaultLang) ?? (persian ? 'تا' : 'To');

  const resolvedPresets = useMemo(() => {
    if (presets) return presets;
    return createDefaultDateRangePresets(
      persian
        ? {
            next3: '۳ روز آینده',
            next7: '۷ روز آینده',
            last7: '۷ روز گذشته',
            last14: '۲ هفته گذشته',
            around14: '۷± روز',
          }
        : undefined,
    );
  }, [persian, presets]);

  const fromDate = parseIsoDate(from);
  const toDate = parseIsoDate(to);

  const activePresetId = useMemo(() => {
    for (const preset of resolvedPresets) {
      const range = preset.getRange();
      if (range.from === from && range.to === to) return preset.id;
    }
    return null;
  }, [from, to, resolvedPresets]);

  return (
    <div className={cn('flex w-full min-w-0 flex-col gap-3', className)} dir={resolvedDir}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DatePickerCalendar
          id={`${idPrefix}-from`}
          mode="single"
          label={resolvedFromLabel}
          value={fromDate}
          onChange={(v) => {
            if (!(v instanceof Date)) return;
            const nextFrom = toIsoDate(v);
            onChange({
              from: nextFrom,
              to: to && to < nextFrom ? nextFrom : to || nextFrom,
            });
          }}
          showApply={false}
          showClear={false}
          showToday
          allowChangeCalendar
          dir={resolvedDir}
          disabled={disabled}
        />
        <DatePickerCalendar
          id={`${idPrefix}-to`}
          mode="single"
          label={resolvedToLabel}
          value={toDate}
          onChange={(v) => {
            if (!(v instanceof Date)) return;
            const nextTo = toIsoDate(v);
            onChange({
              from: from && from > nextTo ? nextTo : from || nextTo,
              to: nextTo,
            });
          }}
          showApply={false}
          showClear={false}
          showToday
          allowChangeCalendar
          dir={resolvedDir}
          disabled={disabled}
        />
      </div>

      {resolvedPresets.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {resolvedPresets.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  disabled={disabled}
                  className="h-8 rounded-full px-3 text-xs"
                  onClick={() => onChange(preset.getRange())}
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>
          {trailing ? <div className="flex flex-wrap items-center gap-1.5">{trailing}</div> : null}
        </div>
      ) : trailing ? (
        <div className="flex flex-wrap items-center gap-1.5">{trailing}</div>
      ) : null}
    </div>
  );
}

DateRangePresetField.displayName = 'DateRangePresetField';
