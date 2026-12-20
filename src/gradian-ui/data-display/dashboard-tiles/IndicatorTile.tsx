'use client';

import React, { useMemo, useState } from 'react';
import { Info, Maximize2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DemoModeBadge, type RealtimePauseControls } from '@/components/layout/DemoModeBadge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { DashboardKpiConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import { resolveDashboardKpiAiAgentId } from '@/gradian-ui/data-display/types/dashboard-schema';
import { DashboardChartAiAgentButton } from '@/gradian-ui/data-display/components/DashboardChartAiAgentButton';
import { KPIIndicator } from '@/gradian-ui/analytics/indicators/kpi-indicator';
import { KpiIndicatorDecorBg } from '@/gradian-ui/analytics/indicators/kpi-indicator/components/KpiIndicatorDecorBg';
import { pastelizeKpiAccentColor } from '@/gradian-ui/analytics/indicators/kpi-indicator/utils/pastelize-kpi-accent-color';
import { resolveDashboardKpiTrendDirection } from '@/gradian-ui/analytics/indicators/kpi-indicator/utils/resolve-kpi-trend-direction';
import { ChartModal } from '@/gradian-ui/data-display/components/ChartModal';
import { isDashboardRealtimeTileConfig } from '@/gradian-ui/data-display/utils/dashboard-realtime-config';
import { navigateComponentUrl } from '@/gradian-ui/data-display/utils/navigate-component-url';
import { DASHBOARD_BENTO_CARD_ROUNDNESS_PX, DASHBOARD_BENTO_TILE_CLASS } from '@/gradian-ui/data-display/utils/dashboard-bento-styles';
import {
  dashboardChartTitleOrderClass,
  dashboardChartTitleRowClass,
  dashboardChartTitleTextClass,
  isDashboardChartTitleRtl,
} from '@/gradian-ui/data-display/utils/dashboard-chart-title-layout.util';
import { TileFilterIndicator, applyTileFilterToDataset } from '@/gradian-ui/analytics/charts/shared/tile-filter';
import {
  extractKpiColor,
  extractKpiNumber,
  extractKpiPreviousNumber,
  extractKpiTargetNumber,
  extractKpiCurrentTargetNumber,
  extractKpiTextValue,
  extractKpiTimeSeries,
  extractKpiTimeSeriesLabels,
  extractKpiUnitOverride,
} from '@/gradian-ui/data-display/dashboard-tiles/kpi-tile-utils';
import {
  formatDashboardChartTitleWithUnit,
  resolveDashboardKpiPresentation,
} from '@/gradian-ui/data-display/utils/display-format-string';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/lib/utils';

/**
 * Soft floor for presentation / skeleton sizing when a tile is not stretched by the grid.
 */
export const INDICATOR_CARD_HEIGHT_WITH_TARGET_PX = 210;
export const INDICATOR_CARD_HEIGHT_NO_TARGET_PX = 148;

