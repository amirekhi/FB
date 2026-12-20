'use client';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { infographicFigureProps } from '../../shared/infographic-dir.util';
import { infographicSolidWash } from '../../shared/color-wash.util';
import {
  INFOGRAPHIC_STEP_PALETTE,
  INFOGRAPHIC_VS_ACCENT,
  infographicStepColor,
} from '../../shared/palette';
import type { InfographicCompareChild } from '../../shared/types';
import type { InfographicCompareBinaryHorizontalUnderlineTextVsProps } from '../types';

function SidePanel({
  title,
  items,
  color,
  align,
}: {
  title?: string;
  items: InfographicCompareChild[];
  color: string;
  align: 'start' | 'end';
}) {
  const end = align === 'end';
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 flex-col gap-4',
        end ? 'items-end text-end' : 'items-start text-start',
      )}
    >
      {title ? (
        <div
          className={cn(
            'inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em]',
            end ? 'flex-row-reverse' : '',
          )}
          style={{
            color,
            backgroundColor: infographicSolidWash(color, 0.82),
            fontFamily: CHART_FONT_FAMILY,
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
          {title}
        </div>
      ) : null}

      <ul className={cn('flex w-full flex-col gap-3', end ? 'items-end' : 'items-start')}>
        {items.slice(0, 5).map((item, index) => (
          <li
            key={`${item.label}-${index}`}
            className={cn('w-full max-w-sm', end ? 'text-end' : 'text-start')}
          >
            <InfographicItemTooltip
              label={item.label}
              desc={item.desc}
              index={index}
              className="block w-full"
            >
              <button
                type="button"
                className={cn(
                  'w-full rounded-2xl border px-4 py-3 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60',
                  end ? 'text-end' : 'text-start',
                )}
                style={{
                  borderColor: `${color}33`,
                  backgroundColor: infographicSolidWash(color, 0.92),
                }}
              >
                <p
                  className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50 @sm:text-[15px]"
                  style={{ fontFamily: CHART_FONT_FAMILY }}
                >
                  {item.label}
                </p>
                <div
                  className={cn('mt-2 h-1 w-10 rounded-full @sm:w-12', end ? 'ms-auto' : '')}
                  style={{ backgroundColor: color }}
                />
                {item.desc ? (
                  <p
                    className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 @sm:text-xs"
                    style={{ fontFamily: CHART_FONT_FAMILY }}
                  >
                    {item.desc}
                  </p>
                ) : null}
              </button>
            </InfographicItemTooltip>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function InfographicCompareBinaryHorizontalUnderlineTextVs({
  config,
  className,
}: InfographicCompareBinaryHorizontalUnderlineTextVsProps) {
  const left = config.compares[0];
  const right = config.compares[1] ?? config.compares[0];
  const leftColor = left?.color?.trim() || INFOGRAPHIC_STEP_PALETTE[0]!;
  const rightColor = right?.color?.trim() || INFOGRAPHIC_STEP_PALETTE[2] || infographicStepColor(2);

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} />

      <TooltipProvider delayDuration={160}>
      {/* Wide: dual columns + center VS */}
      <div className="relative mx-auto hidden max-w-4xl @md:block">
        <div
          className="pointer-events-none absolute inset-y-3 start-1/2 w-px -translate-x-1/2"
          style={{
            background: `linear-gradient(to bottom, transparent, ${INFOGRAPHIC_VS_ACCENT}55, transparent)`,
          }}
        />

        <div className="relative grid grid-cols-[1fr_auto_1fr] items-start gap-4 @lg:gap-6">
          <SidePanel
            title={left?.label}
            items={left?.children ?? []}
            color={leftColor}
            align="end"
          />

          <div className="relative z-[1] flex shrink-0 flex-col items-center self-center px-1">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full border-2 bg-white text-sm font-black tracking-wide shadow-sm @lg:h-14 @lg:w-14 @lg:text-base"
              style={{
                borderColor: INFOGRAPHIC_VS_ACCENT,
                color: INFOGRAPHIC_VS_ACCENT,
                fontFamily: CHART_FONT_FAMILY,
              }}
            >
              VS
            </div>
          </div>

          <SidePanel
            title={right?.label}
            items={right?.children ?? []}
            color={rightColor}
            align="start"
          />
        </div>
      </div>

      {/* Narrow: stacked panels */}
      <div className="mx-auto flex max-w-4xl flex-col gap-4 @md:hidden">
        <SidePanel
          title={left?.label}
          items={left?.children ?? []}
          color={leftColor}
          align="start"
        />
        <div className="flex items-center gap-3">
          <div className="h-px flex-1" style={{ backgroundColor: `${leftColor}44` }} />
          <span
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 bg-white text-xs font-black"
            style={{
              borderColor: INFOGRAPHIC_VS_ACCENT,
              color: INFOGRAPHIC_VS_ACCENT,
              fontFamily: CHART_FONT_FAMILY,
            }}
          >
            VS
          </span>
          <div className="h-px flex-1" style={{ backgroundColor: `${rightColor}44` }} />
        </div>
        <SidePanel
          title={right?.label}
          items={right?.children ?? []}
          color={rightColor}
          align="start"
        />
      </div>
      </TooltipProvider>
    </figure>
  );
}
