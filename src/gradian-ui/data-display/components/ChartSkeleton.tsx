'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { DashboardChartComponentType } from '@/gradian-ui/data-display/types/dashboard-schema';
import { TrendCardSkeleton, DashboardTrendCardTileSkeleton } from '@/gradian-ui/analytics/charts/trend-card/components/TrendCardSkeleton';
import { DASHBOARD_SKELETON_BONE_CLASS } from '@/gradian-ui/data-display/components/dashboard-skeleton-chrome';
import { DASHBOARD_BENTO_CARD_ROUNDNESS_PX, DASHBOARD_BENTO_TILE_CLASS } from '@/gradian-ui/data-display/utils/dashboard-bento-styles';

export type ChartSkeletonProps = {
  componentType: DashboardChartComponentType;
  /** Match live tile corner radius (IndicatorTile / ChartWrapper default 28). */
  cardRoundnessPx?: number;
  /** Trend card: render body only (header provided by ChartWrapper). */
  contentOnly?: boolean;
  /** Trend card: show target progress footer placeholder (KPI tiles with targets). */
  showTargetFooter?: boolean;
  /** Fill the parent plot area (markdown / dashboard embed loading). */
  fillContainer?: boolean;
  /** Dashboard KPI tile shell + compact trend-card body (schema loading placeholders). */
  dashboardTile?: boolean;
};

