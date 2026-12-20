/**
 * Cache Configuration
 * Defines cache settings (TTL) for different routes and data types
 * Used by both server-side loaders and client-side React Query hooks
 */

import { APP_CACHE_OBJECTS, applyRegistryIndexedDbKeys } from './app-cache-registry';

export const THIRTY_MINUTES_MS = 30 * 60 * 1000;
export const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
export const FIVE_MINUTES_MS = 5 * 60 * 1000;
export const THIRTY_MINUTES_SECONDS = 30 * 60;
export const FIFTEEN_MINUTES_SECONDS = 15 * 60;
export const FIVE_MINUTES_SECONDS = 5 * 60;
export const ONE_HOUR_MS = 60 * 60 * 1000;
export const ONE_HOUR_SECONDS = 60 * 60;

export interface RouteCacheConfig {
  /** Time To Live in milliseconds - how long data is considered fresh (legacy server in-memory) */
  ttl: number;
  /** Server-side Redis TTL in seconds */
  redisTtlSeconds?: number;
  /** Redis namespace id from redis-keys.json */
  redisNamespace?: string;
  /** Client-side React Query staleTime in milliseconds */
  staleTime?: number;
  /** Client-side React Query gcTime (garbage collection time) in milliseconds */
  gcTime?: number;
  /** Client IndexedDB TTL — defaults to schema/data constants when indexedDbKey is set */
  indexedDbTtlMs?: number;
  /** React Query keys that should be invalidated when this route cache is cleared */
  reactQueryKeys?: string[];
  /** Optional IndexedDB cache key associated with this route */
  indexedDbKey?: string;
  /** Disable server-side in-memory cache for this route */
  disableServerCache?: boolean;
  /** Description for documentation */
  description?: string;
}

export const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
export const INDEXED_DB_SCHEMA_CACHE_TTL_MS = FOUR_HOURS_MS;
export const INDEXED_DB_DATA_CACHE_TTL_MS = FOUR_HOURS_MS;
export const GRAPH_INDEXED_DB_CACHE_TTL_MS = FOUR_HOURS_MS;
export const INDEXED_DB_EXPIRY_SWEEP_INTERVAL_MS = 15 * 60 * 1000;
export const GRAPH_INDEXED_DB_EXPIRY_SWEEP_INTERVAL_MS = 15 * 60 * 1000;
export const DATA_SCHEMA_CACHE_KEY_PREFIX = 'enc:data:';
export const SCHEMA_CACHE_KEY_PREFIX = 'enc:schemas:';

/** Route key and API path for the application-config singleton (IndexedDB: `application-config`). */
export const APPLICATION_CONFIG_ROUTE_KEY = 'data/application-config/application-config';
export const APPLICATION_CONFIG_API_PATH = '/api/data/application-config/application-config';

/**
 * Route TTL / React Query settings. IndexedDB keys for registry-backed routes are merged via
 * {@link applyRegistryIndexedDbKeys} (see `APP_CACHE_OBJECTS`).
 */
