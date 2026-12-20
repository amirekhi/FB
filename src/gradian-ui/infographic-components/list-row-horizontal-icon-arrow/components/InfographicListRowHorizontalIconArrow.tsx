'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { InfographicIcon } from '../../shared/InfographicIcon';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import { infographicStepColor } from '../../shared/palette';
import type { InfographicListRowHorizontalIconArrowProps } from '../types';

const ARROW = 16;

function chevronClip(isFirstInRow: boolean): string {
  if (isFirstInRow) {
    return `polygon(0 0, calc(100% - ${ARROW}px) 0, 100% 50%, calc(100% - ${ARROW}px) 100%, 0 100%)`;
  }
  return `polygon(0 0, calc(100% - ${ARROW}px) 0, 100% 50%, calc(100% - ${ARROW}px) 100%, 0 100%, ${ARROW}px 50%)`;
}

function colsForWidth(width: number, itemCount: number): number {
  if (itemCount <= 1) return 1;
  let cols = 1;
  if (width >= 900) cols = 4;
  else if (width >= 640) cols = 3;
  else if (width >= 420) cols = 2;
  else cols = 1;
  return Math.min(cols, itemCount);
}

export function InfographicListRowHorizontalIconArrow({
  config,
  className,
}: InfographicListRowHorizontalIconArrowProps) {
  const items = config.sequences;
  const shellRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(() => Math.min(3, Math.max(items.length, 1)));

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const apply = (w: number) => setCols(colsForWidth(w, items.length));
    apply(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      apply(entries[0]?.contentRect.width ?? el.clientWidth);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);

  const rows = useMemo(() => {
    const out: Array<typeof items> = [];
    for (let i = 0; i < items.length; i += cols) {
      out.push(items.slice(i, i + cols));
    }
    return out;
  }, [items, cols]);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      <div ref={shellRef} className="mx-auto w-full max-w-5xl space-y-4">
        {rows.map((row, rowIndex) => {
          // Even rows L→R; odd rows R→L
          const ltr = rowIndex % 2 === 0;
          const display = ltr ? row : [...row].reverse();
          return (
            <ol
              key={`row-${rowIndex}`}
              className="grid items-stretch gap-3"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {display.map((item, displayIndex) => {
                const index = items.indexOf(item);
                const color = infographicStepColor(index, item.color);
                return (
                  <li
                    key={`${item.label}-${index}`}
                    className="flex min-w-0 flex-col gap-2"
                  >
                    <InfographicItemTooltip
                      label={item.label}
                      desc={item.desc}
                      value={item.value}
                      time={item.time}
                      index={index}
                      className="block w-full flex-1"
                    >
                      <button
                        type="button"
                        className="flex h-full w-full flex-1 flex-col rounded-2xl border px-3 py-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                        style={{
                          borderColor: `${color}40`,
                          backgroundColor: infographicSolidWash(color, 0.92),
                          fontFamily: CHART_FONT_FAMILY,
                        }}
                        aria-label={item.desc ? `${item.label}. ${item.desc}` : item.label}
                      >
                        <span
                          className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm"
                          style={{ backgroundColor: color }}
                        >
                          <InfographicIcon
                            icon={item.icon}
                            className="h-4 w-4"
                            style={{ color: '#fff' }}
                          />
                        </span>
                        <p className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-50">
                          {item.label}
                        </p>
                        {item.desc ? (
                          <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                            {item.desc}
                          </p>
                        ) : null}
                      </button>
                    </InfographicItemTooltip>

                    <div
                      dir="ltr"
                      className="flex h-10 shrink-0 items-center justify-center"
                      style={{
                        backgroundColor: color,
                        clipPath: chevronClip(displayIndex === 0),
                      }}
                    >
                      <span
                        className="text-xs font-bold tabular-nums text-white @sm:text-sm"
                        style={{ fontFamily: CHART_FONT_FAMILY }}
                      >
                        {item.time || String(item.value ?? index + 1)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          );
        })}
      </div>
      </TooltipProvider>
    </figure>
  );
}
