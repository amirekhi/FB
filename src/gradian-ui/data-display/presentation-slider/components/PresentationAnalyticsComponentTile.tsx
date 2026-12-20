'use client';

import React from 'react';
import type {
  DashboardComponentConfig,
  DashboardDateCalendarType,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  getLocalized,
  resolveDashboardEffectiveDataSourceUrl,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import type { SemanticDataModel } from '@/gradian-ui/analytics/semantic-model/types/semantic-data-model';
import { ChartWrapper, InsightTile } from '@/gradian-ui/data-display/dashboard-tiles';

export function PresentationAnalyticsComponentTile({
  component,
  requirementId,
  dataset,
  isLoading,
  lang,
  fallbackLang,
  dashboardId,
  dashboardTitle,
  dashboardSubtitle,
  dashboardDataSourceUrl,
  contextQuery,
  cardRoundnessPx,
  fillHeight,
  defaultCalendar,
  semanticModel,
  onRefresh,
  refreshNonce,
}: {
  component: DashboardComponentConfig;
  requirementId: string;
  dataset?: unknown;
  isLoading?: boolean;
  lang: string;
  fallbackLang: string;
  dashboardId: string;
  dashboardTitle: string;
  dashboardSubtitle?: string;
  dashboardDataSourceUrl: string;
  contextQuery?: Record<string, unknown> | null;
  cardRoundnessPx?: number;
  fillHeight?: boolean;
  defaultCalendar?: DashboardDateCalendarType;
  semanticModel?: SemanticDataModel;
  onRefresh?: (options?: { optimisticClear?: boolean }) => void;
  refreshNonce?: number;
}) {
  const title = getLocalized(component.label, lang, fallbackLang);
  const description = component.description
    ? getLocalized(component.description, lang, fallbackLang)
    : undefined;
  const aiPreloadDataSourceUrl = resolveDashboardEffectiveDataSourceUrl(
    component,
    dashboardDataSourceUrl
  );

  if (component.componentType === 'insight') {
    return (
      <InsightTile
        component={component}
        title={title}
        description={description}
        lang={lang}
        fallbackLang={fallbackLang}
        dataset={dataset}
        isLoading={isLoading}
        variant="presentation"
        dashboardId={dashboardId}
        dashboardTitle={dashboardTitle}
        dashboardSubtitle={dashboardSubtitle}
        dashboardDataSourceUrl={dashboardDataSourceUrl}
        aiPreloadDataSourceUrl={aiPreloadDataSourceUrl}
        cardRoundnessPx={cardRoundnessPx}
        fillHeight={fillHeight}
        onRefresh={onRefresh}
      />
    );
  }

  return (
    <ChartWrapper
      component={component}
      requirementId={requirementId}
      dataset={dataset}
      isLoading={isLoading}
      lang={lang}
      fallbackLang={fallbackLang}
      dashboardId={dashboardId}
      dashboardDataSourceUrl={dashboardDataSourceUrl}
      aiPreloadDataSourceUrl={aiPreloadDataSourceUrl}
      dashboardTitle={dashboardTitle}
      dashboardSubtitle={dashboardSubtitle}
      contextQuery={contextQuery}
      cardRoundnessPx={cardRoundnessPx}
      fillHeight={fillHeight}
      defaultCalendar={defaultCalendar}
      semanticModel={semanticModel}
      onRefresh={onRefresh}
      refreshNonce={refreshNonce}
    />
  );
}
