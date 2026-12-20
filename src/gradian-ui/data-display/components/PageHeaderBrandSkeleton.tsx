'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/gradian-ui/shared/utils';

export interface PageHeaderBrandSkeletonProps {
  className?: string;
  /** Show trailing action pills (matches header actions). */
  showActions?: boolean;
}

/**
 * Icon + title + description bones matching main-layout header brand.
 * Used in the shell header and at the top of page loading skeletons.
 */
export function PageHeaderBrandSkeleton({
  className,
  showActions = false,
}: PageHeaderBrandSkeletonProps) {
  return (
    <div
      className={cn('flex min-w-0 w-full items-center gap-2 sm:gap-3', className)}
      aria-hidden
    >
      <Skeleton className="h-9 w-9 shrink-0 rounded-2xl sm:h-10 sm:w-10" />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <Skeleton className="h-5 w-[min(100%,14rem)] rounded-full sm:h-6 sm:w-[min(100%,18rem)]" />
        <Skeleton className="h-3 w-[min(100%,70%)] rounded-full sm:h-3.5 sm:w-[min(100%,55%)]" />
      </div>
      {showActions ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="hidden h-8 w-20 rounded-full sm:block" />
        </div>
      ) : null}
    </div>
  );
}

PageHeaderBrandSkeleton.displayName = 'PageHeaderBrandSkeleton';
