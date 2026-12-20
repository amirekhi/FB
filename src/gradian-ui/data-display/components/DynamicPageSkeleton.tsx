'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageDir } from '@/gradian-ui/shared/hooks/use-language-dir';
import { PageHeaderBrandSkeleton } from './PageHeaderBrandSkeleton';

export interface DynamicPageSkeletonProps {
  className?: string;
}

/**
 * Placeholder layout for dynamic entity list pages while schema (or initial shell) is loading.
 * Matches DynamicPageRenderer list inset + shell scrollport gutter so refresh does not
 * shift width when the main scrollbar appears.
 */
export function DynamicPageSkeleton({ className }: DynamicPageSkeletonProps) {
  const dir = useLanguageDir();

  return (
    <div
      className={cn(
        // Same inset as DynamicPageRenderer list/hierarchy shell (hidePadding + local p-*).
        'flex min-h-0 w-full flex-1 flex-col gap-2 overflow-x-clip p-2 pt-1.5 max-sm:gap-1.5 max-sm:px-1.5 max-sm:pt-1 md:gap-3 md:p-3 lg:p-3',
        // Mirror main-content scrollport: reserve gutter even when skeleton is short.
        '[scrollbar-gutter:stable]',
        className,
      )}
      dir={dir}
      suppressHydrationWarning
      aria-busy
      aria-live="polite"
      aria-label="Loading page"
    >
      <PageHeaderBrandSkeleton showActions />

      {/* Sticky-style action / filter toolbar */}
      <div className="flex flex-wrap items-center justify-end gap-2 rounded-[1.75rem] border border-slate-200/75 bg-white/80 p-2 dark:border-white/[0.08] dark:bg-[#161618]/80">
        <Skeleton className="h-9 w-9 rounded-2xl" />
        <Skeleton className="h-9 w-9 rounded-2xl" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>

      <Skeleton className="min-h-[14rem] w-full flex-1 rounded-[1.75rem] sm:min-h-[18rem]" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <Skeleton className="h-12 rounded-2xl sm:h-14" />
        <Skeleton className="h-12 rounded-2xl sm:h-14" />
      </div>
    </div>
  );
}

DynamicPageSkeleton.displayName = 'DynamicPageSkeleton';
