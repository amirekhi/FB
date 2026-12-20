'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type SkeletonTone = 'violet' | 'cyan' | 'amber' | 'sky';

const SKELETON_TONES: SkeletonTone[] = ['violet', 'cyan', 'amber', 'sky'];

const BADGE_TONE_CLASSES: Record<SkeletonTone, string> = {
  violet: 'bg-violet-100/90 dark:bg-violet-900/35',
  cyan: 'bg-cyan-100/90 dark:bg-cyan-900/35',
  amber: 'bg-amber-100/90 dark:bg-amber-900/35',
  sky: 'bg-sky-100/90 dark:bg-sky-900/35',
};

const LEGEND_TONE_CLASSES: Record<SkeletonTone, string> = {
  violet: 'bg-violet-200/60 dark:bg-violet-800/30',
  cyan: 'bg-cyan-200/60 dark:bg-cyan-800/30',
  amber: 'bg-amber-200/60 dark:bg-amber-800/30',
  sky: 'bg-sky-200/60 dark:bg-sky-800/30',
};

const PILL_TONE_CLASSES: Record<SkeletonTone, string> = {
  violet: 'bg-violet-200/70 dark:bg-violet-800/40',
  cyan: 'bg-cyan-200/70 dark:bg-cyan-800/40',
  amber: 'bg-amber-200/70 dark:bg-amber-800/40',
  sky: 'bg-sky-200/70 dark:bg-sky-800/40',
};

const LEGEND_WIDTHS = [56, 72, 64, 80, 52] as const;
const BADGE_WIDTHS = [64, 48, 72, 56] as const;

const TEXT_LINES: Array<{
  segments: Array<{ w: string; pill?: boolean; tone?: SkeletonTone }>;
}> = [
  {
    segments: [
      { w: 'w-[42%]' },
      { w: 'w-20', pill: true, tone: 'violet' },
      { w: 'w-[28%]' },
      { w: 'w-16', pill: true, tone: 'cyan' },
      { w: 'flex-1 min-w-[4rem]' },
    ],
  },
  {
    segments: [
      { w: 'w-[55%]' },
      { w: 'w-24', pill: true, tone: 'amber' },
      { w: 'w-[18%]' },
    ],
  },
  {
    segments: [
      { w: 'w-24', pill: true, tone: 'sky' },
      { w: 'w-[38%]' },
      { w: 'w-14', pill: true, tone: 'violet' },
      { w: 'w-[22%]' },
    ],
  },
  {
    segments: [
      { w: 'w-[48%]' },
      { w: 'w-[32%]' },
    ],
  },
  {
    segments: [
      { w: 'w-[30%]' },
      { w: 'w-28', pill: true, tone: 'cyan' },
      { w: 'flex-1 min-w-[3rem]' },
      { w: 'w-20', pill: true, tone: 'amber' },
    ],
  },
  {
    segments: [
      { w: 'w-[62%]' },
      { w: 'w-16', pill: true, tone: 'sky' },
      { w: 'w-[20%]' },
    ],
  },
];

export interface MarkdownEntityExtractSkeletonProps {
  className?: string;
  /** When `container`, only the bordered content block is shown (no badge/legend chrome). */
  variant?: 'full' | 'container';
  ariaLabel?: string;
}

function MarkdownEntityExtractSkeletonContainer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'space-y-3.5 rounded-lg border border-slate-200/80 bg-slate-50/80 p-4',
        'dark:border-slate-700/80 dark:bg-slate-950/30',
        className,
      )}
      style={{ maxHeight: 'min(70vh, 640px)' }}
    >
      {TEXT_LINES.map((line, lineIdx) => (
        <div
          key={`line-${lineIdx}`}
          className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1.5"
        >
          {line.segments.map((seg, segIdx) => (
            <Skeleton
              key={`seg-${lineIdx}-${segIdx}`}
              className={cn(
                'h-4 shrink-0',
                seg.pill && seg.tone
                  ? cn('rounded-md', PILL_TONE_CLASSES[seg.tone])
                  : 'rounded bg-slate-200/90 dark:bg-slate-700/85',
                seg.w,
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function MarkdownEntityExtractSkeleton({
  className,
  variant = 'full',
  ariaLabel = 'Extracting entities',
}: MarkdownEntityExtractSkeletonProps) {
  if (variant === 'container') {
    return (
      <div
        className={cn('min-w-0', className)}
        aria-busy="true"
        aria-live="polite"
        aria-label={ariaLabel}
      >
        <span className="sr-only">{ariaLabel}</span>
        <MarkdownEntityExtractSkeletonContainer className="min-h-[12rem] flex-1" />
      </div>
    );
  }

  return (
    <div
      className={cn('min-w-0 space-y-4', className)}
      aria-busy="true"
      aria-live="polite"
      aria-label={ariaLabel}
    >
      <span className="sr-only">{ariaLabel}</span>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {BADGE_WIDTHS.map((px, i) => {
            const tone = SKELETON_TONES[i % SKELETON_TONES.length];
            return (
              <Skeleton
                key={`badge-${i}`}
                className={cn('h-6 rounded-full', BADGE_TONE_CLASSES[tone])}
                style={{ width: px }}
              />
            );
          })}
        </div>
        <Skeleton className="h-8 w-42 shrink-0 rounded-lg bg-slate-200/90 dark:bg-slate-700/90" />
      </div>

      <div className="flex flex-wrap gap-2">
        {LEGEND_WIDTHS.map((px, i) => {
          const tone = SKELETON_TONES[i % SKELETON_TONES.length];
          return (
            <Skeleton
              key={`legend-${i}`}
              className={cn('h-6 rounded-full', LEGEND_TONE_CLASSES[tone])}
              style={{ width: px }}
            />
          );
        })}
      </div>

      <MarkdownEntityExtractSkeletonContainer />

      <Skeleton className="h-3 w-52 max-w-[70%] rounded bg-slate-200/70 dark:bg-slate-700/70" />
    </div>
  );
}

MarkdownEntityExtractSkeleton.displayName = 'MarkdownEntityExtractSkeleton';
