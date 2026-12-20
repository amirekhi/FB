'use client';
import { infographicFigureProps } from '../../shared/infographic-dir.util';

import React from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';
import {
  INFOGRAPHIC_STEP_NUMBER_COLOR,
  infographicStepColor,
} from '../../shared/palette';
import { InfographicChartHeader } from '../../shared/InfographicChartHeader';
import { InfographicItemTooltip } from '../../shared/InfographicItemTooltip';
import { formatInfographicStepNumber } from '../../shared/parse-infographic-component-syntax.util';
import type { InfographicListRowSimpleHorizontalArrowProps } from '../types';

const ARROW_PX = 22;
const ARROW_MOBILE_PX = 18;

function horizontalClip(isFirst: boolean): string {
  const a = ARROW_PX;
  if (isFirst) {
    return `polygon(0 0, calc(100% - ${a}px) 0, 100% 50%, calc(100% - ${a}px) 100%, 0 100%)`;
  }
  return `polygon(0 0, calc(100% - ${a}px) 0, 100% 50%, calc(100% - ${a}px) 100%, 0 100%, ${a}px 50%)`;
}

function verticalClip(isFirst: boolean): string {
  const a = ARROW_MOBILE_PX;
  if (isFirst) {
    return `polygon(0 0, 100% 0, 100% calc(100% - ${a}px), 50% 100%, 0 calc(100% - ${a}px))`;
  }
  return `polygon(0 0, 50% ${a}px, 100% 0, 100% calc(100% - ${a}px), 50% 100%, 0 calc(100% - ${a}px))`;
}

function StepLabels({
  label,
  desc,
  align = 'center',
}: {
  label: string;
  desc?: string;
  align?: 'center' | 'start';
}) {
  return (
    <div
      className={cn(
        'px-1',
        align === 'center' ? 'text-center' : 'text-start',
      )}
    >
      <p
        className="text-[13px] font-semibold leading-snug tracking-tight text-slate-800 dark:text-slate-100 @sm:text-sm"
        style={{ fontFamily: CHART_FONT_FAMILY }}
      >
        {label}
      </p>
      {desc ? (
        <p
          className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 @sm:text-xs"
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {desc}
        </p>
      ) : null}
    </div>
  );
}

export function InfographicListRowSimpleHorizontalArrow({
  config,
  className,
}: InfographicListRowSimpleHorizontalArrowProps) {
  const steps = config.lists;

  return (
    <figure {...infographicFigureProps(config, className)}>
      <InfographicChartHeader title={config.title} desc={config.desc} align="start" />

      <TooltipProvider delayDuration={160}>
      {/* Chevron clip-paths are LTR geometry — keep the strip LTR. */}
      <ol dir="ltr" className="hidden @sm:flex @sm:items-stretch @sm:gap-1.5 @md:gap-2">
        {steps.map((step, index) => {
          const labelAbove = index % 2 === 0;
          const fill = infographicStepColor(index, step.color);
          const number = formatInfographicStepNumber(index, step.value);
          const isFirst = index === 0;

          return (
            <li
              key={`${step.label}-${index}`}
              className="group flex min-w-0 flex-1 flex-col"
            >
              <div className="flex min-h-[3.25rem] flex-col justify-end pb-2.5">
                {labelAbove ? (
                  <StepLabels label={step.label} desc={step.desc} />
                ) : (
                  <span className="block min-h-[2.5rem]" aria-hidden />
                )}
              </div>

              <InfographicItemTooltip
                label={step.label}
                desc={step.desc}
                value={step.value}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className={cn(
                    'relative flex h-16 w-full items-center justify-center transition-transform duration-300 ease-out outline-none',
                    'motion-safe:group-hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-slate-400/60 @md:h-[4.25rem]',
                  )}
                  style={{
                    backgroundColor: fill,
                    clipPath: horizontalClip(isFirst),
                  }}
                >
                  <span
                    className="select-none text-2xl font-bold tabular-nums tracking-tight @md:text-[1.75rem]"
                    style={{
                      fontFamily: CHART_FONT_FAMILY,
                      color: INFOGRAPHIC_STEP_NUMBER_COLOR,
                    }}
                  >
                    {number}
                  </span>
                </button>
              </InfographicItemTooltip>

              <div className="flex min-h-[3.25rem] flex-col justify-start pt-2.5">
                {!labelAbove ? (
                  <StepLabels label={step.label} desc={step.desc} />
                ) : (
                  <span className="block min-h-[2.5rem]" aria-hidden />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Mobile: vertical downward arrows */}
      <ol dir="ltr" className="flex flex-col gap-1 @sm:hidden">
        {steps.map((step, index) => {
          const fill = infographicStepColor(index, step.color);
          const number = formatInfographicStepNumber(index, step.value);
          const isFirst = index === 0;

          return (
            <li key={`${step.label}-${index}-m`} className="flex flex-col gap-2">
              <StepLabels label={step.label} desc={step.desc} align="start" />
              <InfographicItemTooltip
                label={step.label}
                desc={step.desc}
                value={step.value}
                index={index}
                className="block w-full"
              >
                <button
                  type="button"
                  className="relative flex h-14 w-full items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                  style={{
                    backgroundColor: fill,
                    clipPath: verticalClip(isFirst),
                  }}
                >
                  <span
                    className="select-none text-xl font-bold tabular-nums tracking-tight"
                    style={{
                      fontFamily: CHART_FONT_FAMILY,
                      color: INFOGRAPHIC_STEP_NUMBER_COLOR,
                    }}
                  >
                    {number}
                  </span>
                </button>
              </InfographicItemTooltip>
            </li>
          );
        })}
      </ol>
      </TooltipProvider>
    </figure>
  );
}