export const IndicatorTile: React.FC<{
  kpi: DashboardKpiConfig;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  dataset: unknown;
  isRefreshing: boolean;
  onRefresh: (options?: { optimisticClear?: boolean }) => void;
  previousValue?: number;
  timeSeries?: number[];
  timeSeriesLabels?: string[];
  targetValue?: number;
  currentTargetValue?: number;
  dashboardId?: string;
  dashboardTitle: string;
  dashboardSubtitle?: string;
  aiPreloadDataSourceUrl?: string;
  realtimePause?: RealtimePauseControls;
  /** When true, suppress the per-tile LIVE badge (use a consolidated dashboard badge instead). */
  hideLiveBadge?: boolean;
  contextQuery?: Record<string, unknown> | null;
  /** Optional editor actions (ellipsis) rendered next to the filter indicator. */
  headerActions?: React.ReactNode;
  /**
   * Presentation / maximize layout: large `presentation`-size KPI body
   * (same as ChartModal maximize), filling available height.
   */
  presentationLayout?: boolean;
  /** Hide AI + maximize controls (e.g. dashboard edit mode). Refresh / editor actions remain. */
  hideAiMaximize?: boolean;
}> = ({
  kpi,
  title,
  description,
  icon,
  dataset: rawDataset,
  isRefreshing,
  onRefresh,
  previousValue,
  timeSeries,
  timeSeriesLabels,
  targetValue,
  currentTargetValue,
  dashboardId,
  dashboardTitle,
  dashboardSubtitle,
  aiPreloadDataSourceUrl,
  realtimePause,
  hideLiveBadge = false,
  contextQuery,
  headerActions,
  presentationLayout = false,
  hideAiMaximize = false,
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const dataset = useMemo(
    () => applyTileFilterToDataset(rawDataset, kpi.filter),
    [rawDataset, kpi.filter]
  );
  const isTextFormat = (kpi.format ?? 'number') === 'text';
  const textRaw = isTextFormat ? extractKpiTextValue(dataset) : undefined;
  const textValue = isTextFormat
    ? resolveDisplayLabel(textRaw, language, defaultLang).trim()
    : '';
  const value = isTextFormat ? 0 : extractKpiNumber(dataset);
  const resolvedPreviousValue = previousValue ?? extractKpiPreviousNumber(dataset);
  const resolvedTimeSeries = timeSeries ?? extractKpiTimeSeries(dataset);
  const resolvedTimeSeriesLabels = timeSeriesLabels ?? extractKpiTimeSeriesLabels(dataset);
  const resolvedTargetValue = targetValue ?? extractKpiTargetNumber(dataset);
  const resolvedCurrentTargetValue =
    currentTargetValue ?? extractKpiCurrentTargetNumber(dataset);
  const chartColor = extractKpiColor(dataset) ?? kpi.color ?? '#3B82F6';
  const componentUrl =
    typeof kpi.componentUrl === 'string' ? kpi.componentUrl.trim() || undefined : undefined;
  const unitOverrideRaw = extractKpiUnitOverride(dataset);
  const unitOverride = unitOverrideRaw
    ? resolveDisplayLabel(unitOverrideRaw, language, defaultLang).trim() || undefined
    : undefined;
  const presentation = resolveDashboardKpiPresentation({
    value,
    previousValue: resolvedPreviousValue,
    targetValue: resolvedTargetValue,
    currentTargetValue: resolvedCurrentTargetValue,
    timeSeries: resolvedTimeSeries,
    baseUnit: unitOverride ?? kpi.unit,
    formatString: isTextFormat ? undefined : kpi.formatString,
    precision: typeof kpi.precision === 'number' ? kpi.precision : 0,
    lang: language,
    fallbackLang: defaultLang,
  });
  const isValueHeroLayout =
    isTextFormat ||
    (presentation.targetValue === undefined && (presentation.timeSeries?.length ?? 0) < 2);
  const displayUnitLabel =
    (kpi.format ?? 'number') === 'percentage' ? undefined : presentation.unit?.trim() || undefined;
  const titleWithUnit = formatDashboardChartTitleWithUnit(title, displayUnitLabel);
  const titleLayout = {
    order: dashboardChartTitleOrderClass(language),
    row: dashboardChartTitleRowClass(language, presentationLayout),
    text: dashboardChartTitleTextClass(language, presentationLayout),
  };

  const kpiConfigTrend = (kpi.config as { trend?: Record<string, unknown> } | undefined)?.trend;
  const trendPeriod =
    typeof kpiConfigTrend?.period === 'string' ? kpiConfigTrend.period : 'lastPoint';
  const trendDirection = resolveDashboardKpiTrendDirection(
    kpi.config as Record<string, unknown> | undefined
  );

  const baseConfig = {
    id: kpi.id,
    name: title || kpi.id,
    title: title || kpi.id,
    description,
    componentUrl,
    format: (kpi.format ?? 'number') as any,
    precision: presentation.precision,
    color: chartColor,
    icon,
    // Percentage format already renders "%"; avoid passing unit "%" (double symbol in sparkline tooltip).
    // Unit renders under the value in KPIIndicator (no title parentheses).
    unit: (kpi.format ?? 'number') === 'percentage' ? undefined : presentation.unit,
    trend: {
      enabled: !isTextFormat && kpiConfigTrend?.enabled !== false,
      period: trendPeriod,
      showPercentage: kpiConfigTrend?.showPercentage !== false,
      showArrow: kpiConfigTrend?.showArrow !== false,
      direction: trendDirection,
    },
    target: {
      enabled: !isTextFormat && presentation.targetValue !== undefined,
      value: presentation.targetValue ?? 0,
      showProgress: true,
      showPercentage: true,
    },
    styling: presentationLayout
      ? { variant: 'card', size: 'presentation' }
      : { variant: 'minimal', size: 'md' },
    animation: { enabled: false },
  } as any;

  const showRealtimeLiveBadge =
    !hideLiveBadge && isDashboardRealtimeTileConfig(kpi.config as Record<string, unknown> | undefined);

  const headerActionButtons = (
    <>
      <TileFilterIndicator filter={kpi.filter} standalone />
      {headerActions ?? null}
      {showRealtimeLiveBadge ? <DemoModeBadge forceLive realtimePause={realtimePause} /> : null}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
        onClick={() => onRefresh({ optimisticClear: true })}
        disabled={isRefreshing}
        aria-label="Refresh indicator"
      >
        <RefreshCw className="h-4 w-4" />
      </Button>

      {!hideAiMaximize ? (
        <DashboardChartAiAgentButton
          aiAgentId={resolveDashboardKpiAiAgentId(kpi)}
          chartLabel={titleWithUnit}
          dashboardTitle={dashboardTitle}
          dashboardSubtitle={dashboardSubtitle}
          chartDescription={description}
          dataset={dataset}
          preloadDataSourceUrl={aiPreloadDataSourceUrl}
          componentType="indicator"
          chartKey={kpi.chartKey}
          contextQuery={contextQuery}
          {...(aiPreloadDataSourceUrl
            ? {}
            : dashboardId
              ? { dashboardId, tileId: kpi.id }
              : { useInlineDataset: true as const })}
          disabled={isRefreshing}
          aria-label="Open AI agent for this KPI"
          buttonAppearance="ghost"
        />
      ) : null}

      {!hideAiMaximize ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
          onClick={() => setIsModalOpen(true)}
          disabled={isRefreshing}
          aria-label="Maximize indicator"
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      ) : null}
    </>
  );

  return (
    <div className={cn('relative h-full min-h-0', presentationLayout && 'flex flex-col')}>
      <Card
        className={cn(
          'group relative flex h-full min-h-0 flex-col overflow-hidden rounded-[1.75rem]',
          DASHBOARD_BENTO_TILE_CLASS,
          componentUrl && 'cursor-pointer',
        )}
        style={{ borderRadius: DASHBOARD_BENTO_CARD_ROUNDNESS_PX }}
        role={componentUrl ? 'link' : undefined}
        tabIndex={componentUrl ? 0 : undefined}
        onClick={
          componentUrl
            ? (e) => {
                const target = e.target as HTMLElement | null;
                if (target?.closest('button, a, input, textarea, select, [role="menu"]')) {
                  return;
                }
                navigateComponentUrl(componentUrl);
              }
            : undefined
        }
        onKeyDown={
          componentUrl
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigateComponentUrl(componentUrl);
                }
              }
            : undefined
        }
      >
        <KpiIndicatorDecorBg seed={String(kpi.id ?? title ?? 'kpi')} />
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute start-0 z-[1] w-[3px] rounded-full opacity-90 dark:opacity-80',
            presentationLayout ? 'inset-y-4' : 'inset-y-3',
          )}
          style={{ backgroundColor: pastelizeKpiAccentColor(chartColor) }}
        />
        <CardHeader
          className={cn(
            'relative z-10 shrink-0 space-y-1 border-0 p-4 pb-2',
            hideAiMaximize && 'ps-12',
            presentationLayout && 'px-2 pb-1 sm:px-4 sm:pb-2',
          )}
        >
          <div
            dir={isDashboardChartTitleRtl(language) ? 'rtl' : 'ltr'}
            className={cn(
              'grid min-w-0 items-start gap-2',
              presentationLayout
                ? 'grid-cols-1'
                : 'grid-cols-[minmax(0,1fr)_auto]',
            )}
          >
            <CardTitle
              className={cn(
                'flex min-w-0 items-center gap-1.5 overflow-hidden font-semibold leading-normal',
                titleLayout.order.title,
                presentationLayout
                  ? 'justify-center text-center text-base sm:text-xl md:text-2xl lg:text-3xl'
                  : cn('text-sm', titleLayout.row),
              )}
            >
              {icon ? (
                <span
                  className={cn(
                    'flex shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-200',                    presentationLayout
                      ? 'h-9 w-9 sm:h-11 sm:w-11 [&_svg]:h-5 [&_svg]:w-5 sm:[&_svg]:h-6 sm:[&_svg]:w-6'
                      : 'h-7 w-7 [&_svg]:h-3.5 [&_svg]:w-3.5',
                  )}
                >
                  {icon}
                </span>
              ) : null}
              <span
                className={cn(
                  'flex min-w-0 items-center gap-1.5 overflow-hidden',
                  presentationLayout && 'max-w-full justify-center',
                  !presentationLayout && 'flex-1',
                )}
              >
                <span
                  dir="auto"
                  className={cn(
                    'min-w-0 leading-normal',
                    presentationLayout
                      ? 'whitespace-normal break-words text-center'
                      : cn('flex-1 line-clamp-2 break-words', titleLayout.text),
                  )}
                >
                  {title}
                </span>
                {description || componentUrl ? (
                  <TooltipProvider delayDuration={200}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          className={cn(
                            'inline-flex shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:text-slate-500 dark:hover:text-slate-300 dark:focus-visible:ring-slate-500',
                            componentUrl && 'cursor-pointer',
                            presentationLayout && 'text-slate-500 dark:text-slate-400',
                          )}
                          aria-label={componentUrl ? 'Open related view' : 'KPI description'}
                          onClick={(e) => {
                            if (!componentUrl) return;
                            e.preventDefault();
                            e.stopPropagation();
                            navigateComponentUrl(componentUrl);
                          }}
                        >
                          <Info
                            className={presentationLayout ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-3.5 w-3.5'}
                            aria-hidden
                          />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        className={cn(
                          'max-w-xs text-left text-xs',
                          presentationLayout && 'max-w-md text-sm',
                        )}
                      >
                        {description || componentUrl}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : null}
              </span>
            </CardTitle>
            {!presentationLayout ? (
              <div className={cn('no-print flex shrink-0 items-center gap-1 self-start', titleLayout.order.actions)}>
                {headerActionButtons}
              </div>
            ) : null}
          </div>
          {description ? (
            <p
              dir="auto"
              className={cn(
                'min-w-0 py-0.5 font-normal leading-normal text-slate-500 dark:text-slate-400',
                presentationLayout
                  ? 'whitespace-normal break-words text-center text-sm sm:text-base'
                  : cn('line-clamp-1 break-words text-xs', titleLayout.text),
              )}
            >
              {description}
            </p>
          ) : null}
        </CardHeader>

        <CardContent
          className={cn(
            'relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden p-0 pb-1',
            isValueHeroLayout && 'justify-center',
            presentationLayout && 'items-stretch overflow-hidden p-1 sm:p-2',
          )}
        >
          <KPIIndicator
            hideTitle
            showDecorBg={false}
            config={baseConfig}
            value={isTextFormat ? textValue || '—' : presentation.value}
            previousValue={isTextFormat ? undefined : presentation.previousValue}
            timeSeries={isTextFormat ? undefined : presentation.timeSeries}
            timeSeriesLabels={isTextFormat ? undefined : resolvedTimeSeriesLabels}
            target={isTextFormat ? undefined : presentation.targetValue}
            currentTarget={isTextFormat ? undefined : presentation.currentTargetValue}
            className={cn(
              presentationLayout
                ? 'h-full max-h-full w-full min-h-0'
                : 'h-full min-h-0 w-full rounded-none border-0 bg-transparent pt-0 shadow-none',
              isValueHeroLayout && 'justify-center',
            )}
          />
        </CardContent>
      </Card>

      {!presentationLayout && !hideAiMaximize ? (
        <ChartModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={titleWithUnit}
          description={description}
          defaultMaximized
          headerActions={
            <>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300"
                onClick={() => onRefresh({ optimisticClear: false })}
                disabled={isRefreshing}
                aria-label="Refresh indicator"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
              <DashboardChartAiAgentButton
                aiAgentId={resolveDashboardKpiAiAgentId(kpi)}
                chartLabel={titleWithUnit}
                dashboardTitle={dashboardTitle}
                dashboardSubtitle={dashboardSubtitle}
                preloadDataSourceUrl={aiPreloadDataSourceUrl}
                componentType="indicator"
                chartKey={kpi.chartKey}
                contextQuery={contextQuery}
                {...(aiPreloadDataSourceUrl
                  ? {}
                  : dashboardId
                    ? { dashboardId, tileId: kpi.id }
                    : { useInlineDataset: true as const })}
                chartDescription={description}
                dataset={dataset}
                disabled={isRefreshing}
                aria-label="Open AI agent for this KPI"
                buttonAppearance="ghost"
              />
            </>
          }
        >
          <div className="box-border flex h-full min-h-0 w-full min-w-0 flex-1 flex-col p-3 sm:p-5 md:p-6 lg:p-8">
            <div
              className={cn(
                'relative flex h-full min-h-0 w-full min-w-0 flex-1 items-stretch overflow-hidden rounded-[1.75rem] p-3 sm:p-4 md:p-5',
                DASHBOARD_BENTO_TILE_CLASS,
              )}
              style={{ borderRadius: DASHBOARD_BENTO_CARD_ROUNDNESS_PX }}
            >
              <KpiIndicatorDecorBg seed={String(kpi.id ?? title ?? 'kpi')} />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-4 start-0 z-[1] w-[3px] rounded-full opacity-90 dark:opacity-80"
                style={{ backgroundColor: pastelizeKpiAccentColor(chartColor) }}
              />
              <KPIIndicator
                hideTitle
                showDecorBg={false}
                config={{
                  ...baseConfig,
                  styling: { variant: 'card', size: 'presentation' },
                }}
                value={isTextFormat ? textValue || '—' : presentation.value}
                previousValue={isTextFormat ? undefined : presentation.previousValue}
                timeSeries={isTextFormat ? undefined : presentation.timeSeries}
                timeSeriesLabels={isTextFormat ? undefined : resolvedTimeSeriesLabels}
                target={isTextFormat ? undefined : presentation.targetValue}
                currentTarget={isTextFormat ? undefined : presentation.currentTargetValue}
                className="relative z-10 h-full max-h-full w-full min-h-0 rounded-none border-0 bg-transparent shadow-none"
              />
            </div>
          </div>
        </ChartModal>
      ) : null}
    </div>
  );
};
