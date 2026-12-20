'use client';

import React from 'react';
import { formatNumber } from '@/gradian-ui/shared/utils';
import { cn } from '@/gradian-ui/shared/utils';
import {
  findMatchingFieldThreshold,
  parseFieldValueAsNumber,
  readFieldThresholdRange,
  readFieldThresholds,
  resolveThresholdCaption,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { resolveThresholdColor } from '@/gradian-ui/analytics/charts/gauge/utils/threshold-colors';
import {
  TABLE_CELL_EMPTY_INLINE_CLASSES,
  TABLE_CELL_FONT_SIZE,
} from '@/gradian-ui/shared/configs/ui-config';

export type SliderValueDisplayOpts = {
  className?: string;
  /** Compact row for table cells; `card` allows slightly more width on detail views. */
  density?: 'table' | 'card';
  row?: Record<string, unknown>;
  schema?: unknown;
};

function parseStaticBound(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '' && !raw.includes('{{')) {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

type SliderBoundField = {
  min?: unknown;
  max?: unknown;
  stepType?: unknown;
  validation?: { min?: unknown; max?: unknown; stepType?: unknown; thresholdRange?: unknown };
};

export function isTwoPowersSliderField(field: SliderBoundField | undefined): boolean {
  return field?.stepType === 'twoPowers' || field?.validation?.stepType === 'twoPowers';
}

export function resolveSliderBounds(field: SliderBoundField): {
  min: number;
  max: number;
  twoPowers: boolean;
} {
  const twoPowers = isTwoPowersSliderField(field);
  const exponentMin = parseStaticBound(field?.min ?? field?.validation?.min, 0);
  const exponentMax = parseStaticBound(field?.max ?? field?.validation?.max, 100);

  if (twoPowers) {
    const min = 2 ** exponentMin;
    const max = 2 ** exponentMax;
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
      return { min: 2, max: 1024, twoPowers: true };
    }
    return { min, max, twoPowers: true };
  }

  const rawRange = field?.validation?.thresholdRange as { min?: unknown; max?: unknown } | undefined;
  if (rawRange != null && rawRange.max != null && rawRange.max !== '') {
    const range = readFieldThresholdRange(field.validation as Record<string, unknown>);
    if (range.max > range.min) {
      return { min: range.min, max: range.max, twoPowers: false };
    }
  }

  if (!Number.isFinite(exponentMin) || !Number.isFinite(exponentMax) || exponentMin >= exponentMax) {
    return { min: 0, max: 100, twoPowers: false };
  }
  return { min: exponentMin, max: exponentMax, twoPowers: false };
}

/** Fill percent: linear for default sliders; log2 for twoPowers so the bar matches the form thumb. */
export function sliderBarPercent(value: number, min: number, max: number, twoPowers: boolean): number {
  if (max <= min) return 0;
  if (twoPowers && value > 0 && min > 0 && max > 0) {
    const vmin = Math.log2(min);
    const vmax = Math.log2(max);
    if (vmax <= vmin) return 0;
    return Math.min(100, Math.max(0, ((Math.log2(value) - vmin) / (vmax - vmin)) * 100));
  }
  return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
}

function percentTier(percent: number): 'high' | 'mid' | 'low' {
  if (percent >= 65) return 'high';
  if (percent >= 35) return 'mid';
  return 'low';
}

const TIER_FILL_CLASS: Record<ReturnType<typeof percentTier>, string> = {
  high: 'bg-linear-to-r from-emerald-500 to-teal-500',
  mid: 'bg-linear-to-r from-amber-400 to-orange-500',
  low: 'bg-linear-to-r from-slate-400 to-slate-500',
};

function formatSliderDisplayValue(value: number, min: number, max: number): string {
  const formatted = formatNumber(value);
  if (min === 0 && max === 100) return `${formatted}%`;
  return formatted;
}

function normalizeSliderStoredValue(value: unknown): { single: number | null; range: [number, number] | null } {
  if (Array.isArray(value)) {
    const nums = value
      .map((v) => parseFieldValueAsNumber(v))
      .filter((v): v is number => v !== null);
    if (nums.length >= 2) return { single: null, range: [nums[0], nums[1]] };
    if (nums.length === 1) return { single: nums[0], range: null };
    return { single: null, range: null };
  }
  const single = parseFieldValueAsNumber(value);
  return { single, range: null };
}

/** Plain print/PDF label: value (+ threshold caption), no progress chrome. */
export function formatSliderValuePlainText(
  field: Record<string, unknown> | undefined,
  value: unknown,
  opts?: Pick<SliderValueDisplayOpts, 'row' | 'schema'>,
): string | null {
  const { single, range } = normalizeSliderStoredValue(value);
  const displayValue = range ? (range[0] + range[1]) / 2 : single;
  if (displayValue === null) return null;

  const { min, max } = resolveSliderBounds(
    (field ?? {}) as Parameters<typeof resolveSliderBounds>[0],
  );
  const valueLabel = range
    ? `${formatSliderDisplayValue(range[0], min, max)} – ${formatSliderDisplayValue(range[1], min, max)}`
    : formatSliderDisplayValue(displayValue, min, max);

  const context = {
    formData: opts?.row,
    formSchema: opts?.schema,
  };
  const thresholds = readFieldThresholds(field?.validation as Record<string, unknown> | undefined);
  const thresholdMatch = findMatchingFieldThreshold(displayValue, thresholds, context);
  const thresholdCaption = thresholdMatch
    ? resolveThresholdCaption(thresholdMatch, context).trim()
    : '';

  return thresholdCaption ? `${valueLabel} · ${thresholdCaption}` : valueLabel;
}

export function renderSliderValueProgress(
  field: Record<string, unknown> | undefined,
  value: unknown,
  opts?: SliderValueDisplayOpts,
): React.ReactNode {
  const { single, range } = normalizeSliderStoredValue(value);
  const displayValue = range ? (range[0] + range[1]) / 2 : single;

  if (displayValue === null) {
    return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
  }

  const { min, max, twoPowers } = resolveSliderBounds(
    (field ?? {}) as Parameters<typeof resolveSliderBounds>[0],
  );
  const percent = sliderBarPercent(displayValue, min, max, twoPowers);
  const barWidth = Math.min(100, Math.max(4, percent));

  const context = {
    formData: opts?.row,
    formSchema: opts?.schema,
  };
  const thresholds = readFieldThresholds(field?.validation as Record<string, unknown> | undefined);
  const thresholdMatch = findMatchingFieldThreshold(displayValue, thresholds, context);
  const thresholdColor = thresholdMatch ? resolveThresholdColor(thresholdMatch.color) : null;
  const thresholdCaption = thresholdMatch
    ? resolveThresholdCaption(thresholdMatch, context).trim()
    : '';
  const tier = percentTier(percent);

  const valueLabel = range
    ? `${formatSliderDisplayValue(range[0], min, max)} – ${formatSliderDisplayValue(range[1], min, max)}`
    : formatSliderDisplayValue(displayValue, min, max);

  const trackClass =
    opts?.density === 'card' ? 'h-2.5' : 'h-2';

  // Prefer threshold caption (e.g. High / Low). Do not show field min–max as a
  // left label — it reads like a category ("1 – 10") and confuses when the value
  // sits outside that scale.
  const leftLabel = thresholdCaption || null;

  return (
    <div
      className={cn('w-full min-w-0 max-w-full space-y-1 overflow-visible', opts?.className)}
      role="progressbar"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={displayValue}
      aria-valuetext={
        leftLabel ? `${valueLabel} (${leftLabel})` : valueLabel
      }
    >
      <div className="flex items-center justify-between gap-2 overflow-visible">
        {leftLabel ? (
          <span
            className="truncate text-[10px] font-medium uppercase tracking-wide leading-relaxed text-muted-foreground"
            style={thresholdColor ? { color: thresholdColor } : undefined}
          >
            {leftLabel}
          </span>
        ) : (
          <span className="truncate" aria-hidden />
        )}
        <span
          className={cn(
            'shrink-0 py-0.5 font-mono tabular-nums text-slate-700 dark:text-slate-300',
            TABLE_CELL_FONT_SIZE,
          )}
        >
          {valueLabel}
        </span>
      </div>
      <div className={cn('overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800', trackClass)}>
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            !thresholdColor && TIER_FILL_CLASS[tier],
          )}
          style={{
            width: `${barWidth}%`,
            ...(thresholdColor ? { backgroundColor: thresholdColor } : {}),
          }}
        />
      </div>
    </div>
  );
}
