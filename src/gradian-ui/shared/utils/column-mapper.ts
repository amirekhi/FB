import { normalizePaginationMeta } from '@/gradian-ui/shared/utils/pagination-utils';

export type DotPath = string;

export interface ColumnMapConfig {
  item?: {
    id?: DotPath;
    label?: DotPath; // will map into item.title if title is missing
    title?: DotPath; // explicit title mapping
    name?: DotPath; // explicit name mapping
    subtitle?: DotPath;
    icon?: DotPath;
    color?: DotPath;
    avatar?: DotPath;
    status?: DotPath;
    rating?: DotPath;
    code?: DotPath;
    /** Hierarchical parent id (kept so relation-backed pickers can build a tree). */
    parent?: DotPath;
  };
  request?: {
    page?: string;
    limit?: string;
    search?: string;
    includeIds?: string;
    excludeIds?: string;
  };
  response?: {
    data?: DotPath; // location of items array within payload
    meta?: {
      page?: DotPath;
      limit?: DotPath;
      totalItems?: DotPath;
      hasMore?: DotPath;
      next?: DotPath;
      previous?: DotPath;
    };
  };
}

/** Dot-path for grouped `/api/all-relations` payloads (`{ data: [{ schema, data: [...] }] }`). */
export const ALL_RELATIONS_GROUPED_DATA_PATH = 'data' as const;

export function resolveRelationsResponseDataPath(targetSchema?: string | null): string {
  return targetSchema === 'lookups' ? 'data' : ALL_RELATIONS_GROUPED_DATA_PATH;
}

export function buildDefaultAllRelationsColumnMap(
  targetSchema?: string | null,
  item?: ColumnMapConfig['item'],
): ColumnMapConfig {
  return {
    response: { data: resolveRelationsResponseDataPath(targetSchema) },
    item: item ?? { id: 'id', label: 'label', icon: 'icon', color: 'color' },
  };
}

const isObject = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export const getByPath = (obj: any, path?: string): any => {
  if (!obj || !path) return undefined;
  // SECURITY: Use safe path access from security utility to prevent prototype pollution
  const { safeGetByPath } = require('@/gradian-ui/shared/utils/security-utils');
  return safeGetByPath(obj, path);
};

export const setIfMissing = (target: Record<string, any>, key: string, value: any) => {
  if (value === undefined || value === null) return;
  if (target[key] === undefined) {
    target[key] = value;
  }
};

function isGroupedRelationBucket(row: unknown): row is { data: unknown[]; schema?: string } {
  return (
    !!row &&
    typeof row === 'object' &&
    !Array.isArray(row) &&
    Array.isArray((row as { data?: unknown }).data) &&
    typeof (row as { schema?: unknown }).schema === 'string'
  );
}

