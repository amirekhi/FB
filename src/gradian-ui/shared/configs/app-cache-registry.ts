export type AppCacheObjectType = 'schema' | 'api';

/**
 * Single source of truth for client IndexedDB / data-row cache policy.
 * Route TTLs live in `cache-config.ts` (`CACHE_CONFIG_BASE`); `routeCacheKeys` + `indexedDbKey` patch those entries at build time.
 */
export interface AppCacheObjectEntry {
  objectType: AppCacheObjectType;
  objectName: string;
  cacheSchema: boolean;
  cacheData: boolean;
  cacheDataInstance: boolean;
  /**
   * Keys in the base route map in `cache-config.ts` that receive `indexedDbKey` from this row (see `applyRegistryIndexedDbKeys`).
   */
  routeCacheKeys?: readonly string[];
  /**
   * ApiClient / TTL IndexedDB key (`getIndexedDbCacheStrategy`, `getIndexedDbTtlMsByKey`).
   * Omit for hook-only `enc:data:<objectName>` rows (e.g. logical-operators).
   */
  indexedDbKey?: string;
  /**
   * When set, `shouldCacheDataSchema` also returns true for ids starting with this prefix (scoped row keys).
   */
  dataRowCacheIdPrefix?: string;
}

export const APP_CACHE_OBJECTS: readonly AppCacheObjectEntry[] = [
  {
    objectType: 'schema',
    objectName: 'logical-operators',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
  },
  {
    objectType: 'schema',
    objectName: 'aggregation-types',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
  },
  {
    objectType: 'schema',
    objectName: 'system-features',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
  },
  {
    objectType: 'schema',
    objectName: 'tenants',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
    /** Global list GET `/api/data/tenants` (tenant picker / bootstrap). */
    routeCacheKeys: ['data/tenants'],
    indexedDbKey: 'tenants',
  },
  {
    objectType: 'schema',
    objectName: 'companies',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
    /** Global list GET `/api/data/companies` (demo: no tenant / `CompanySelector` caller) — see `cache-strategies.ts`. */
    routeCacheKeys: ['data/companies', 'companies'],
    indexedDbKey: 'companies',
    /** Tenant-scoped rows use `companies:tenant:<id>` (see `buildCompaniesDataSchemaCacheId`). */
    dataRowCacheIdPrefix: 'companies:',
  },
  {
    objectType: 'schema',
    objectName: 'menu-items',
    cacheSchema: false,
    // Redis-only on happy path (BFF catalog_menu); no IndexedDB preRequest.
    cacheData: false,
    cacheDataInstance: false,
    routeCacheKeys: ['data/menu-items'],
  },
  {
    objectType: 'api',
    objectName: 'schemas',
    cacheSchema: true,
    // Redis-only on happy path (BFF catalog_schema*); IndexedDB is read-only failover
    // (no write on API success — see client-schema-cache.ts). Do not set indexedDbKey.
    cacheData: false,
    cacheDataInstance: false,
    routeCacheKeys: ['schemas', 'schemas/:id'],
  },
  {
    objectType: 'api',
    objectName: 'schemas-summary',
    cacheSchema: true,
    // Redis-only on happy path; encrypted IndexedDB is failover-only (see schemas-summary-cache.ts).
    cacheData: false,
    cacheDataInstance: false,
    routeCacheKeys: ['schemas-summary'],
  },
  {
    objectType: 'api',
    objectName: 'application-config',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
    routeCacheKeys: ['data/application-config/application-config'],
    indexedDbKey: 'application-config',
  },
  {
    objectType: 'api',
    objectName: 'organization-rag',
    cacheSchema: false,
    cacheData: true,
    cacheDataInstance: false,
    routeCacheKeys: ['organization-rag'],
    indexedDbKey: 'organization-rag',
  },
  {
    objectType: 'api',
    objectName: 'ai-agents-summary',
    cacheSchema: false,
    // Redis-only: full unfiltered summary; never IndexedDB (ACL is per user / view-as).
    cacheData: false,
    cacheDataInstance: false,
    routeCacheKeys: ['ai-agents-summary'],
  },
  {
    objectType: 'api',
    objectName: 'dashboards',
    cacheSchema: false,
    // Redis-only on happy path (BFF catalog_dashboards); no IndexedDB preRequest/write.
    cacheData: false,
    cacheDataInstance: false,
    routeCacheKeys: ['dashboards', 'dashboards-summary'],
  },
];

/** Schema ids that use `enc:data:<id>` row cache (derived from {@link APP_CACHE_OBJECTS}). */
export const INDEXED_DB_DATA_SCHEMA_CACHE: readonly string[] = APP_CACHE_OBJECTS.filter(
  (e) => e.objectType === 'schema' && e.cacheData
).map((e) => e.objectName);

export function shouldCacheDataSchema(schemaId: string): boolean {
  const id = String(schemaId || '').trim();
  if (!id) return false;
  for (const entry of APP_CACHE_OBJECTS) {
    if (entry.objectType !== 'schema' || !entry.cacheData) continue;
    if (id === entry.objectName) return true;
    if (entry.dataRowCacheIdPrefix && id.startsWith(entry.dataRowCacheIdPrefix)) {
      return true;
    }
  }
  return false;
}

/** Merges `indexedDbKey` from {@link APP_CACHE_OBJECTS} into route cache config. */
export function applyRegistryIndexedDbKeys<C extends { indexedDbKey?: string }>(
  config: Record<string, C>
): Record<string, C> {
  const out: Record<string, C> = {};
  for (const [k, v] of Object.entries(config)) {
    out[k] = { ...v };
  }
  for (const entry of APP_CACHE_OBJECTS) {
    const idbKey = entry.indexedDbKey;
    const routes = entry.routeCacheKeys;
    if (!idbKey || !routes?.length) continue;
    for (const rk of routes) {
      if (out[rk]) {
        out[rk] = { ...out[rk], indexedDbKey: idbKey };
      }
    }
  }
  return out;
}
