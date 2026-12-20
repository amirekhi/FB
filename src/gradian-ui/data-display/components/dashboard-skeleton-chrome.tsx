'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ChartSkeleton } from '@/gradian-ui/data-display/components/ChartSkeleton';
import {
  DASHBOARD_BENTO_CARD_ROUNDNESS_PX,
  DASHBOARD_BENTO_KPI_GRID_CLASS,
  DASHBOARD_BENTO_TILE_CLASS,
  DASHBOARD_BENTO_TOOLBAR_CLASS,
  DASHBOARD_BENTO_TRAY_CLASS,
} from '@/gradian-ui/data-display/utils/dashboard-bento-styles';
import {
  DASHBOARD_KPI_INDICATOR_CONTAINER_CLASS,
  getDefaultCardHeightPx,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';

/** Neutral bone for dashboard skeleton placeholders (never KPI accent tints). */
export const DASHBOARD_SKELETON_BONE_CLASS = 'bg-slate-200/90 dark:bg-white/20';

/** Toolbar pill placeholder — matches {@link DASHBOARD_VIEWER_ACTION_PILL_CLASS}. */
function ToolbarPillSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton
      aria-hidden
      className={cn('h-9 shrink-0 rounded-full', DASHBOARD_SKELETON_BONE_CLASS, className)}
    />
  );
}

/** Hero placeholder (viewer + editor share the same dark card). */
export function DashboardHeroSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0e0e10] px-5 py-6 sm:px-8 sm:py-7',
        className,
      )}
      aria-hidden
    >
      <div className="mb-3 flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full bg-white/10" />
        <Skeleton className="h-3 w-20 rounded-full bg-white/10" />
      </div>
      <Skeleton className="h-8 w-64 max-w-full rounded-full bg-white/10 sm:h-9 sm:w-80" />
      <Skeleton className="mt-3 h-4 w-full max-w-md rounded-full bg-white/10" />
    </div>
  );
}

DashboardHeroSkeleton.displayName = 'DashboardHeroSkeleton';

/** Dashboard detail toolbar — back link + action pills (edit, refresh, presentation, AI). */
export function DashboardToolbarSkeleton({
  className,
  actionCount = 4,
}: {
  className?: string;
  /** Number of trailing action pills (viewer default 4; editor can pass more). */
  actionCount?: number;
}) {
  const widths = ['w-9 sm:w-28', 'w-9 sm:w-24', 'w-9 sm:w-24', 'w-9 sm:w-32', 'w-9 sm:w-24', 'w-9 sm:w-28'];
  return (
    <div className={cn(DASHBOARD_BENTO_TOOLBAR_CLASS, className)} aria-hidden>
      <ToolbarPillSkeleton className="w-9 md:w-36" />
      <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
        {Array.from({ length: Math.max(1, actionCount) }).map((_, index) => (
          <ToolbarPillSkeleton key={index} className={widths[index % widths.length]} />
        ))}
      </div>
    </div>
  );
}

DashboardToolbarSkeleton.displayName = 'DashboardToolbarSkeleton';

/** Tile header action icons — expand, refresh, AI (ChartWrapper ghost buttons). */
export function DashboardTileHeaderActionsSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-center gap-1', className)} aria-hidden>
      {Array.from({ length: 3 }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn('h-8 w-8 rounded-full', DASHBOARD_SKELETON_BONE_CLASS)}
        />
      ))}
    </div>
  );
}

DashboardTileHeaderActionsSkeleton.displayName = 'DashboardTileHeaderActionsSkeleton';

/** Chart / KPI tile header — icon, title, action buttons (+ optional subtitle row). */
export function DashboardTileHeaderSkeleton({
  showSubtitle = false,
  className,
}: {
  showSubtitle?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('relative z-10 shrink-0 space-y-1 px-4 pb-1 pt-3', className)} aria-hidden>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Skeleton className={cn('h-7 w-7 shrink-0 rounded-full', DASHBOARD_SKELETON_BONE_CLASS)} />
          <Skeleton
            className={cn('h-3.5 w-28 max-w-[70%] rounded-full', DASHBOARD_SKELETON_BONE_CLASS)}
          />
        </div>
        <DashboardTileHeaderActionsSkeleton />
      </div>
      {showSubtitle ? (
        <Skeleton className={cn('h-2.5 w-20 rounded-full', DASHBOARD_SKELETON_BONE_CLASS)} />
      ) : null}
    </div>
  );
}

DashboardTileHeaderSkeleton.displayName = 'DashboardTileHeaderSkeleton';

export type DashboardPageLoadingSkeletonProps = {
  className?: string;
  /** Hide hero + toolbar (embedded dashboards). */
  hideChrome?: boolean;
  /** Trailing toolbar pill count. */
  toolbarActionCount?: number;
};

/**
 * Shared schema-loading chrome for dashboard **view** and **edit** modes.
 */
export function DashboardPageLoadingSkeleton({
  className,
  hideChrome = false,
  toolbarActionCount = 4,
}: DashboardPageLoadingSkeletonProps) {
  return (
    <div
      className={cn(
        'container mx-auto space-y-6 px-2 py-6 pt-0 sm:px-4',
        className,
      )}
    >
      {!hideChrome ? <DashboardHeroSkeleton /> : null}
      {!hideChrome ? <DashboardToolbarSkeleton actionCount={toolbarActionCount} /> : null}

      <div
        className={cn(
          DASHBOARD_KPI_INDICATOR_CONTAINER_CLASS,
          DASHBOARD_BENTO_TRAY_CLASS,
        )}
      >
        <div className={DASHBOARD_BENTO_KPI_GRID_CLASS}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="min-h-0 col-span-1">
              <ChartSkeleton
                componentType="trendCard"
                dashboardTile
                showTargetFooter
                cardRoundnessPx={DASHBOARD_BENTO_CARD_ROUNDNESS_PX}
              />
            </div>
          ))}
        </div>
      </div>

      <div className={cn('space-y-6', !hideChrome && DASHBOARD_BENTO_TRAY_CLASS)}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-full min-h-0">
              <div
                style={{
                  height: getDefaultCardHeightPx(i % 2 === 0 ? 'line' : 'bar'),
                  borderRadius: DASHBOARD_BENTO_CARD_ROUNDNESS_PX,
                }}
                className={cn(
                  'flex h-full min-h-0 flex-col overflow-hidden',
                  DASHBOARD_BENTO_TILE_CLASS,
                )}
              >
                <DashboardTileHeaderSkeleton showSubtitle />
                <div className="min-h-0 flex-1">
                  <ChartSkeleton
                    componentType={i % 2 === 0 ? 'line' : 'bar'}
                    cardRoundnessPx={DASHBOARD_BENTO_CARD_ROUNDNESS_PX}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

DashboardPageLoadingSkeleton.displayName = 'DashboardPageLoadingSkeleton';