/** Flatten `/api/all-relations` grouped buckets and dedupe entities by `id`. */
export function flattenGroupedRelationItems(groups: unknown[]): any[] {
  if (!Array.isArray(groups) || groups.length === 0) return [];

  let items: unknown[];
  if (groups.length === 1 && isGroupedRelationBucket(groups[0])) {
    items = groups[0].data;
  } else if (groups.every(isGroupedRelationBucket)) {
    items = groups.flatMap((bucket) => bucket.data);
  } else {
    return groups as any[];
  }

  const seen = new Set<string>();
  const result: any[] = [];
  for (const item of items) {
    const id = String((item as Record<string, unknown>)?.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(item);
  }
  return result;
}

export const applyItemFieldMapping = (item: any, config?: ColumnMapConfig['item']): any => {
  if (!config) return item;
  const mapped: any = { ...item };
  const id = getByPath(item, config.id);
  setIfMissing(mapped, 'id', id !== undefined ? String(id) : id);

  const title = getByPath(item, config.title);
  const label = getByPath(item, config.label);
  const name = getByPath(item, config.name);
  // Prefer explicit title, then label, then name
  setIfMissing(mapped, 'title', title ?? label ?? name);
  setIfMissing(mapped, 'name', name ?? label ?? title);

  setIfMissing(mapped, 'subtitle', getByPath(item, config.subtitle));
  setIfMissing(mapped, 'icon', getByPath(item, config.icon));
  setIfMissing(mapped, 'color', getByPath(item, config.color));
  setIfMissing(mapped, 'avatar', getByPath(item, config.avatar));
  setIfMissing(mapped, 'status', getByPath(item, config.status));
  setIfMissing(mapped, 'rating', getByPath(item, config.rating));
  setIfMissing(mapped, 'code', getByPath(item, config.code));
  setIfMissing(mapped, 'parent', getByPath(item, config.parent));
  return mapped;
};

export const extractItemsFromPayload = (payload: any, config?: ColumnMapConfig): any[] => {
  if (Array.isArray(payload)) {
    return config?.item ? payload.map((it) => applyItemFieldMapping(it, config.item)) : payload;
  }
  const dataPath = config?.response?.data;
  const groupedRoots = Array.isArray(payload?.data) ? payload.data : null;

  // Multi-bucket all-relations: merge every group (legacy `data.0.data` only read the first).
  if (
    groupedRoots &&
    groupedRoots.length > 0 &&
    isGroupedRelationBucket(groupedRoots[0]) &&
    (dataPath === ALL_RELATIONS_GROUPED_DATA_PATH ||
      dataPath === 'data.0.data' ||
      !dataPath)
  ) {
    const arr = flattenGroupedRelationItems(groupedRoots);
    if (!config?.item) return arr;
    return arr.map((it) => applyItemFieldMapping(it, config.item));
  }

  const raw = dataPath ? getByPath(payload, dataPath) : payload?.data;
  let arr = Array.isArray(raw) ? raw : [];
  if (arr.length > 0 && isGroupedRelationBucket(arr[0])) {
    arr = flattenGroupedRelationItems(arr);
  }
  if (!config?.item) return arr;
  return arr.map((it) => applyItemFieldMapping(it, config.item));
};

export interface MappedMeta {
  page?: number;
  limit?: number;
  totalItems?: number;
  hasMore?: boolean;
  next?: string | number | null;
  previous?: string | number | null;
}

export const extractMetaFromPayload = (payload: any, config?: ColumnMapConfig, defaults?: Partial<MappedMeta>): MappedMeta => {
  const metaMap = config?.response?.meta;
  const baseMeta: any = {};
  const read = (key: keyof NonNullable<typeof metaMap>) => getByPath(payload, metaMap?.[key]);
  const coerceNum = (v: any): number | undefined => (v === undefined || v === null || v === '' ? undefined : Number(v));
  const coerceBool = (v: any): boolean | undefined => (typeof v === 'boolean' ? v : v === undefined ? undefined : Boolean(v));

  baseMeta.page = coerceNum(read('page'));
  baseMeta.limit = coerceNum(read('limit'));
  baseMeta.totalItems = coerceNum(read('totalItems'));
  baseMeta.hasMore = coerceBool(read('hasMore'));
  baseMeta.next = read('next') ?? null;
  baseMeta.previous = read('previous') ?? null;

  // Fall back to common top-level meta shape if mapping doesn't provide values
  const fallbackMeta = isObject(payload?.meta) ? payload.meta : undefined;
  baseMeta.page ??= coerceNum(fallbackMeta?.page);
  baseMeta.limit ??= coerceNum(fallbackMeta?.limit);
  baseMeta.totalItems ??= coerceNum(fallbackMeta?.totalItems ?? fallbackMeta?.total);
  baseMeta.hasMore ??= typeof fallbackMeta?.hasMore === 'boolean' ? fallbackMeta.hasMore : undefined;

  const mapped: MappedMeta = {
    page: baseMeta.page ?? defaults?.page,
    limit: baseMeta.limit ?? defaults?.limit,
    totalItems: baseMeta.totalItems ?? defaults?.totalItems,
    hasMore: baseMeta.hasMore ?? defaults?.hasMore,
    next: baseMeta.next ?? (defaults?.next ?? null),
    previous: baseMeta.previous ?? (defaults?.previous ?? null),
  };

  const normalized = normalizePaginationMeta(mapped);
  if (normalized) {
    return {
      ...mapped,
      page: normalized.page,
      limit: normalized.limit,
      totalItems: normalized.totalItems,
      hasMore: normalized.hasMore,
    };
  }

  return mapped;
};

export const mapRequestParams = (params: Record<string, string>, config?: ColumnMapConfig): URLSearchParams => {
  const searchParams = new URLSearchParams();
  if (!config?.request) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).length > 0) {
        searchParams.set(k, String(v));
      }
    });
    return searchParams;
  }
  const { request } = config;
  const mapKey = (key: string) => {
    switch (key) {
      case 'page':
        return request.page || 'page';
      case 'limit':
        return request.limit || 'limit';
      case 'search':
        return request.search || 'search';
      case 'includeIds':
        return request.includeIds || 'includeIds';
      case 'excludeIds':
        return request.excludeIds || 'excludeIds';
      default:
        return key;
    }
  };
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).length > 0) {
      searchParams.set(mapKey(k), String(v));
    }
  });
  return searchParams;
};


