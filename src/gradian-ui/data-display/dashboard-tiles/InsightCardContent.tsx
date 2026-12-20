'use client';

import React from 'react';
import { Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';
import { psTypography, psInsightSurfaceClass } from '@/gradian-ui/data-display/presentation-slider/utils/deck-theme';

export type InsightCardContentVariant = 'dashboard' | 'presentation';

export interface InsightCardContentProps {
  title?: string;
  body?: string;
  variant?: InsightCardContentVariant;
  className?: string;
}

export function InsightCardContent({
  title,
  body,
  variant = 'dashboard',
  className,
}: InsightCardContentProps) {
  if (!title && !body) return null;

  const isPresentation = variant === 'presentation';

  return (
    <div
      className={cn(
        isPresentation
          ? cn(psInsightSurfaceClass, 'flex min-h-0 flex-1 flex-col gap-3 text-[var(--ps-text-primary)]')
          : 'flex min-h-0 flex-1 flex-col gap-3 text-slate-900 dark:text-slate-100',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            isPresentation
              ? 'bg-[var(--ps-accent)]/18 text-[var(--ps-text-accent)]'
              : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-200'
          )}
        >
          <Lightbulb className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          {title ? (
            <h3
              className={cn(
                'font-semibold leading-snug',
                isPresentation ? psTypography.insightLabel : 'text-sm uppercase tracking-wide text-slate-600 dark:text-slate-300'
              )}
            >
              {title}
            </h3>
          ) : null}
          {body ? (
            <p
              className={cn(
                title ? 'mt-2' : '',
                isPresentation ? psTypography.insight : 'text-sm leading-relaxed text-slate-700 dark:text-slate-200'
              )}
            >
              {body}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
