'use client';

import { useEffect, useRef } from 'react';
import { REALTIME_DEFAULT_CATEGORY } from '@/gradian-ui/shared/configs/websocket-config';
import { subscribeRealtimeEvent } from '@/gradian-ui/websocket-management/realtime-subscription-manager';
import { DEFAULT_REALTIME_CHART_EVENT } from '@/gradian-ui/websocket-management/types';
import type { ChartRealtimeEvent } from '@/gradian-ui/websocket-management/types';

const LIST_CHART_KEYS = new Set(['entityList', 'list', 'entities', 'records']);

function eventTargetsEntityList(event: ChartRealtimeEvent, schemaId: string): boolean {
  const keys = (event.chartKeys ?? []).map((k) => String(k).trim());
  if (keys.some((k) => LIST_CHART_KEYS.has(k) || k === schemaId || k.endsWith('List'))) {
    return true;
  }
  const datasets = event.chartDatasets ?? {};
  return datasets.entityList != null || datasets.entities != null || datasets.records != null;
}

/** Refetch schema list when a matching realtime chart-update arrives on `/ws/dashboards/{schemaId}`. */
export function useEntityListRealtime(options: {
  schemaId?: string;
  enabled?: boolean;
  onRefresh: () => void | Promise<void>;
}): void {
  const { schemaId, enabled = false, onRefresh } = options;
  const onRefreshRef = useRef(onRefresh);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled || !schemaId?.trim()) return;

    const route = { category: REALTIME_DEFAULT_CATEGORY, instanceId: schemaId.trim() };
    const unsubscribe = subscribeRealtimeEvent(route, DEFAULT_REALTIME_CHART_EVENT, (event) => {
      if (!eventTargetsEntityList(event, schemaId.trim())) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        void onRefreshRef.current();
      }, 350);
    });

    return () => {
      unsubscribe();
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [enabled, schemaId]);
}
