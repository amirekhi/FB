'use client';

import React from 'react';
import { containsRtlScript } from '@/gradian-ui/data-display/markdown/utils/markdown-direction';
import { CHART_FONT_FAMILY } from '@/gradian-ui/shared/constants/chart-theme';
import { cn } from '@/gradian-ui/shared/utils';

type InfographicChartHeaderProps = {
  title?: string;
  desc?: string;
  className?: string;
  align?: 'center' | 'start';
};

export function InfographicChartHeader({
  title,
  desc,
  className,
  align = 'center',
}: InfographicChartHeaderProps) {
  if (!title && !desc) return null;
  const titleDir = title && containsRtlScript(title) ? 'rtl' : undefined;
  const descDir = desc && containsRtlScript(desc) ? 'rtl' : undefined;
  return (
    <header
      className={cn(
        'mb-5 @sm:mb-6',
        align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-start',
        className,
      )}
    >
      {title ? (
        <h3
          dir={titleDir}
          className={cn(
            'text-balance text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 @sm:text-xl',
            align === 'center' && 'text-center',
          )}
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {title}
        </h3>
      ) : null}
      {desc ? (
        <p
          dir={descDir}
          className={cn(
            'mt-1.5 text-pretty text-sm leading-relaxed text-slate-500 dark:text-slate-400',
            align === 'center' && 'text-center',
          )}
          style={{ fontFamily: CHART_FONT_FAMILY }}
        >
          {desc}
        </p>
      ) : null}
    </header>
  );
}
