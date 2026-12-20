'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageDir } from '@/gradian-ui/shared/hooks/use-language-dir';
import {
  DETAIL_PAGE_CARD_CLASS,
  DETAIL_PAGE_CARD_HEADER_CLASS,
} from './DetailPageHeroBanner';
import {
  AURORA_HERO_SHELL_DARK,
  AURORA_NIGHT_BAND_SHELL_CLASS,
} from '@/gradian-ui/shared/constants/aurora-theme';
import { PageHeaderBrandSkeleton } from './PageHeaderBrandSkeleton';

export interface DynamicDetailPageSkeletonProps {
  className?: string;
}

/**
 * Placeholder layout for dynamic entity detail pages while schema/ACL (or the detail chunk) loads.
 */
export function DynamicDetailPageSkeleton({ className }: DynamicDetailPageSkeletonProps) {
  const dir = useLanguageDir();

  return (
    <div
      className={cn('container mx-auto w-full max-w-full overflow-x-clip px-4 py-6', className)}
      dir={dir}
      suppressHydrationWarning
      aria-busy
      aria-live="polite"
      aria-label="Loading detail page"
    >
      <div className="space-y-6 pb-6">
        <PageHeaderBrandSkeleton showActions className="mb-1" />
        <div
          className={cn(
            AURORA_NIGHT_BAND_SHELL_CLASS,
            'relative space-y-4 overflow-hidden px-4 py-5 sm:px-6 sm:py-6',
          )}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: AURORA_HERO_SHELL_DARK }}
          />
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-10 w-28 rounded-full bg-white/10" />
              <div className="flex items-center gap-1.5">
                <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
                <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
                <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
              </div>
            </div>
            {/* Hero title row — icon + title/description on mobile and desktop */}
            <div className="flex w-full items-start gap-3 sm:gap-4">
              <Skeleton className="h-12 w-12 shrink-0 rounded-2xl bg-white/15 sm:h-14 sm:w-14" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <Skeleton className="h-3 w-24 rounded-full bg-white/10" />
                <Skeleton className="h-7 w-full max-w-[18rem] rounded-full bg-white/15 sm:h-8 sm:max-w-[22rem]" />
                <Skeleton className="h-4 w-full max-w-[14rem] rounded-full bg-white/10" />
                <Skeleton className="h-4 w-full max-w-[18rem] rounded-full bg-white/10" />
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className={cn(DETAIL_PAGE_CARD_CLASS, 'shadow-none')}>
              <div className={cn(DETAIL_PAGE_CARD_HEADER_CLASS, 'space-y-2 p-4')}>
                <Skeleton className="h-5 w-36 rounded-full" />
                <Skeleton className="h-3 w-2/3 rounded-full" />
              </div>
              <div className="space-y-3 p-4">
                <Skeleton className="h-4 w-full rounded-full" />
                <Skeleton className="h-4 w-3/4 rounded-full" />
                <Skeleton className="h-4 w-1/2 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

DynamicDetailPageSkeleton.displayName = 'DynamicDetailPageSkeleton';
