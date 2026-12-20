'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { replaceDynamicContext, replaceDynamicContextInObject } from '../../utils/dynamic-context-replacer';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { renderDashboardChart } from '@/gradian-ui/analytics/charts/shared/dashboard-charts/render-dashboard-chart';
import {
  isDashboardChartComponentType,
  type DashboardChartComponentType,
  type DashboardComponentConfig,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import { toDashboardChartRows } from '@/gradian-ui/analytics/charts/shared/utils/dashboard-chart-rows';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { collectKeyValueSubFieldValues } from '../utils/key-value-aggregation.utils';

export interface InlineChartFieldProps {
  config?: Record<string, unknown>;
  formData?: Record<string, unknown>;
  label?: string;
  className?: string;
}

function mapKvToChartRows(
  raw: unknown,
  columnMapping: Record<string, string> | undefined,
): Record<string, unknown>[] {
  if (!raw) return [];
  if (Array.isArray(raw) && raw.length > 0 && typeof raw[0] === 'object') {
    const rows = raw as Record<string, unknown>[];
    if (!columnMapping) return rows;
    return rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const [chartCol, srcCol] of Object.entries(columnMapping)) {
        out[chartCol] = row[srcCol];
      }
      return out;
    });
  }
  return toDashboardChartRows(raw);
}

/**
 * Universal inline chart — any chart-registry type, inline field or remote URL with {{formData.*}}.
 */
export function InlineChartField({ config = {}, formData: formDataProp, label, className }: InlineChartFieldProps) {
  const storeFormData = useDynamicFormContextStore((s) => s.formData);
  const userData = useDynamicFormContextStore((s) => s.userData);
  const formData = formDataProp ?? storeFormData ?? {};

  const metadata = (config.metadata ?? config) as Record<string, unknown>;
  const dynamicContext = useMemo(() => ({ formData, userData }), [formData, userData]);

  const componentTypeRaw = String(metadata.componentType ?? metadata.chartType ?? 'line');
  const componentType: DashboardChartComponentType = isDashboardChartComponentType(componentTypeRaw)
    ? componentTypeRaw
    : 'line';
  const dataSourceField = String(metadata.dataSourceField ?? '');
  const dataSourceUrl = metadata.dataSourceUrl
    ? replaceDynamicContext(String(metadata.dataSourceUrl), dynamicContext)
    : '';
  const chartKey = metadata.chartKey ? replaceDynamicContext(String(metadata.chartKey), dynamicContext) : undefined;
  const title = metadata.title
    ? replaceDynamicContext(String(metadata.title), dynamicContext)
    : label;
  const height = Number(metadata.height ?? 280);
  const columnMapping = (metadata.columnMapping ?? config.columnMapping) as Record<string, string> | undefined;
  const componentConfig = (metadata.config ?? config.config ?? {}) as Record<string, unknown>;
  const fallbackField = String(metadata.fallbackDataSourceField ?? '');
  const refreshOnChange = metadata.refreshOnFormDataChange !== false;

  const [remoteData, setRemoteData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const inlineRaw = dataSourceField ? formData[dataSourceField] : undefined;

  useEffect(() => {
    if (!dataSourceUrl) {
      setRemoteData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFetchError(null);
    fetch(dataSourceUrl, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const payload = json?.data ?? json;
        if (chartKey && payload && typeof payload === 'object' && chartKey in (payload as object)) {
          return (payload as Record<string, unknown>)[chartKey];
        }
        return payload;
      })
      .then((data) => {
        if (!cancelled) setRemoteData(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setFetchError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dataSourceUrl, chartKey, refreshOnChange ? JSON.stringify(formData) : '']);

  let dataset: unknown = null;
  if (remoteData != null) {
    dataset = remoteData;
  } else if (inlineRaw != null) {
    dataset = mapKvToChartRows(inlineRaw, columnMapping);
  } else if (metadata.staticData) {
    dataset = replaceDynamicContextInObject(metadata.staticData, dynamicContext);
  } else if (fallbackField && formData[fallbackField] != null) {
    dataset = mapKvToChartRows(formData[fallbackField], columnMapping);
  }

  if (loading) {
    return (
      <div className={className} style={{ minHeight: height }}>
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading chart…</div>
      </div>
    );
  }

  if (fetchError && !dataset) {
    return (
      <div className={className} style={{ minHeight: height }}>
        <div className="flex h-full items-center justify-center text-sm text-destructive">
          Chart error: {fetchError}
        </div>
      </div>
    );
  }

  return (
    <div className={className} style={{ minHeight: height }}>
      {title ? <div className="mb-2 text-sm font-medium">{title}</div> : null}
      <div style={{ height }} className="min-h-[200px] w-full">
        {renderDashboardChart({
          componentType,
          title: title ?? 'Chart',
          chartKey: chartKey ?? 'inline',
          componentConfig: {
            id: 'inline-chart-field',
            label: [{ en: title ?? 'Chart' }],
            componentType,
            columnMapping: columnMapping ?? {},
            config: componentConfig,
          } as DashboardComponentConfig,
          dataset,
          language: getDefaultLanguage(),
        })}
      </div>
    </div>
  );
}

export { collectKeyValueSubFieldValues };
