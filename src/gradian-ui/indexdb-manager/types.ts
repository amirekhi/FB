import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

export const SCHEMA_CACHE_KEY = 'schemas';
export const SCHEMA_CACHE_VERSION = 1;
/** Legacy plain KV key; new cache uses `enc:data:schemas-summary` via data-record-cache. */
export const SCHEMA_SUMMARY_CACHE_KEY = 'schemas-summary';

export interface EncryptedStoreEntry {
  key: string;
  ciphertext: string;
  iv: string;
  updatedAt: number;
  version: number;
}

export interface SchemaCachePayload {
  version: number;
  hydratedAll: boolean;
  updatedAt: number;
  schemas: Record<string, FormSchema>;
}

export type SchemaCacheRequest =
  | { kind: 'all' }
  | { kind: 'single'; schemaId: string }
  | { kind: 'batch'; schemaIds: string[] };

export interface SchemaCacheLookupResult {
  hit: boolean;
  cachedMap: Record<string, FormSchema>;
  missingIds: string[];
  hydratedAll: boolean;
}

export interface SchemaCacheEventDetail {
  reason: 'update' | 'clear';
  affectedIds?: string[];
  cacheKey?: string;
}

export const COMPANY_CACHE_KEY = 'companies';
export const COMPANY_CACHE_VERSION = 1;

export interface CompanyRecord {
  id: string | number;
  name?: string;
  [key: string]: any;
}

export interface CompaniesCachePayload {
  version: number;
  hydrated: boolean;
  updatedAt: number;
  companies: CompanyRecord[];
}

export interface CompaniesCacheLookupResult {
  hit: boolean;
  hydrated: boolean;
  companies: CompanyRecord[];
}

export interface CompaniesCacheEventDetail {
  reason: 'update' | 'clear';
}

// Application-config cache (legacy plain KV; new cache uses `enc:data:application-config`)
export const APPLICATION_CONFIG_CACHE_KEY = 'application-config';
export const APPLICATION_CONFIG_CACHE_VERSION = 1;

export interface ApplicationConfigCachePayload {
  version: number;
  updatedAt: number;
  config: unknown | null;
}

export interface ApplicationConfigCacheLookupResult {
  hit: boolean;
  config: unknown | null;
}

/** IndexedDB cache for GET /api/schemas?summary=true response (unified with api layer). */
export const SCHEMAS_SUMMARY_CACHE_VERSION = 1;

export interface SchemasSummaryCachePayload {
  version: number;
  updatedAt: number;
  schemas: FormSchema[];
}

export interface SchemasSummaryCacheLookupResult {
  hit: boolean;
  schemas: FormSchema[];
}

/** IndexedDB entries use key `${ORGANIZATION_RAG_INDEXED_DB_KEY_PREFIX}${variantId}` */
export const ORGANIZATION_RAG_INDEXED_DB_KEY_PREFIX = 'organization-rag:';
/** Bump when cache shape/usability rules change (invalidates poisoned empty entries). */
export const ORGANIZATION_RAG_CACHE_KV_VERSION = 2;

export interface OrganizationRagVariantCachePayload {
  version: number;
  updatedAt: number;
  /** Extracted JSON object, or raw string (e.g. TOON) as returned to preload / API consumers */
  body: unknown;
}

export interface OrganizationRagVariantCacheLookupResult {
  hit: boolean;
  body: unknown | null;
}


