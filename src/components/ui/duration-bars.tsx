'use client';

import { cn } from '@/lib/utils';
import {
  BENCHMARK_TONE,
  type BenchmarkTone,
} from '@/components/ui/benchmark-tone';

export type DurationBarItem = {
  label: string;
  value: number;
  tone?: BenchmarkTone;
  /** Optional display suffix override (defaults to `unit`). */
  display?: string;
};

export type DurationBarsProps = {
  title?: string;
  /** Scale maximum for bar width. Defaults to max bar value. */
  scaleMax?: number;
  unit?: string;
  caption?: string;
  bars: DurationBarItem[];
  labelWidth?: 'sm' | 'md' | 'lg';
  className?: string;
  id?: string;
};

function formatValue(value: number, unit: string, display?: string): string {
  if (display) return display;
  const rounded = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return unit ? `${rounded}${unit}` : rounded;
}

export function DurationBars({
  title,
  scaleMax,
  unit = 's',
  caption,
  bars,
  labelWidth = 'md',
  className,
  id,
}: DurationBarsProps) {
  if (!bars.length) return null;

  const maxValue = Math.max(
    scaleMax ?? 0,
    ...bars.map((bar) => (Number.isFinite(bar.value) ? bar.value : 0)),
    1,
  );

  const labelCol =
    labelWidth === 'sm'
      ? 'minmax(0,120px)'
      : labelWidth === 'lg'
        ? 'minmax(0,210px)'
        : 'minmax(0,170px)';

  return (
    <div
      id={id}
      className={cn(
        'not-prose font-sans my-4 w-full max-w-3xl text-[12.5px] text-slate-900 dark:text-slate-100',
        className,
      )}
    >
      {title ? (
        <div className="mb-2.5 font-semibold text-slate-700 dark:text-slate-200">{title}</div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        {bars.map((bar, index) => {
          const toneKey = bar.tone ?? 'slate';
          const tone = BENCHMARK_TONE[toneKey];
          const widthPct = Math.max(0, Math.min(100, (bar.value / maxValue) * 100));
          return (
            <div
              key={`${bar.label}-${index}`}
              className="grid items-center gap-2.5"
              style={{ gridTemplateColumns: `${labelCol} minmax(0,1fr) 72px` }}
            >
              <div className={cn('truncate font-semibold', tone.text)} title={bar.label}>
                {bar.label}
              </div>
              <div className="h-3.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
                <div
                  className={cn('h-full rounded', tone.bar)}
                  style={{ width: `${widthPct}%` }}
                  title={`${bar.label}: ${formatValue(bar.value, unit, bar.display)}`}
                />
              </div>
              <div className="text-end font-semibold tabular-nums">
                {formatValue(bar.value, unit, bar.display)}
              </div>
            </div>
          );
        })}
      </div>
      {caption ? (
        <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{caption}</div>
      ) : null}
    </div>
  );
}

DurationBars.displayName = 'DurationBars';
