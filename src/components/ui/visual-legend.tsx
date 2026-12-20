'use client';

import { cn } from '@/lib/utils';
import {
  BENCHMARK_TONE,
  type BenchmarkTone,
} from '@/components/ui/benchmark-tone';

export type VisualLegendItem = {
  tone: BenchmarkTone;
  entity: string;
  code: string;
};

export type VisualLegendProps = {
  title?: string;
  items: VisualLegendItem[];
  className?: string;
  id?: string;
};

export function VisualLegend({ title, items, className, id }: VisualLegendProps) {
  if (!items.length) return null;

  return (
    <div
      id={id}
      className={cn(
        'not-prose font-sans my-4 w-full max-w-3xl overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700',
        className,
      )}
    >
      {title ? (
        <div className="border-b border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {title}
        </div>
      ) : null}
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100">
            <th className="px-3 py-2.5 text-start font-semibold">Color</th>
            <th className="px-3 py-2.5 text-start font-semibold">Entity</th>
            <th className="px-3 py-2.5 text-center font-semibold">Code</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const tone = BENCHMARK_TONE[item.tone];
            return (
              <tr
                key={`${item.code}-${index}`}
                className={cn(tone.rowBg, 'border-t border-slate-200 dark:border-slate-700')}
              >
                <td className="px-3 py-2.5">
                  <span
                    className={cn('inline-block size-3.5 rounded-[3px]', tone.swatch)}
                    aria-hidden
                  />
                </td>
                <td className={cn('px-3 py-2.5 font-semibold', tone.text)}>{item.entity}</td>
                <td className="px-3 py-2.5 text-center">
                  <code
                    className={cn(
                      'inline-block rounded-full px-2 py-0.5 text-[11px] font-medium',
                      tone.badgeBg,
                      tone.badgeText,
                    )}
                  >
                    {item.code}
                  </code>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

VisualLegend.displayName = 'VisualLegend';
