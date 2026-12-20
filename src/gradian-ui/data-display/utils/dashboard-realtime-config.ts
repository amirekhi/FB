import { DEFAULT_REALTIME_CHART_EVENT } from '@/gradian-ui/websocket-management/types';

/** Optional dedicated HTTP route for realtime refresh payloads (per schema `config.realtimeDataSourceUrl`). */
export function resolveRealtimeDataSourceUrl(config?: Record<string, unknown>): string | undefined {
  const u = config?.realtimeDataSourceUrl;
  return typeof u === 'string' && u.trim() ? u.trim() : undefined;
}

/** True when the tile opts into `/ws/{category}/{instanceId}` realtime (both keys set in schema `config`). */
export function isDashboardRealtimeTileConfig(config?: Record<string, unknown>): boolean {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return false;
  const cat = typeof config.realtimeCategory === 'string' ? config.realtimeCategory.trim() : '';
  const id = typeof config.realtimeInstanceId === 'string' ? config.realtimeInstanceId.trim() : '';
  return cat.length > 0 && id.length > 0;
}

export type RealtimeMergeStrategy = 'append' | 'replace';

export type DashboardRealtimeBlock = {
  mergeStrategy?: RealtimeMergeStrategy;
  maxPoints?: number;
  /** When true, control/distribution charts skip heavy entrance animations (see chart builders). */
  streamDemo?: boolean;
};

const DEFAULT_APPEND_MAX = 100;

export function parseDashboardRealtimeBlock(config?: Record<string, unknown>): DashboardRealtimeBlock {
  const raw = config?.realtime;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const o = raw as Record<string, unknown>;
  const mergeRaw = o.mergeStrategy;
  const mergeStrategy: RealtimeMergeStrategy | undefined =
    mergeRaw === 'append' || mergeRaw === 'replace' ? mergeRaw : undefined;
  const maxN = Number(o.maxPoints);
  let maxPoints: number | undefined;
  if (Number.isFinite(maxN) && maxN === 0) {
    maxPoints = 0;
  } else if (Number.isFinite(maxN) && maxN > 0) {
    maxPoints = Math.min(2000, Math.floor(maxN));
  }
  const streamDemo = o.streamDemo === true;
  return { mergeStrategy, maxPoints, streamDemo };
}

export function resolveRealtimeMergeStrategy(config?: Record<string, unknown>): RealtimeMergeStrategy {
  const m = parseDashboardRealtimeBlock(config).mergeStrategy;
  return m ?? 'replace';
}

export function resolveRealtimeMaxPoints(config?: Record<string, unknown>): number {
  const n = parseDashboardRealtimeBlock(config).maxPoints;
  if (n === 0) return 0;
  if (typeof n === 'number' && n > 0) return n;
  return DEFAULT_APPEND_MAX;
}

export function resolveRealtimeStreamDemo(config?: Record<string, unknown>): boolean {
  const nested = parseDashboardRealtimeBlock(config).streamDemo;
  if (nested) return true;
  return (config as { realtimeStreamDemo?: unknown } | undefined)?.realtimeStreamDemo === true;
}

/** Socket.IO event name; default `dashboard:chart:update`. */
export function resolveRealtimeEventName(config?: Record<string, unknown>): string {
  const custom = typeof config?.realtimeEventName === 'string' ? config.realtimeEventName.trim() : '';
  return custom.length > 0 ? custom : DEFAULT_REALTIME_CHART_EVENT;
}
