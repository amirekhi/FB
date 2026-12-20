'use client';

import type { CSSProperties } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import {
  FORM_SECTION_SHELL,
  FORM_STICKY_ACTIONS_BAR,
  FORM_WIZARD_SHELL,
} from '../utils/form-chrome-styles';

/** Neutral slate bone — same family as the shared Skeleton (no violet). */
const bone =
  '!rounded-full !bg-slate-200 dark:!bg-slate-700/55 motion-reduce:!animate-none animate-pulse';

const LABEL_WIDTHS = ['w-20', 'w-24', 'w-16', 'w-28', 'w-[4.5rem]', 'w-[5.5rem]'] as const;
const STEP_WIDTHS = ['w-14', 'w-16', 'w-20', 'w-14', 'w-18'] as const;

function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  return <Skeleton className={cn(bone, className)} style={style} />;
}

function staggerStyle(index: number): CSSProperties {
  const delay = Math.min(
    index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
    UI_PARAMS.CARD_INDEX_DELAY.SKELETON_MAX,
  );
  return { animationDelay: `${delay}s` };
}

function SkeletonField({
  labelWidth = 'w-20',
  index = 0,
}: {
  labelWidth?: string;
  index?: number;
}) {
  return (
    <div className="min-w-0 space-y-2 animate-fade-in" style={staggerStyle(index)}>
      <Bone className={cn('h-3', labelWidth)} />
      <Bone className="h-10 w-full !rounded-xl" />
    </div>
  );
}

function SkeletonSection({
  index,
  fieldCount = 4,
  titleWidth = 'w-44',
}: {
  index: number;
  fieldCount?: number;
  titleWidth?: string;
}) {
  return (
    <div
      className={cn(FORM_SECTION_SHELL, 'overflow-hidden animate-fade-in')}
      style={staggerStyle(index + 2)}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/60 px-4 py-3.5 dark:border-white/[0.06] sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Bone className="h-5 w-5 shrink-0 !rounded-md" />
          <Bone className={cn('h-4', titleWidth)} />
        </div>
        <Bone className="h-7 w-7 shrink-0 !rounded-full" />
      </div>
      <div className="@container px-4 py-4 sm:px-6 sm:py-5">
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          {Array.from({ length: fieldCount }).map((_, fieldIdx) => (
            <SkeletonField
              key={`field-${index}-${fieldIdx}`}
              index={index * 4 + fieldIdx}
              labelWidth={LABEL_WIDTHS[(index + fieldIdx) % LABEL_WIDTHS.length]}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export interface FormModalSkeletonProps {
  className?: string;
  /** Include wizard stepper tray (default true). */
  includeWizard?: boolean;
  /** Number of section cards (default 1). */
  sectionCount?: number;
}

/**
 * Layout-faithful loading placeholder for FormModal / SchemaFormWrapper —
 * sticky actions, wizard rail, and a single section field grid.
 */
export function FormModalSkeleton({
  className,
  includeWizard = true,
  sectionCount = 1,
}: FormModalSkeletonProps) {
  return (
    <div
      className={cn('flex w-full min-w-0 flex-col gap-2.5 overflow-hidden py-0.5', className)}
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading form"
    >
      <div className={cn(FORM_STICKY_ACTIONS_BAR, 'mb-0')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Bone className="h-9 w-9 !rounded-full" />
            <Bone className="h-9 w-24 !rounded-full" />
            <Bone className="h-9 w-9 !rounded-full opacity-70" />
          </div>
          <div className="flex items-center gap-1.5">
            <Bone className="h-8 w-16 !rounded-full opacity-80" />
            <Bone className="h-9 w-28 !rounded-full" />
          </div>
        </div>
      </div>

      {includeWizard ? (
        <div className={cn(FORM_WIZARD_SHELL, 'overflow-hidden py-3 md:py-3.5')}>
          <Bone className="mb-2 h-0.5 w-full !rounded-full opacity-80" />
          {/* overflow-x-hidden while loading — avoids a nested scrollbar on the skeleton rail */}
          <div className="flex w-full min-w-0 items-stretch justify-start gap-1.5 overflow-x-hidden px-1.5 pb-1 pt-1.5 sm:gap-2 sm:justify-center">
            {STEP_WIDTHS.map((width, i) => (
              <div
                key={`step-${i}`}
                className={cn(
                  'relative flex h-9 shrink-0 items-center overflow-hidden rounded-[1.15rem] border border-transparent px-3',
                  i === 0 &&
                    'border-slate-300/80 bg-gradient-to-br from-white via-white to-violet-50/80 dark:border-white/[0.12] dark:from-[#1c1824] dark:via-[#18141f] dark:to-[#1c1520]',
                )}
                style={staggerStyle(i)}
              >
                <Bone className="me-1.5 h-2 w-3 shrink-0 opacity-50" />
                <Bone className={cn('h-2.5', width, i !== 0 && 'opacity-70')} />
                <Bone
                  className={cn(
                    'pointer-events-none absolute end-1 h-7 w-7 !rounded-full opacity-20',
                    i === 0 && '!bg-violet-400/50 dark:!bg-violet-300/40',
                  )}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {Array.from({ length: Math.max(1, sectionCount) }).map((_, i) => (
        <SkeletonSection
          key={`section-${i}`}
          index={i}
          fieldCount={i === 0 ? 4 : 2}
          titleWidth={i === 0 ? 'w-48' : i === 1 ? 'w-40' : 'w-36'}
        />
      ))}
    </div>
  );
}

FormModalSkeleton.displayName = 'FormModalSkeleton';
