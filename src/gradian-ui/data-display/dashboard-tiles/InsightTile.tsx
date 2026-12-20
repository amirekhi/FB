'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { DashboardComponentConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import { resolveDashboardComponentAiAgentId } from '@/gradian-ui/data-display/types/dashboard-schema';
import { DashboardChartAiAgentButton } from '@/gradian-ui/data-display/components/DashboardChartAiAgentButton';
import { ChartSkeleton } from '@/gradian-ui/data-display/components/ChartSkeleton';
import { getCardClassName, getDefaultCardHeightPx } from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';
import { InsightDashboardChart } from '@/gradian-ui/analytics/charts/insight/components/InsightDashboardChart';
import type { DashboardChartRenderContext } from '@/gradian-ui/analytics/charts/shared/dashboard-charts/types';
import { InsightCardContent, type InsightCardContentVariant } from './InsightCardContent';
import { componentHasStaticInsight, resolveInsightStaticContent } from './insight-tile-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { DASHBOARD_BENTO_TILE_CLASS } from '@/gradian-ui/data-display/utils/dashboard-bento-styles';
import {
  dashboardChartTitleOrderClass,
  dashboardChartTitleRowClass,
  dashboardChartTitleTextClass,
} from '@/gradian-ui/data-display/utils/dashboard-chart-title-layout.util';

export const INSIGHT_CARD_HEIGHT_PX = 280;

export type InsightTileProps = {
  component: DashboardComponentConfig;
  title: string;
  description?: string;
  lang: string;
  fallbackLang: string;
  dataset?: unknown;
  dashboardData?: Record<string, unknown>;
  isLoading?: boolean;
  variant?: InsightCardContentVariant;
  dashboardId?: string;
  dashboardTitle: string;
  dashboardSubtitle?: string;
  dashboardDataSourceUrl?: string;
  aiPreloadDataSourceUrl?: string;
  cardRoundnessPx?: number;
  fillHeight?: boolean;
  /** Skip tile entrance motion (e.g. dashboard tab remount after first visit). */
  skipEntranceAnimation?: boolean;
  onRefresh?: (options?: { optimisticClear?: boolean }) => void;
};

export function InsightTile({
  component,
  title,
  description,
  lang,
  fallbackLang,
  dataset,
  dashboardData,
  isLoading = false,
  variant = 'dashboard',
  dashboardId,
  dashboardTitle,
  dashboardSubtitle,
  dashboardDataSourceUrl,
  aiPreloadDataSourceUrl,
  cardRoundnessPx,
  fillHeight = false,
  skipEntranceAnimation = false,
  onRefresh,
}: InsightTileProps) {
  const staticInsight = useMemo(
    () => resolveInsightStaticContent(component, lang, fallbackLang),
    [component, lang, fallbackLang]
  );
  const useStatic = componentHasStaticInsight(component);
  const chartKey = component.chartKey ?? component.id;
  const heightPx = fillHeight ? undefined : getDefaultCardHeightPx('insight');
  const cardRoundness = cardRoundnessPx ?? 28;

  const renderCtx: DashboardChartRenderContext = useMemo(
    () => ({
      componentType: 'insight',
      title,
      componentConfig: component,
      dataset,
      dashboardData,
      chartKey,
      lang,
      fallbackLang,
    }),
    [component, dataset, dashboardData, chartKey, lang, fallbackLang, title]
  );

  const aiContentMaxHeight = fillHeight ? 360 : Math.max(180, (heightPx ?? INSIGHT_CARD_HEIGHT_PX) - 72);
  const titleLayout = useMemo(
    () => ({
      order: dashboardChartTitleOrderClass(lang),
      row: dashboardChartTitleRowClass(lang),
      text: dashboardChartTitleTextClass(lang),
    }),
    [lang],
  );

  const tileMotionProps = skipEntranceAnimation
    ? {}
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.25 },
      };
  const TileRoot = skipEntranceAnimation ? 'div' : motion.div;

  if (useStatic && variant === 'presentation') {
    return (
      <TileRoot {...tileMotionProps} className={getCardClassName(component.colSpan)}>
        <InsightCardContent
          title={staticInsight.title || title}
          body={staticInsight.body}
          variant="presentation"
        />
      </TileRoot>
    );
  }

  return (
    <TileRoot
      {...tileMotionProps}
      className={getCardClassName(component.colSpan)}
      style={{ borderRadius: cardRoundness }}
    >
      <Card
        className={cn(
          'flex h-full min-h-0 flex-col overflow-hidden rounded-[1.75rem]',
          DASHBOARD_BENTO_TILE_CLASS,
        )}
        style={{
          borderRadius: cardRoundness,
          ...(heightPx != null && !fillHeight ? { minHeight: heightPx } : {}),
        }}
      >
        <CardHeader className="shrink-0 space-y-1 px-4 py-3">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <CardTitle
              className={cn(
                'flex min-w-0 items-center gap-2 overflow-hidden whitespace-normal break-words text-sm font-semibold leading-normal text-slate-900 dark:text-slate-100',
                titleLayout.order.title,
                titleLayout.row,
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-200">
                <IconRenderer iconName="Sparkles" className="h-3.5 w-3.5" />
              </span>
              <span dir="auto" className={cn('min-w-0 flex-1', titleLayout.text)}>
                {title}
              </span>
            </CardTitle>
            <div className={cn('no-print flex shrink-0 items-center gap-1 self-start', titleLayout.order.actions)}>
              {onRefresh && !useStatic ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
                  onClick={() => onRefresh({ optimisticClear: true })}
                  disabled={isLoading}
                  aria-label="Refresh insight"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              ) : null}
              {!useStatic ? (
                <DashboardChartAiAgentButton
                  aiAgentId={resolveDashboardComponentAiAgentId(component)}
                  chartLabel={title}
                  dashboardTitle={dashboardTitle}
                  dashboardSubtitle={dashboardSubtitle}
                  chartDescription={description}
                  dataset={dataset ?? dashboardData}
                  preloadDataSourceUrl={aiPreloadDataSourceUrl ?? dashboardDataSourceUrl}
                  componentType="insight"
                  chartKey={component.chartKey}
                  {...(aiPreloadDataSourceUrl || dashboardDataSourceUrl
                    ? {}
                    : dashboardId
                      ? { dashboardId, tileId: component.id }
                      : { useInlineDataset: true as const })}
                  disabled={isLoading}
                  buttonAppearance="ghost"
                />
              ) : null}
            </div>
          </div>
          {description ? (
            <p
              dir="auto"
              className="min-w-0 whitespace-normal break-words text-xs font-normal leading-normal text-slate-500 dark:text-slate-400"
            >
              {description}
            </p>
          ) : null}
        </CardHeader>

        <CardContent
          className={cn(
            'flex min-h-0 flex-1 flex-col p-4 pt-3',
            fillHeight ? 'h-full' : ''
          )}
        >
          {isLoading && !useStatic ? (
            <div className="min-h-[160px] flex-1">
              <ChartSkeleton componentType="insight" />
            </div>
          ) : useStatic ? (
            <InsightCardContent
              title={staticInsight.title || title}
              body={staticInsight.body}
              variant={variant}
            />
          ) : (
            <div
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
              style={fillHeight ? undefined : { minHeight: aiContentMaxHeight }}
            >
              <InsightDashboardChart
                ctx={renderCtx}
                safeTitle={title}
                embedded
                maxContentHeight={aiContentMaxHeight}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </TileRoot>
  );
}