const CACHE_CONFIG_BASE: Record<string, RouteCacheConfig> = {
  // Schema routes
  schemas: {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_schema_summary',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: THIRTY_MINUTES_MS,
    reactQueryKeys: ['schemas'],
    description: 'All schemas list',
  },
  'schemas-summary': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_schema_summary',
    // Client retention shorter than Redis — catalog is large; refresh more often in memory.
    staleTime: FIVE_MINUTES_MS,
    gcTime: FIVE_MINUTES_MS,
    reactQueryKeys: ['schemas-summary'],
    indexedDbTtlMs: INDEXED_DB_SCHEMA_CACHE_TTL_MS,
    description: 'Schema summaries list (sidebar/navigation)',
  },
  'schemas/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_schema',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: THIRTY_MINUTES_MS,
    reactQueryKeys: ['schemas'],
    indexedDbTtlMs: INDEXED_DB_SCHEMA_CACHE_TTL_MS,
    // Redis is the shared by-id catalog; process memory can re-poison Redis after clear.
    disableServerCache: true,
    description: 'Single schema by ID',
  },
  /** GET /api/schemas/tenants — tenants schema definition (rarely changes) */
  'schemas/tenants': {
    ttl: ONE_HOUR_MS,
    redisTtlSeconds: ONE_HOUR_SECONDS,
    redisNamespace: 'catalog_schema',
    staleTime: ONE_HOUR_MS,
    gcTime: 2 * ONE_HOUR_MS,
    reactQueryKeys: ['schemas'],
    indexedDbTtlMs: INDEXED_DB_SCHEMA_CACHE_TTL_MS,
    disableServerCache: true,
    description: 'Tenants schema definition',
  },
  
  // Company routes
  companies: {
    ttl: FIFTEEN_MINUTES_MS,
    redisTtlSeconds: FIFTEEN_MINUTES_SECONDS,
    redisNamespace: 'catalog_companies',
    staleTime: FIFTEEN_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['companies'],
    indexedDbTtlMs: INDEXED_DB_DATA_CACHE_TTL_MS,
    description: 'Companies list',
  },
  'companies/:id': {
    ttl: FIFTEEN_MINUTES_MS,
    staleTime: FIFTEEN_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['companies'],
    description: 'Single company by ID',
  },
  'data/companies': {
    ttl: FIFTEEN_MINUTES_MS,
    redisTtlSeconds: FIFTEEN_MINUTES_SECONDS,
    redisNamespace: 'catalog_companies',
    staleTime: FIFTEEN_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['companies'],
    indexedDbTtlMs: INDEXED_DB_DATA_CACHE_TTL_MS,
    description: 'Companies list via data API',
  },
  'data/companies/:id': {
    ttl: 15 * 60 * 1000,
    staleTime: 15 * 60 * 1000,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['companies'],
    description: 'Single company via data API',
  },
  'data/menu-items': {
    ttl: FIVE_MINUTES_MS,
    redisTtlSeconds: FIVE_MINUTES_SECONDS,
    redisNamespace: 'catalog_menu',
    staleTime: FIVE_MINUTES_MS,
    gcTime: 10 * 60 * 1000,
    reactQueryKeys: ['entities'],
    indexedDbTtlMs: INDEXED_DB_DATA_CACHE_TTL_MS,
    description: 'Sidebar menu items (IndexedDB; key varies by tenant/company query)',
  },

  // Data routes (dynamic entity routes)
  'data/:schemaId': {
    ttl: 5 * 60 * 1000, // 5 minutes - server-side cache
    staleTime: 2 * 60 * 1000, // 2 minutes - React Query stale time (shorter for data)
    gcTime: 5 * 60 * 1000, // 5 minutes - React Query garbage collection
    reactQueryKeys: ['entities'],
    description: 'Entity list by schema ID',
  },
  'data/:schemaId/:id': {
    ttl: 0, // Always fetch fresh data on the server (except when explicitly overridden by path key)
    staleTime: 0, // Always treat client data as stale by default
    gcTime: 0, // Allow React Query to drop immediately by default
    reactQueryKeys: ['entities'],
    disableServerCache: true,
    description: 'Single entity by schema ID and entity ID (no caching by default)',
  },
  'data/application-config/application-config': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_app_config',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    indexedDbKey: 'application-config',
    indexedDbTtlMs: INDEXED_DB_DATA_CACHE_TTL_MS,
    description: 'Global application configuration singleton',
  },

  /** GET /api/ai/platform/organization-rag */
  'organization-rag': {
    ttl: 10 * 60 * 1000,
    redisTtlSeconds: 600,
    redisNamespace: 'catalog_org_rag',
    staleTime: 10 * 60 * 1000,
    gcTime: 6 * 60 * 60 * 1000,
    indexedDbTtlMs: INDEXED_DB_DATA_CACHE_TTL_MS,
    description: 'Organization RAG payload (Redis + client IndexedDB)',
  },

  /** GET /api/ai/agents?summary=true — full catalog in Redis; ACL filter applied after read. */
  'ai-agents-summary': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_ai_agents',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['ai-agents'],
    description:
      'AI agents summary (Redis: all agents + role ACL fields; filtered per user / view-as on response)',
  },

  /** GET /api/ai/agents/:id — full agent definition in Redis; ACL + prompt redact after read. */
  'ai-agents/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_ai_agent',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['ai-agents'],
    description:
      'AI agent detail by id (Redis: full definition including systemPrompt; redact/ACL on response)',
  },

  /** GET /api/data/ai-roles — platform catalog (encrypted Redis). */
  'data/ai-roles': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_ai_roles',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['entities', 'ai-roles'],
    description: 'AI roles catalog list (Redis encrypted; allTenants / unfiltered lists)',
  },

  /** GET /api/data/ai-roles/:id — single role for badges / picker display. */
  'data/ai-roles/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_ai_role',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['entities', 'ai-roles'],
    description: 'AI role detail by id (Redis encrypted)',
  },

  /** GET /api/data/action-types — risk/lookup catalog (encrypted Redis). */
  'data/action-types': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_action_types',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['entities', 'action-types'],
    description: 'Action types catalog list (Redis encrypted)',
  },

  /** GET /api/data/action-types/:id — single action type for pickers / display. */
  'data/action-types/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_action_type',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['entities', 'action-types'],
    description: 'Action type detail by id (Redis encrypted)',
  },

  /** GET /api/ai/harness/tools — shared across all users (static catalog from gradian-ai). */
  'ai-harness-tools': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_harness_tools',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    description:
      'Harness tools catalog list (default summary=true; Redis shared for all authenticated users)',
  },

  /** GET /api/ai/harness/tools/:id */
  'ai-harness-tools/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_harness_tool',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    description: 'Harness tool detail by id (Redis shared)',
  },

  /** GET /api/ai/harness/plugins — shared across all users. */
  'ai-harness-plugins': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_harness_plugins',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    description: 'Harness plugins catalog list (Redis shared for all authenticated users)',
  },

  /** GET /api/ai/harness/plugins/:id */
  'ai-harness-plugins/:id': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_harness_plugin',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    description: 'Harness plugin detail by id (Redis shared)',
  },

  /** GET /api/data/tenants */
  'data/tenants': {
    ttl: ONE_HOUR_MS,
    redisTtlSeconds: ONE_HOUR_SECONDS,
    redisNamespace: 'catalog_tenants',
    staleTime: ONE_HOUR_MS,
    gcTime: 2 * ONE_HOUR_MS,
    reactQueryKeys: ['entities'],
    indexedDbKey: 'tenants',
    indexedDbTtlMs: ONE_HOUR_MS,
    description: 'Tenants catalog list',
  },
  
  // Relation types
  'relation-types': {
    ttl: 15 * 60 * 1000, // 15 minutes - server-side cache
    staleTime: 15 * 60 * 1000, // 15 minutes - React Query stale time
    gcTime: FIFTEEN_MINUTES_MS, // 30 minutes - React Query garbage collection
    reactQueryKeys: ['relation-types'],
    description: 'Relation types list',
  },
  'relation-types/:id': {
    ttl: 15 * 60 * 1000, // 15 minutes - server-side cache
    staleTime: 15 * 60 * 1000, // 15 minutes - React Query stale time
    gcTime: FIFTEEN_MINUTES_MS, // 30 minutes - React Query garbage collection
    reactQueryKeys: ['relation-types'],
    description: 'Single relation type by ID',
  },
  
  // Relations
  'relations': {
    ttl: 2 * 60 * 1000, // 2 minutes - server-side cache (shorter for relations)
    staleTime: 1 * 60 * 1000, // 1 minute - React Query stale time
    gcTime: 5 * 60 * 1000, // 5 minutes - React Query garbage collection
    reactQueryKeys: ['relations'],
    description: 'Relations data',
  },

  // Dashboard catalog — Redis shared blob; ACL filtered after read (no client IndexedDB).
  dashboards: {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_dashboards',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['dashboards-list'],
    description: 'Dashboards list (Redis catalog; ACL after read)',
  },
  'dashboards-summary': {
    ttl: THIRTY_MINUTES_MS,
    redisTtlSeconds: THIRTY_MINUTES_SECONDS,
    redisNamespace: 'catalog_dashboards',
    staleTime: THIRTY_MINUTES_MS,
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: ['dashboards-summary'],
    description: 'Dashboard summaries list (Redis catalog; ACL after read)',
  },
};

