/**
 * Slice a dashboard analytics payload by `chartKey`.
 *
 * Observability BFFs (postgres-health, redis-health, …) already return the keyed
 * slice when the request used `?chartKey=`. Re-extracting by chartKey on that
 * KPI object (`{ value, previousValue }`) used to yield `{ data: [] }` — empty
 * AI custom-output / tile refresh even when the widget had data.
 *
 * Slices may include inline mapping (`map` or `columnMapping`) alongside `data`
 * / KPI scalars; chart tiles merge that over schema `columnMapping` at render.
 */

const EMPTY_SERIES = { data: [] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readOwn(record: Record<string, unknown>, key: string): unknown {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return undefined;
  return record[key];
}

/**
 * True when `payload` is already a chart/KPI slice (not a unified multi-key map).
 */
export function looksLikeAlreadySlicedChartDataset(payload: unknown): boolean {
  if (payload == null) return false;
  if (typeof payload !== 'object') return true;
  if (Array.isArray(payload)) return true;
  const rec = payload as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(rec, 'value')) return true;
  if (Array.isArray(rec.data) || Array.isArray(rec.rows)) return true;
  return false;
}

function sliceFromRecord(record: Record<string, unknown>, chartKey: string): unknown | undefined {
  if (!Object.prototype.hasOwnProperty.call(record, chartKey)) return undefined;
  const keyed = record[chartKey];
  return keyed == null ? EMPTY_SERIES : keyed;
}

/**
 * Extract one tile dataset from a unified payload, an API `{ data }` envelope,
 * or an already-sliced BFF response.
 */
export function extractDatasetFromUnifiedPayload<T>(payload: unknown, chartKey?: string): T {
  if (!chartKey?.trim()) {
    return payload as T;
  }
  const k = chartKey.trim();

  if (isPlainObject(payload)) {
    const direct = sliceFromRecord(payload, k);
    if (direct !== undefined) return direct as T;

    const nested = readOwn(payload, 'data');
    if (isPlainObject(nested)) {
      const fromNested = sliceFromRecord(nested, k);
      if (fromNested !== undefined) return fromNested as T;
    }

    if (looksLikeAlreadySlicedChartDataset(payload)) {
      return payload as T;
    }

    return EMPTY_SERIES as T;
  }

  if (looksLikeAlreadySlicedChartDataset(payload)) {
    return payload as T;
  }

  return EMPTY_SERIES as T;
}