export const ChartSkeleton: React.FC<ChartSkeletonProps> = ({
  componentType,
  cardRoundnessPx = DASHBOARD_BENTO_CARD_ROUNDNESS_PX,
  contentOnly = false,
  showTargetFooter = false,
  fillContainer = false,
  dashboardTile = false,
}) => {
  const cardRadius = Number.isFinite(cardRoundnessPx) ? cardRoundnessPx : DASHBOARD_BENTO_CARD_ROUNDNESS_PX;
  const bone = DASHBOARD_SKELETON_BONE_CLASS;
  const chartShellClass = cn(
    'w-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse',
    fillContainer && 'h-full',
  );

  if (dashboardTile) {
    return (
      <DashboardTrendCardTileSkeleton
        showTargetFooter={showTargetFooter}
        cardRoundnessPx={cardRadius}
      />
    );
  }

  if (componentType === 'trendCard') {
    return (
      <TrendCardSkeleton
        contentOnly={contentOnly}
        showTargetFooter={showTargetFooter}
        cardRoundnessPx={cardRadius}
      />
    );
  }

  // Indicator (KPI tile) skeleton — outer shell matches IndicatorTile.
  if (componentType === 'indicator') {
    return (
      <div
        className={cn(
          'kpi-indicator relative flex h-full flex-col justify-between overflow-hidden p-4 pt-9 animate-pulse',
          DASHBOARD_BENTO_TILE_CLASS,
        )}
        style={{ borderRadius: cardRadius }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-3 start-0 z-[1] w-[3px] rounded-full bg-slate-300/80 dark:bg-slate-600/70"
        />
        <div className="min-w-0 shrink-0 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className={cn('h-3.5 w-3.5 rounded', bone)} />
            <Skeleton className={cn('h-3.5 w-24 rounded', bone)} />
          </div>

          <div className="flex min-h-[48px] items-end justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Skeleton className={cn('h-8 w-14 rounded', bone)} />
              <Skeleton className={cn('mt-2 h-6 w-24 rounded-full', bone)} />
            </div>

            <div className="flex h-[38px] w-[24%] min-w-[58px] max-w-[96px] items-center justify-end">
              <Skeleton className={cn('h-full w-full rounded', bone)} />
            </div>
          </div>
        </div>

        <div className="mt-auto space-y-1.5 pt-2">
          <div className="flex items-center justify-between">
            <Skeleton className={cn('h-2.5 w-10 rounded', bone)} />
            <Skeleton className={cn('h-2.5 w-8 rounded', bone)} />
          </div>
          <Skeleton className={cn('h-1.5 w-full rounded-full', bone)} />
          <div className="flex items-center justify-between">
            <Skeleton className={cn('h-2.5 w-10 rounded', bone)} />
            <Skeleton className={cn('h-2.5 w-10 rounded', bone)} />
          </div>
        </div>
      </div>
    );
  }

  // KPI gallery skeleton — bento grid of tiles
  if (componentType === 'kpiGallery') {
    return (
      <div
        className={cn(
          'flex min-w-0 w-full animate-pulse flex-wrap content-start gap-5 p-2',
          DASHBOARD_BENTO_TILE_CLASS,
        )}
        style={{ borderRadius: cardRadius }}
      >
        <div className="min-h-[18rem] min-w-0 flex-[2_1_22rem] basis-[min(100%,22rem)] rounded-[1.75rem] bg-slate-200/80 dark:bg-slate-800" />
        <div className="min-h-[11rem] min-w-0 flex-[1_1_11rem] basis-[min(100%,11rem)] rounded-[1.75rem] bg-slate-300/70 dark:bg-slate-700" />
        <div className="min-h-[11rem] min-w-0 flex-[1_1_11rem] basis-[min(100%,11rem)] rounded-[1.75rem] bg-slate-300/70 dark:bg-slate-700" />
        <div className="min-h-[11rem] min-w-0 flex-[2_1_22rem] basis-[min(100%,22rem)] rounded-[1.75rem] bg-slate-300/70 dark:bg-slate-700" />
      </div>
    );
  }

  // Leaderboard skeleton
  if (componentType === 'leaderboard') {
    return (
      <div className="w-full h-full min-h-0 flex flex-col animate-pulse px-2 py-2">
        <div className="flex items-end justify-center gap-6 px-2 pt-2">
          {[1, 2, 3].map((r) => (
            <div
              key={r}
              className={[
                'rounded-2xl backdrop-blur',
                'flex flex-col items-center px-3 pt-3',
                r === 2 ? 'w-[160px] h-[220px]' : r === 1 ? 'w-[140px] h-[190px]' : 'w-[120px] h-[175px]',
              ].join(' ')}
            >
              <div
                className={
                  r === 2
                    ? 'rounded-full h-[86px] w-[86px]'
                    : r === 1
                      ? 'rounded-full h-[74px] w-[74px]'
                      : 'rounded-full h-[60px] w-[60px]'
                }
                style={{}}
              >
                <Skeleton className="h-full w-full rounded-full" />
              </div>
              <Skeleton className={r === 2 ? 'mt-3 h-4 w-24 rounded' : 'mt-3 h-3 w-20 rounded'} />
              <Skeleton className={r === 2 ? 'mt-2 h-4 w-28 rounded' : 'mt-2 h-3 w-24 rounded'} />
              <div className="mt-auto pb-2 w-full px-2">
                <Skeleton className={r === 2 ? 'h-4 w-20 rounded mx-auto' : 'h-4 w-16 rounded mx-auto'} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 px-2 pb-2 overflow-hidden">
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-white/60 dark:bg-slate-900/30 border border-slate-200/60 dark:border-slate-800/60 px-2 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Skeleton className="h-3 w-6 rounded" />
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="min-w-0">
                    <Skeleton className="h-3 w-32 rounded" />
                    <Skeleton className="mt-1 h-3 w-24 rounded" />
                  </div>
                </div>
                <Skeleton className="h-4 w-10 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Chart-like skeletons for the rest of chart component types.
  switch (componentType) {
    case 'distributionChart': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="flex items-end gap-2 h-full pt-8 pb-8">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="flex-1 rounded-t" style={{ height: `${20 + (i % 5) * 10}px` } as any} />
              ))}
            </div>
            <div className="absolute left-4 right-4 top-1/3">
              <Skeleton className="h-2 w-full rounded" />
            </div>
            <div className="absolute inset-0">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute rounded-full bg-slate-400/30 dark:bg-slate-600/30"
                  style={{ width: 8, height: 8, left: `${12 + (i % 6) * 13}%`, top: `${16 + Math.floor(i / 6) * 40}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }
    case 'controlChart': {
      // Control chart skeleton: line area + status/output blocks.
      return (
        <div className={chartShellClass}>
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-28 rounded-md" />
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
          </div>

          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            {/* chart grid */}
            <div className="absolute inset-0 grid grid-rows-4 gap-2 opacity-65 p-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-2 w-full rounded" />
              ))}
            </div>

            {/* mean / control limit lines */}
            <div className="absolute left-3 right-3 top-[30%]">
              <Skeleton className="h-1.5 w-full rounded" />
            </div>
            <div className="absolute left-3 right-3 top-[45%]">
              <Skeleton className="h-1.5 w-full rounded" />
            </div>
            <div className="absolute left-3 right-3 top-[60%]">
              <Skeleton className="h-1.5 w-full rounded" />
            </div>

            {/* value line + markers */}
            <div className="absolute left-4 right-4 top-[54%]">
              <Skeleton className="h-2 w-full rounded" />
            </div>
            <div className="absolute left-[20%] top-[52%]">
              <Skeleton className="h-3 w-3 rounded-full" />
            </div>
            <div className="absolute left-[58%] top-[42%]">
              <Skeleton className="h-3 w-3 rounded-full" />
            </div>
            <div className="absolute left-[78%] top-[64%]">
              <Skeleton className="h-3 w-3 rounded-full" />
            </div>
          </div>

          {/* overall status + output sections */}
          <div className="space-y-2">
            <Skeleton className="h-6 w-40 rounded-md" />
            <div className="rounded-lg border border-slate-200/60 dark:border-slate-800/60 p-2">
              <Skeleton className="h-3 w-36 rounded mb-2" />
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 rounded" />
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200/60 dark:border-slate-800/60 p-2">
              <Skeleton className="h-3 w-28 rounded mb-2" />
              <div className="grid grid-cols-2 gap-2">
                <Skeleton className="h-5 rounded" />
                <Skeleton className="h-5 rounded" />
              </div>
            </div>
          </div>
        </div>
      );
    }
    case 'line':
    case 'ranking':
    case 'area':
    case 'candlestick': {
      // Grid + a few polyline segments
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-2/3 rounded" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40">
            <div className="absolute inset-0 grid grid-cols-1 grid-rows-4 gap-2 opacity-70 p-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-2 w-full rounded" />
              ))}
            </div>
            <div className="absolute inset-0">
              <div className="absolute left-3 right-3 top-1/4 h-2">
                <Skeleton className="h-2 w-full rounded" />
              </div>
              <div className="absolute left-3 right-10 top-2/4 h-2">
                <Skeleton className="h-2 w-full rounded" />
              </div>
              <div className="absolute left-10 right-3 top-3/4 h-2">
                <Skeleton className="h-2 w-full rounded" />
              </div>
            </div>
          </div>
        </div>
      );
    }

    case 'horizontalBar':
    case 'barRace': {
      // Horizontal bars: category axis on the left, values extend right
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="absolute left-4 top-4 bottom-10 w-16 opacity-60 space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-3 w-full rounded" />
              ))}
            </div>
            <div className="flex flex-col justify-center gap-2 h-full pl-24 pr-4 pt-4 pb-8">
              {Array.from({ length: 6 }).map((_, i) => {
                const w = 35 + (i % 4) * 12;
                return (
                  <div key={i} className="flex items-center gap-2">
                    <Skeleton className="h-4 rounded" style={{ width: `${w}%` } as any} />
                  </div>
                );
              })}
            </div>
            <div className="absolute bottom-4 left-24 right-4 flex">
              <Skeleton className="h-2 w-full rounded" />
            </div>
          </div>
        </div>
      );
    }

    case 'pareto': {
      // Bars + cumulative line placeholder
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="absolute right-4 top-8 bottom-12 w-8 flex flex-col items-end gap-1 opacity-70">
              {[100, 80, 60, 40, 20, 0].map((n) => (
                <Skeleton key={n} className="h-2 w-6 rounded" />
              ))}
            </div>
            <div className="flex items-end gap-2 h-full pt-8 pr-14 pb-8 pl-4">
              {Array.from({ length: 8 }).map((_, i) => {
                const h = 20 + (i % 5) * 10;
                return (
                  <div key={i} className="flex-1 flex flex-col justify-end">
                    <Skeleton className="w-full rounded-t" style={{ height: `${h}px` } as any} />
                  </div>
                );
              })}
            </div>
            <div className="absolute left-1/3 top-12 bottom-16 w-px bg-slate-400/50 dark:bg-slate-500/50" />
            <div className="absolute inset-x-4 top-1/4 h-2 opacity-80">
              <Skeleton className="h-2 w-full rounded" />
            </div>
          </div>
        </div>
      );
    }

    case 'bar': {
      // Bars with axis placeholder
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="absolute left-4 top-4 bottom-10 w-2 opacity-60">
              <Skeleton className="h-full w-full rounded" />
            </div>
            <div className="flex items-end gap-3 h-full pt-8">
              {Array.from({ length: 8 }).map((_, i) => {
                const h = 18 + (i % 5) * 8;
                return (
                  <div key={i} className="flex-1">
                    <Skeleton className="w-full rounded" style={{ height: `${h}px` } as any} />
                  </div>
                );
              })}
            </div>
            <div className="absolute left-4 right-4 bottom-4 flex gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-2 flex-1 rounded" />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'pie':
    case 'donut': {
      return (
        <div className="w-full h-full min-h-0 flex items-center justify-center gap-4 px-2 py-2 animate-pulse">
          <div className="relative">
            <div className="rounded-full bg-slate-100/30 dark:bg-slate-900/40" style={{ width: 110, height: 110 }} />
            {componentType === 'donut' ? (
              <div
                className="absolute inset-6 rounded-full bg-slate-900/15 dark:bg-slate-950/20"
                style={{ width: 50, height: 50, left: 30, top: 30 }}
              />
            ) : null}
          </div>
          <div className="flex-1 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <Skeleton className="h-3 w-3 rounded-full" />
                <Skeleton className="h-3 w-full rounded" />
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'radar': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-2/3 rounded" />
            <Skeleton className="h-8 w-12 rounded" />
          </div>
          <div className="flex-1 rounded-xl bg-slate-100/30 dark:bg-slate-900/40 flex items-center justify-center">
            <div className="relative w-[140px] h-[140px]">
              <div className="absolute inset-0 rounded-full bg-slate-100/20 dark:bg-slate-900/20" />
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute left-1/2 top-1/2 w-[60px] h-[2px] bg-slate-400/40 dark:bg-slate-600/40 origin-left"
                  style={{ transform: `translate(-50%, -50%) rotate(${i * 30}deg)` }}
                />
              ))}
              <Skeleton className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: 60, height: 60 } as any} />
            </div>
          </div>
        </div>
      );
    }

    case 'parallel': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-3 w-16 rounded" />
            ))}
          </div>
          <div className="flex-1 flex items-stretch justify-between gap-2 px-2 rounded-xl bg-slate-100/30 dark:bg-slate-900/40 py-4">
            {Array.from({ length: 4 }).map((_, col) => (
              <div key={col} className="flex-1 flex flex-col items-center justify-between gap-2">
                <Skeleton className="h-2 w-full rounded" />
                {Array.from({ length: 3 }).map((_, j) => (
                  <Skeleton key={j} className="h-1 w-full rounded opacity-60" />
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'scatter':
    case 'quadrant': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-2/3 rounded" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="absolute inset-0 opacity-60 grid grid-cols-4 grid-rows-4 gap-2 p-3">
              {Array.from({ length: 16 }).map((_, i) => (
                <Skeleton key={i} className="h-2 w-full rounded" />
              ))}
            </div>
            <div className="absolute inset-0">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute rounded-full bg-slate-400/30 dark:bg-slate-600/30"
                  style={{
                    width: 10,
                    height: 10,
                    left: `${10 + (i % 6) * 14}%`,
                    top: `${12 + Math.floor(i / 6) * 38}%`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'boxPlot': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-1/2 rounded" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-3 w-12 rounded" />
              <Skeleton className="h-3 w-12 rounded" />
            </div>
          </div>

          <div className="relative flex-1 rounded-xl overflow-hidden bg-slate-100/30 dark:bg-slate-900/40 p-4">
            {/* horizontal grid lines */}
            <div className="absolute inset-x-4 top-6 bottom-12 grid grid-rows-4 gap-3 opacity-60">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-2 w-full rounded" />
              ))}
            </div>

            {/* y-axis stub */}
            <div className="absolute left-4 top-6 bottom-12 w-2 opacity-55">
              <Skeleton className="h-full w-full rounded" />
            </div>

            {/* box/whisker glyphs */}
            <div className="absolute left-8 right-6 top-6 bottom-12 flex items-end justify-between gap-3">
              {Array.from({ length: 6 }).map((_, i) => {
                const boxHeight = 24 + (i % 3) * 10;
                const whiskerTop = 14 + (i % 2) * 6;
                const whiskerBottom = 10 + (i % 3) * 4;
                return (
                  <div key={i} className="relative flex-1 h-full">
                    <div className="absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-px bg-slate-400/45 dark:bg-slate-600/45" />
                    <div
                      className="absolute left-1/2 -translate-x-1/2 right-auto w-[70%] max-w-[52px] rounded-md border border-slate-400/55 dark:border-slate-600/55 bg-slate-300/45 dark:bg-slate-700/45"
                      style={{ height: `${boxHeight}px`, bottom: `${whiskerBottom + 12}px` }}
                    />
                    <div
                      className="absolute left-1/2 -translate-x-1/2 w-[70%] max-w-[52px] h-[2px] bg-slate-500/65 dark:bg-slate-400/65"
                      style={{ bottom: `${whiskerBottom + 12 + Math.floor(boxHeight / 2)}px` }}
                    />
                    <div
                      className="absolute left-1/2 -translate-x-1/2 w-[36%] max-w-[24px] h-[2px] bg-slate-500/65 dark:bg-slate-400/65"
                      style={{ top: `${whiskerTop}px` }}
                    />
                    <div
                      className="absolute left-1/2 -translate-x-1/2 w-[36%] max-w-[24px] h-[2px] bg-slate-500/65 dark:bg-slate-400/65"
                      style={{ bottom: `${whiskerBottom}px` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* x-axis labels */}
            <div className="absolute left-8 right-6 bottom-3 flex justify-between gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className={i % 2 ? 'h-2 w-10 rounded' : 'h-2 w-8 rounded'} />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'funnel': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col items-center justify-start gap-2 px-4 py-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => {
            const widthPct = 100 - i * 18;
            return (
              <div
                key={i}
                className="h-10 rounded-lg bg-slate-100/30 dark:bg-slate-900/40 relative overflow-hidden"
                style={{ width: `${widthPct}%` }}
              >
                <Skeleton className="absolute inset-0" />
              </div>
            );
          })}
        </div>
      );
    }

    case 'heatmap':
    case '3dHeatmap': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-2/3 rounded" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="flex-1 rounded-xl bg-slate-100/30 dark:bg-slate-900/40 p-4">
            <div className="grid grid-cols-6 gap-2 h-full">
              {Array.from({ length: 30 }).map((_, i) => (
                <Skeleton key={i} className="h-3 rounded" />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'graph': {
      return (
        <div className="w-full h-full min-h-0 flex items-center justify-center p-4 animate-pulse">
          <div className="relative w-full h-full rounded-xl bg-slate-100/30 dark:bg-slate-900/40 overflow-hidden">
            {/* central node */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-200/40 dark:bg-slate-700/40"
              style={{ width: 74, height: 74 }}
            />
            {/* peripheral nodes */}
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="absolute rounded-full bg-slate-200/40 dark:bg-slate-700/40"
                style={{
                  width: 22,
                  height: 22,
                  left: `calc(50% + ${Math.cos((i * Math.PI) / 3) * 140}px - 11px)`,
                  top: `calc(50% + ${Math.sin((i * Math.PI) / 3) * 140}px - 11px)`,
                }}
              />
            ))}
            {/* lines */}
            <div className="absolute inset-0 opacity-60">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute left-1/2 top-1/2 w-24 h-0.5 bg-slate-400/30 dark:bg-slate-600/30 origin-left"
                  style={{ transform: `translateY(-50%) rotate(${i * 30}deg)` }}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'flowGraph': {
      return (
        <div className="w-full h-full min-h-0 flex items-center justify-center p-4 animate-pulse">
          <div className="relative flex w-full h-full items-center justify-center gap-8 rounded-xl bg-slate-100/30 dark:bg-slate-900/40 overflow-hidden px-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <React.Fragment key={i}>
                <Skeleton className="h-16 w-28 shrink-0 rounded-xl" />
                {i < 3 ? (
                  <div className="h-0.5 w-8 shrink-0 bg-slate-300/50 dark:bg-slate-600/40" />
                ) : null}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    case 'insight': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded" />
            <Skeleton className="h-4 w-40 rounded" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className={i === 0 ? 'h-4 w-3/4 rounded' : 'h-3 w-full rounded'} />
            ))}
          </div>
        </div>
      );
    }

    case 'mermaid':
    case 'infographic': {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <Skeleton className="h-3 w-1/2 rounded" />
          <Skeleton className="flex-1 w-full rounded-xl" />
        </div>
      );
    }

    default: {
      return (
        <div className="w-full h-full min-h-0 flex flex-col gap-3 px-2 py-2 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-2/3 rounded" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <Skeleton className="flex-1 w-full rounded-xl" />
        </div>
      );
    }
  }
};

