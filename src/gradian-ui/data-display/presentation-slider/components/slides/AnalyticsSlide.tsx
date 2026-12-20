'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { cn } from '@/lib/utils';
import {
  getDashboardTabGridColumnsConfig,
  type DashboardTabConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { GridBuilder } from '@/gradian-ui/layout/grid-builder/components/GridBuilder';
import {
  ChartWrapper,
  useDashboardTileData,
} from '@/gradian-ui/data-display/dashboard-tiles';
import { kpiConfigAsTrendCardComponent } from '@/gradian-ui/data-display/dashboard-tiles/kpi-tile-utils';
import { PresentationAnalyticsComponentTile } from '../PresentationAnalyticsComponentTile';
import { buildPresentationAnalyticsComponents } from '../../utils/presentation-analytics-components.util';
import { resolvePresentationTileAiPreloadUrl } from '../../utils/presentation-tile-ai-preload.util';
import { ChartSkeleton } from '@/gradian-ui/data-display/components/ChartSkeleton';
import { isDashboardKpiRowComponentType } from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';
import { SlideShell } from '../SlideShell';
import type { PresentationAnalyticsSlide } from '../../types/presentation-deck.types';
import { usePresentationSliderContext } from '../../contexts/PresentationSliderContext';
import {
  createDebouncedDashboardEchartsResize,
  notifyDashboardEchartsResize,
} from '@/gradian-ui/analytics/charts/shared/utils/dashboard-echarts-resize';
import { inferSemanticModelIdFromBindingOrModelRefs } from '@/gradian-ui/data-display/utils/dashboard-semantic';
import type { DashboardSchema } from '@/gradian-ui/data-display/types/dashboard-schema';

/** Compact slide chrome title — keeps chart body dominant in presentation mode. */
const ANALYTICS_SLIDE_TITLE_CLASS =
  'w-full shrink-0 text-center text-sm font-semibold leading-snug text-[var(--ps-text-primary)] sm:text-base';

export function AnalyticsSlide({
  slide,
  slideIndex,
  isActive,
}: {
  slide: PresentationAnalyticsSlide;
  slideIndex: number;
  isActive: boolean;
}) {
  const {
    deck,
    lang,
    fallbackLang,
    fillsHeight,
    prefetchedByBaseUrl,
    initialChartDataByRequirementId,
    contextQuery,
    semanticModelsById,
  } = usePresentationSliderContext();
  const kpis = (slide.kpis ?? []).filter((k) => isDashboardKpiRowComponentType(k.componentType));
  const components = useMemo(() => buildPresentationAnalyticsComponents(slide), [slide]);
  const cardRoundness = deck.deck.theme?.cardRoundness ?? 16;
  const singleKpi = kpis.length === 1;
  const singleComponent = components.length === 1;
  /** Tile chrome (icon + title + description) owns the heading — skip slide h2. */
  const hideSlideTitle =
    fillsHeight && ((singleKpi && components.length === 0) || (singleComponent && kpis.length === 0));
  const schemaForModelLookup = useMemo(
    () =>
      ({
        id: deck.deck.id,
        modelRefs: deck.deck.modelRefs,
      }) as DashboardSchema,
    [deck.deck.id, deck.deck.modelRefs]
  );

  const {
    chartDataByRequirementId,
    loadingRequirementIds,
    refreshRequirement,
    refreshNonceByRequirementId,
  } = useDashboardTileData({
    dataSourceUrl: slide.dataSourceUrl,
    kpis: slide.kpis,
    components: slide.components,
    contextId: deck.deck.id,
    enabled: isActive,
    prefetchedByBaseUrl,
    initialChartDataByRequirementId,
  });

  const deckTitle = deck.deck.title;
  const deckSubtitle = deck.deck.subtitle;
  const defaultCalendar = deck.deck.defaultCalendar;
  const chartGridRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isActive) return;
    notifyDashboardEchartsResize();
  }, [isActive, slide.id]);

  useEffect(() => {
    if (!isActive) return;
    const el = chartGridRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const debounced = createDebouncedDashboardEchartsResize(80);
    const ro = new ResizeObserver(() => {
      debounced.schedule();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      debounced.cancel();
    };
  }, [isActive, slide.id]);

  // Inactive neighbor slides keep a light shell (carousel needs the slot).
  if (!isActive) {
    return (
      <SlideShell
        slideIndex={slideIndex}
        clipOverflow={fillsHeight}
        contentClassName={cn(fillsHeight && 'min-h-0 overflow-hidden pb-10 sm:pb-11 md:pb-12')}
      >
        {slide.title && !hideSlideTitle ? (
          <h2 className={ANALYTICS_SLIDE_TITLE_CLASS}>{slide.title}</h2>
        ) : null}
        <div className={cn('mt-3 min-h-0', fillsHeight && 'flex min-h-0 flex-1 flex-col')}>
          <ChartSkeleton
            componentType={kpis.length > 0 && components.length === 0 ? 'trendCard' : 'line'}
            contentOnly={kpis.length > 0 && components.length === 0}
          />
        </div>
      </SlideShell>
    );
  }

  return (
    <SlideShell
      slideIndex={slideIndex}
      clipOverflow={fillsHeight}
      contentClassName={cn(
        fillsHeight && 'min-h-0 overflow-hidden pb-10 sm:pb-11 md:pb-12'
      )}
    >
      {/* Single-tile slides: IndicatorTile / ChartWrapper own title + icon + description. */}
      {slide.title && !hideSlideTitle ? (
        <h2 className={ANALYTICS_SLIDE_TITLE_CLASS}>{slide.title}</h2>
      ) : null}

      {kpis.length > 0 ? (
        <div
          className={cn(
            'mt-3 grid gap-3',
            singleKpi ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
            fillsHeight && singleKpi && 'min-h-0 flex-1',
            fillsHeight && singleKpi && 'mt-0'
          )}
        >
          {kpis.map((kpi) => {
            const kpiData = chartDataByRequirementId[kpi.chartKey];

            return (
              <div
                key={kpi.id}
                className={cn('min-h-0', singleKpi && fillsHeight && 'h-full')}
              >
                {kpiData === undefined ? (
                  <ChartSkeleton
                    componentType="trendCard"
                    contentOnly
                    cardRoundnessPx={cardRoundness}
                  />
                ) : (
                  <ChartWrapper
                    component={kpiConfigAsTrendCardComponent(kpi)}
                    requirementId={kpi.chartKey}
                    dataset={kpiData}
                    isLoading={loadingRequirementIds[kpi.chartKey] === true}
                    lang={lang}
                    fallbackLang={fallbackLang}
                    dashboardId={deck.deck.id}
                    dashboardDataSourceUrl={slide.dataSourceUrl}
                    aiPreloadDataSourceUrl={resolvePresentationTileAiPreloadUrl(kpi, slide.dataSourceUrl)}
                    dashboardTitle={deckTitle}
                    dashboardSubtitle={deckSubtitle}
                    contextQuery={contextQuery}
                    cardRoundnessPx={cardRoundness}
                    fillHeight={fillsHeight && singleKpi}
                    defaultCalendar={defaultCalendar}
                    semanticModel={
                      inferSemanticModelIdFromBindingOrModelRefs(schemaForModelLookup, kpi.semanticBinding)
                        ? semanticModelsById?.get(
                            inferSemanticModelIdFromBindingOrModelRefs(schemaForModelLookup, kpi.semanticBinding)!,
                          )
                        : undefined
                    }
                    onRefresh={(options) =>
                      refreshRequirement(
                        {
                          requirementId: kpi.chartKey,
                          tileId: kpi.id,
                          chartKey: kpi.chartKey,
                          dataSourceUrl: kpi.dataSourceUrl,
                        },
                        options,
                      )
                    }
                    refreshNonce={refreshNonceByRequirementId[kpi.chartKey] ?? 0}
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      {components.length > 0 ? (
        <div
          ref={chartGridRef}
          className={cn(
            'mt-3 min-h-0',
            fillsHeight ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'flex-1',
            hideSlideTitle && 'mt-0'
          )}
        >
          <GridBuilder
            className={cn(fillsHeight && 'h-full min-h-0 auto-rows-fr')}
            config={{
              id: `presentation-slide-${slide.id}`,
              name: slide.id,
              columns: getDashboardTabGridColumnsConfig({
                id: slide.id,
                label: [{ en: slide.id }],
                columns: slide.columns ?? 2,
                components: [],
              } as DashboardTabConfig),
              gap: 6,
              responsive: true,
            }}
          >
            {components.map((component) => {
              const requirementId = component.chartKey ?? component.id;
              const dataset = chartDataByRequirementId[requirementId];
              const isLoading = loadingRequirementIds[requirementId] === true;
              const modelId = inferSemanticModelIdFromBindingOrModelRefs(
                schemaForModelLookup,
                component.semanticBinding
              );
              const semanticModel = modelId ? semanticModelsById?.get(modelId) : undefined;

              return (
                <div
                  key={component.id}
                  className={cn(
                    'min-h-0 min-w-0',
                    fillsHeight && (singleComponent ? 'h-full' : 'min-h-0')
                  )}
                >
                  <PresentationAnalyticsComponentTile
                    component={component}
                    requirementId={requirementId}
                    dataset={dataset}
                    isLoading={isLoading}
                    lang={lang}
                    fallbackLang={fallbackLang}
                    dashboardId={deck.deck.id}
                    dashboardDataSourceUrl={slide.dataSourceUrl}
                    dashboardTitle={deckTitle}
                    dashboardSubtitle={deckSubtitle}
                    contextQuery={contextQuery}
                    cardRoundnessPx={cardRoundness}
                    fillHeight={fillsHeight}
                    defaultCalendar={defaultCalendar}
                    semanticModel={semanticModel}
                    onRefresh={(options) =>
                      refreshRequirement(
                        {
                          requirementId,
                          tileId: component.id,
                          chartKey: component.chartKey,
                          dataSourceUrl: component.dataSourceUrl,
                        },
                        options
                      )
                    }
                    refreshNonce={refreshNonceByRequirementId[requirementId] ?? 0}
                  />
                </div>
              );
            })}
          </GridBuilder>
        </div>
      ) : null}

    </SlideShell>
  );
}