export const CACHE_CONFIG: Record<string, RouteCacheConfig> =
  applyRegistryIndexedDbKeys(CACHE_CONFIG_BASE);

/**
 * Get cache configuration for a route
 * @param routeKey - Route key (e.g., 'schemas', 'companies', 'data/:schemaId')
 * @returns Cache configuration or default configuration
 */
export function getCacheConfig(routeKey: string): RouteCacheConfig {
  // Try exact match first
  if (CACHE_CONFIG[routeKey]) {
    return CACHE_CONFIG[routeKey];
  }
  
  // Try pattern matching for dynamic routes (e.g., 'data/inquiries' matches 'data/:schemaId')
  for (const [pattern, config] of Object.entries(CACHE_CONFIG)) {
    if (pattern.includes(':')) {
      // Convert pattern to regex (e.g., 'data/:schemaId' -> /^data\/[^/]+$/)
      const regexPattern = pattern.replace(/:[^/]+/g, '[^/]+').replace(/\//g, '\\/');
      const regex = new RegExp(`^${regexPattern}$`);
      if (regex.test(routeKey)) {
        return config;
      }
    }
  }
  
  // Default configuration
  return {
    ttl: 10 * 60 * 1000, // 10 minutes
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: FIFTEEN_MINUTES_MS,
    reactQueryKeys: [],
    description: 'Default cache configuration',
  };
}

/**
 * Get cache configuration for a route by API path
 * @param apiPath - API path (e.g., '/api/schemas', '/api/schemas/inquiries', '/api/data/companies')
 * @returns Cache configuration or default configuration
 */
export function resolveRouteKeyByPath(apiPath: string): string {
  const normalized = (() => {
    if (!apiPath) return '';
    let path = apiPath;
    if (path.startsWith('http://') || path.startsWith('https://')) {
      try {
        const url = new URL(path);
        path = url.pathname;
      } catch {
        // ignore
      }
    }
    const [clean] = path.split('?');
    return clean || '';
  })();

  const cleanPath = normalized.replace(/^\/api\//, '').replace(/\/$/, '');

  if (cleanPath === '') {
    return cleanPath;
  }

  if (cleanPath === APPLICATION_CONFIG_ROUTE_KEY) {
    return APPLICATION_CONFIG_ROUTE_KEY;
  }

  // Strip query from organization-rag so CACHE_CONFIG key is stable (variant is inside IndexedDB key)
  const orgRagPathOnly = cleanPath.split('?')[0];
  if (orgRagPathOnly === 'organization-rag') {
    return 'organization-rag';
  }

  if (cleanPath === 'data/companies') {
    return 'data/companies';
  }

  if (cleanPath === 'data/tenants') {
    return 'data/tenants';
  }

  if (cleanPath === 'data/ai-roles') {
    return 'data/ai-roles';
  }

  if (cleanPath.startsWith('data/ai-roles/')) {
    return 'data/ai-roles/:id';
  }

  if (cleanPath === 'data/action-types') {
    return 'data/action-types';
  }

  if (cleanPath.startsWith('data/action-types/')) {
    return 'data/action-types/:id';
  }

  if (cleanPath === 'schemas/tenants') {
    return 'schemas/tenants';
  }

  if (cleanPath.startsWith('data/companies/')) {
    return 'data/companies/:id';
  }

  if (cleanPath === 'data/menu-items') {
    return 'data/menu-items';
  }

  if (cleanPath.startsWith('data/')) {
    const parts = cleanPath.split('/');
    if (parts.length >= 2) {
      if (parts.length === 3) {
        return 'data/:schemaId/:id';
      }
      return 'data/:schemaId';
    }
  }

  if (cleanPath.startsWith('schemas/') && cleanPath.split('/').length === 2) {
    return 'schemas/:id';
  }

  if (cleanPath.startsWith('companies/') && cleanPath.split('/').length === 2) {
    return 'companies/:id';
  }

  if (cleanPath.startsWith('relation-types/') && cleanPath.split('/').length === 2) {
    return 'relation-types/:id';
  }

  if (cleanPath === 'ai-agents') {
    return 'ai-agents';
  }

  if (cleanPath.startsWith('ai-agents/') && cleanPath.split('/').length === 2) {
    return 'ai-agents/:id';
  }

  if (cleanPath === 'ai/harness/tools') {
    return 'ai-harness-tools';
  }

  if (cleanPath.startsWith('ai/harness/tools/') && cleanPath.split('/').length === 4) {
    return 'ai-harness-tools/:id';
  }

  if (cleanPath === 'ai/harness/plugins') {
    return 'ai-harness-plugins';
  }

  if (cleanPath.startsWith('ai/harness/plugins/') && cleanPath.split('/').length === 4) {
    return 'ai-harness-plugins/:id';
  }

  return cleanPath;
}

function hasSummaryFlag(apiPath: string): boolean {
  if (!apiPath || !apiPath.includes('summary')) {
    return false;
  }

  try {
    const url = apiPath.startsWith('http') ? new URL(apiPath) : new URL(apiPath, 'http://localhost');
    const summaryValue = url.searchParams.get('summary');
    return summaryValue === 'true' || summaryValue === '1';
  } catch {
    const [, queryString = ''] = apiPath.split('?');
    if (!queryString) {
      return false;
    }
    const params = new URLSearchParams(queryString);
    const summaryValue = params.get('summary');
    return summaryValue === 'true' || summaryValue === '1';
  }
}

export function getCacheConfigByPath(apiPath: string): RouteCacheConfig {
  const routeKey = resolveRouteKeyByPath(apiPath);
  const isSchemasSummaryRequest = routeKey === 'schemas' && hasSummaryFlag(apiPath);
  const isAiAgentsSummaryRequest = routeKey === 'ai-agents' && hasSummaryFlag(apiPath);
  const isDashboardsSummaryRequest = routeKey === 'dashboards' && hasSummaryFlag(apiPath);

  if (isSchemasSummaryRequest) {
    return getCacheConfig('schemas-summary');
  }

  if (isAiAgentsSummaryRequest) {
    return getCacheConfig('ai-agents-summary');
  }

  if (isDashboardsSummaryRequest) {
    return getCacheConfig('dashboards-summary');
  }

  return getCacheConfig(routeKey);
}

/**
 * Helper to convert milliseconds to human-readable time
 */
export function formatCacheTime(ms: number): string {
  if (ms < 60 * 1000) {
    return `${Math.round(ms / 1000)}s`;
  } else if (ms < 60 * 60 * 1000) {
    return `${Math.round(ms / (60 * 1000))}m`;
  } else {
    return `${Math.round(ms / (60 * 60 * 1000))}h`;
  }
}

/**
 * Get unique list of React Query keys referenced in cache config
 */
export function getAllReactQueryKeys(): string[] {
  const keys = new Set<string>();
  Object.values(CACHE_CONFIG).forEach(config => {
    config.reactQueryKeys?.forEach(key => keys.add(key));
  });
  return Array.from(keys);
}

/**
 * Get unique IndexedDB cache keys referenced in cache config
 */
export function getIndexedDbCacheKeys(): string[] {
  const keys = new Set<string>();
  Object.values(CACHE_CONFIG).forEach((config) => {
    if (config.indexedDbKey) {
      keys.add(config.indexedDbKey);
    }
  });
  return Array.from(keys);
}

/** Schema-style IndexedDB TTL for keys declared with `cacheSchema` in {@link APP_CACHE_OBJECTS}. */
const SCHEMA_INDEXED_DB_KEYS = new Set(
  APP_CACHE_OBJECTS.filter((e) => e.cacheSchema && e.indexedDbKey).map((e) => e.indexedDbKey as string)
);

/**
 * TTL for every IndexedDB kv row. Unknown / legacy keys used to return null and
 * never expired — those blobs are what made a storage wipe look like a "fix".
 */
export function getIndexedDbTtlMsByKey(cacheKey: string): number {
  if (!cacheKey) {
    return INDEXED_DB_DATA_CACHE_TTL_MS;
  }

  for (const config of Object.values(CACHE_CONFIG)) {
    if (config.indexedDbKey === cacheKey && config.indexedDbTtlMs != null) {
      return config.indexedDbTtlMs;
    }
  }

  if (cacheKey.startsWith(DATA_SCHEMA_CACHE_KEY_PREFIX)) {
    return INDEXED_DB_DATA_CACHE_TTL_MS;
  }

  if (cacheKey.startsWith(SCHEMA_CACHE_KEY_PREFIX) || cacheKey === 'schemas' || cacheKey === 'schemas-summary') {
    return INDEXED_DB_SCHEMA_CACHE_TTL_MS;
  }

  if (SCHEMA_INDEXED_DB_KEYS.has(cacheKey)) {
    return INDEXED_DB_SCHEMA_CACHE_TTL_MS;
  }

  if (getIndexedDbCacheKeys().includes(cacheKey)) {
    return INDEXED_DB_DATA_CACHE_TTL_MS;
  }

  if (cacheKey.startsWith('organization-rag:') || cacheKey.startsWith('eligible:')) {
    return INDEXED_DB_DATA_CACHE_TTL_MS;
  }

  if (cacheKey.startsWith('enc:') || cacheKey.startsWith('plain:')) {
    return INDEXED_DB_DATA_CACHE_TTL_MS;
  }

  return INDEXED_DB_DATA_CACHE_TTL_MS;
}

export function getStaleTimeForPath(apiPath: string): number {
  return getCacheConfigByPath(apiPath).staleTime ?? THIRTY_MINUTES_MS;
}

export function getGcTimeForPath(apiPath: string): number {
  return getCacheConfigByPath(apiPath).gcTime ?? 30 * 60 * 1000;
}

