'use client';

/**
 * Client-side schema disaster cache backed by IndexedDB.
 *
 * Behaviour (Redis/API first — IndexedDB read-only on failure):
 * - Happy path: GET `/api/schemas` or `/api/schemas/[id]` (server Redis catalog when warm).
 *   Does not write IndexedDB when the API succeeds.
 * - On API failure: read IndexedDB / optional SSR `fallback`.
 * - Explicit writes: {@link setSchemaInClientCache} after client-side edits.
 * - Clear flow:
 *    - `clearClientSchemaCache` only clears the client IndexedDB namespace (per-schema).
 *    - `clearSchemaCacheEverywhere` clears server-side + client IndexedDB (schemas + schemas-summary).
 */

import type { FormSchema } from '../types/form-schema';
import { clearSchemasSummaryCache } from '@/gradian-ui/indexdb-manager/schemas-summary-cache';
import { isClientStorageEncryptionEnabled } from '@/gradian-ui/indexdb-manager/utils/crypto';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  createIndexedDbStore,
  deleteIndexedDbEntriesByFullKeys,
  type IndexedDbStore,
} from '@/gradian-ui/shared/utils/indexdb-utils';
import {
  buildSchemaIndexedDbFullKeys,
  SCHEMA_INDEXED_DB_FULL_KEY_RE,
} from '@/gradian-ui/shared/utils/indexeddb-cache-keys';
import {
  countNonVirtualSchemaFields,
  countSchemaSections,
} from './schema-definition-richness.util';

// Lazy store: encrypt flag is resolved in the browser at call time (not during `next build`).
let schemaIndexedDbStoreCache: {
  store: IndexedDbStore<FormSchema>;
  encryptData: boolean;
} | null = null;

function getSchemaIndexedDbStore(): IndexedDbStore<FormSchema> {
  const encryptData = isClientStorageEncryptionEnabled();
  if (!schemaIndexedDbStoreCache || schemaIndexedDbStoreCache.encryptData !== encryptData) {
    schemaIndexedDbStoreCache = {
      encryptData,
      store: createIndexedDbStore<FormSchema>({
        namespace: 'schemas',
        encryptData,
      }),
    };
  }
  return schemaIndexedDbStoreCache.store;
}

/** Full `kvStore.key` for the client schema cache row (matches `buildStorageKey` in indexdb-utils). */
export function getSchemaClientCacheIndexedDbFullKey(schemaId: string): string {
  const id = String(schemaId || '').trim();
  if (!id) return '';
  const prefix = isClientStorageEncryptionEnabled() ? 'enc:' : 'plain:';
  return `${prefix}schemas:${id}`;
}

/**
 * Full storage keys to remove for a schema id (both enc/plain — safe when encryption mode changed).
 */
export function getSchemaClientCacheIndexedDbFullKeys(schemaId: string): string[] {
  return buildSchemaIndexedDbFullKeys(schemaId);
}

/**
 * Removes specific schema rows from IndexedDB by full storage keys only.
 * Allowed pattern: `enc:schemas:<id>` or `plain:schemas:<id>` (same as {@link getSchemaClientCacheIndexedDbFullKey}).
 */
export async function removeClientSchemaCacheByFullStorageKeys(fullKeys: string[]): Promise<void> {
  const safe = fullKeys
    .map((k) => String(k || '').trim())
    .filter((k) => SCHEMA_INDEXED_DB_FULL_KEY_RE.test(k));
  if (safe.length === 0) {
    return;
  }
  await deleteIndexedDbEntriesByFullKeys(safe);
}

// Batch queue for single-ID callers so multiple getSchemaWithClientCache()
// invocations within the same tick are aggregated into ONE
// /api/schemas?includedSchemaIds=... request instead of N separate calls.
export type EnsureSchemaInClientCacheOptions = {
  /** SSR / server-provided schema used only when API fetch fails (and IndexedDB miss). */
  fallback?: FormSchema | null;
  /** Drop IndexedDB row and force a fresh API fetch (e.g. after explicit cache clear). */
  forceRefresh?: boolean;
};

/**
 * True when a cached/API schema is a summary stub (fieldsCount/sectionsCount present
 * but the corresponding arrays were stripped), or virtual-only with no sections.
 */
export function isSchemaSummaryStub(schema: FormSchema | null | undefined): boolean {
  if (!schema?.id) return true;

  const fieldCount = Array.isArray(schema.fields) ? schema.fields.length : 0;
  const sectionCount = countSchemaSections(schema.sections);
  const nonVirtualFieldCount = countNonVirtualSchemaFields(schema.fields);
  const declaredFields =
    typeof schema.fieldsCount === 'number' ? schema.fieldsCount : null;
  const declaredSections =
    typeof schema.sectionsCount === 'number' ? schema.sectionsCount : null;

  if (declaredFields != null && declaredFields > 0 && fieldCount === 0) {
    return true;
  }
  if (declaredSections != null && declaredSections > 0 && sectionCount === 0) {
    return true;
  }
  // Poison shape: only processSchema virtual fields, no sections.
  if (fieldCount > 0 && nonVirtualFieldCount === 0 && sectionCount === 0) {
    return true;
  }
  return false;
}

/** True when the schema has enough structure to drive list/table columns. */
export function hasMinimalSchemaDefinition(schema: FormSchema | null | undefined): boolean {
  // SSR list shells intentionally omit fields — always hydrate before rendering the list.
  // Inline marker check avoids a circular import with serialize-schema.util.
  if (
    schema &&
    typeof schema === 'object' &&
    (schema as { __gradianSchemaPageShell?: boolean }).__gradianSchemaPageShell === true
  ) {
    return false;
  }
  if (!schema?.id || isSchemaSummaryStub(schema)) return false;

  const nonVirtualFieldCount = countNonVirtualSchemaFields(schema.fields);
  const sectionCount = countSchemaSections(schema.sections);
  const declaredFields =
    typeof schema.fieldsCount === 'number' ? schema.fieldsCount : null;

  // Prefer real fields; virtual-only is rejected via isSchemaSummaryStub.
  if (nonVirtualFieldCount > 0) return true;
  if (declaredFields != null && declaredFields > 0) return false;

  return sectionCount > 0;
}

/**
 * Prefer the schema with more field definitions (SSR fallback vs stale IDB row).
 * `accessLevel` is ACL-authoritative from **primary** when set (API/fresh stamp);
 * secondary only fills when primary omitted it. Never take max(rank) — that escalates
 * if stale SSR/IDB carries a higher level than a fresh Viewer response.
 */
export function pickRicherSchemaDefinition(
  primary: FormSchema | null | undefined,
  secondary: FormSchema | null | undefined,
): FormSchema | null {
  if (!primary?.id) return secondary ?? null;
  if (!secondary?.id || primary.id !== secondary.id) return primary;

  const primaryFields = Array.isArray(primary.fields) ? primary.fields.length : 0;
  const secondaryFields = Array.isArray(secondary.fields) ? secondary.fields.length : 0;
  let picked: FormSchema | null = primary;
  if (secondaryFields > primaryFields && hasMinimalSchemaDefinition(secondary)) {
    picked = secondary;
  } else if (hasMinimalSchemaDefinition(primary)) {
    picked = primary;
  } else if (hasMinimalSchemaDefinition(secondary)) {
    picked = secondary;
  }

  if (!picked) return null;

  // Prefer primary ACL (callers pass API/fresh first). Do not escalate from secondary.
  const aclLevel = primary.accessLevel ?? secondary.accessLevel;
  if (aclLevel && picked.accessLevel !== aclLevel) {
    picked = { ...picked, accessLevel: aclLevel };
  }

  if (!secondary.processFlow || picked.processFlow) return picked;
  return { ...picked, processFlow: secondary.processFlow };
}

/**
 * Force page-SSR ACL onto a richer cached/API body.
 *
 * Soft navigation often keeps a React Query / IndexedDB schema stamped as `viewer`
 * (e.g. visibleToAllUsers fallback while roles were cold). That stamp must not hide
 * edit/delete after `/page/[schema-id]` SSR resolved contributor/admin for this request.
 */
export function stampTrustedSchemaPageAcl(
  target: FormSchema | null | undefined,
  trusted: FormSchema | null | undefined,
): FormSchema | null {
  if (!target?.id) return trusted ?? null;
  if (!trusted?.id || trusted.id !== target.id) return target;

  let next = target;
  if (trusted.accessLevel && next.accessLevel !== trusted.accessLevel) {
    next = { ...next, accessLevel: trusted.accessLevel };
  }

  const trustedPerms = trusted.permissions;
  const targetPerms = next.permissions;
  const samePermissions =
    Array.isArray(trustedPerms) === Array.isArray(targetPerms) &&
    (Array.isArray(trustedPerms)
      ? trustedPerms.length === (targetPerms?.length ?? 0) &&
        trustedPerms.every((p, i) => p === targetPerms![i])
      : trustedPerms === targetPerms);

  // Page SSR may omit `permissions` (no coarse cap) while a stale cache still has `['view']`.
  if (!samePermissions) {
    next = { ...next, permissions: trustedPerms };
  }

  return next;
}

async function fetchSchemaFromApi(
  schemaId: string,
  options?: { cacheBust?: boolean },
): Promise<FormSchema | null> {
  // Prefer apiRequest cache coalescing + IndexedDB; BFF still serves Redis-warm schemas.
  // forceRefresh callers pass cacheBust so Redis catalog_schema is bypassed after schema saves.
  const response = await apiRequest<FormSchema>(`/api/schemas/${encodeURIComponent(schemaId)}`, {
    callerName: 'client-schema-cache.fetchSchemaFromApi',
    ...(options?.cacheBust
      ? {
          params: { cacheBust: String(Date.now()) },
          disableCache: true,
        }
      : {}),
  });
  if (response.success && response.data?.id) {
    return response.data;
  }
  return null;
}

/** Coalesce concurrent ensure() calls for the same id into one `/api/schemas/[id]` request. */
const ensureSchemaInflight = new Map<string, Promise<FormSchema | null>>();

async function ensureSchemaInClientCacheUncached(
  id: string,
  options?: EnsureSchemaInClientCacheOptions,
): Promise<FormSchema | null> {
  const store = getSchemaIndexedDbStore();

  if (!options?.forceRefresh && hasMinimalSchemaDefinition(options?.fallback)) {
    try {
      const cached = await store.get(id);
      return pickRicherSchemaDefinition(options?.fallback, cached) ?? options?.fallback ?? null;
    } catch {
      return options?.fallback ?? null;
    }
  }

  if (!options?.forceRefresh) {
    try {
      const fromApi = await fetchSchemaFromApi(id);
      if (fromApi && hasMinimalSchemaDefinition(fromApi)) {
        return pickRicherSchemaDefinition(fromApi, options?.fallback) ?? fromApi;
      }
    } catch {
      // fall through to IndexedDB disaster cache
    }

    const cached = await store.get(id);
    if (cached && hasMinimalSchemaDefinition(cached)) {
      // Prefer SSR/fallback as ACL primary when API missed — IDB may hold a stale higher level.
      const aclPrimary = options?.fallback ?? cached;
      return pickRicherSchemaDefinition(aclPrimary, cached) ?? cached;
    }
    if (cached && !hasMinimalSchemaDefinition(cached)) {
      try {
        await store.remove(id);
      } catch {
        // non-fatal — will re-fetch below
      }
    }
  } else {
    try {
      await store.remove(id);
    } catch {
      // non-fatal
    }
  }

  let fetched: FormSchema | null = null;
  try {
    fetched = await fetchSchemaFromApi(id, {
      cacheBust: Boolean(options?.forceRefresh),
    });
    if (fetched && hasMinimalSchemaDefinition(fetched)) {
      return pickRicherSchemaDefinition(fetched, options?.fallback) ?? fetched;
    }
    if (fetched) {
      return fetched;
    }
  } catch (error) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn(`[client-schema-cache] Failed to fetch schema "${id}":`, error);
    }
  }

  const fallback = options?.fallback;
  const cached = await store.get(id);
  return (
    pickRicherSchemaDefinition(
      pickRicherSchemaDefinition(fetched ?? null, fallback ?? null),
      cached ?? null,
    ) ?? cached ?? fallback ?? null
  );
}

/**
 * Load a full schema via API (Redis-backed). Does not write IndexedDB on success.
 * - Happy path: GET `/api/schemas/[id]`, return.
 * - API failure / incomplete: IndexedDB read failover, then optional `fallback`.
 * - Concurrent callers for the same id share one in-flight fetch (avoids N× Strict Mode remounts).
 */
export async function ensureSchemaInClientCache(
  schemaId: string,
  options?: EnsureSchemaInClientCacheOptions,
): Promise<FormSchema | null> {
  const id = String(schemaId || '').trim();
  if (!id) return null;

  const forceRefresh = Boolean(options?.forceRefresh);
  // forceRefresh bypasses the shared map so an explicit refresh is never blocked by a stale fetch.
  if (!forceRefresh) {
    const inflight = ensureSchemaInflight.get(id);
    if (inflight) {
      const shared = await inflight;
      return pickRicherSchemaDefinition(shared, options?.fallback) ?? shared;
    }
  }

  const run = ensureSchemaInClientCacheUncached(id, options);
  if (!forceRefresh) {
    ensureSchemaInflight.set(id, run);
  }
  try {
    return await run;
  } finally {
    if (!forceRefresh && ensureSchemaInflight.get(id) === run) {
      ensureSchemaInflight.delete(id);
    }
  }
}

const pendingSchemaIds = new Set<string>();
const pendingResolvers = new Map<string, Array<(schema: FormSchema | null) => void>>();
let batchTimer: ReturnType<typeof setTimeout> | null = null;

function queueSchemaBatchFetch() {
  if (batchTimer !== null) return;

  batchTimer = setTimeout(async () => {
    batchTimer = null;
    const ids = Array.from(pendingSchemaIds);
    pendingSchemaIds.clear();

    if (ids.length === 0) {
      return;
    }

    try {
      // Batched helper: API/Redis first for all ids, IndexedDB only on miss/failure.
      const loaded = await getSchemasWithClientCache(ids);
      const byId = new Map<string, FormSchema>();
      loaded.forEach((schema) => {
        if (schema?.id) {
          byId.set(schema.id, schema);
        }
      });

      ids.forEach((id) => {
        const resolvers = pendingResolvers.get(id) || [];
        const schema = byId.get(id) ?? null;
        resolvers.forEach((resolve) => resolve(schema));
        pendingResolvers.delete(id);
      });
    } catch (error) {
      ids.forEach((id) => {
        const resolvers = pendingResolvers.get(id) || [];
        resolvers.forEach((resolve) => resolve(null));
        pendingResolvers.delete(id);
      });
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[client-schema-cache] Batched schema fetch failed:', error);
      }
    }
  }, 0);
}

/**
 * Get a schema by ID via API/Redis first (`ensureSchemaInClientCache`),
 * then batched list failover if the single-id path returns nothing.
 *
 * Multiple callers within the same tick that miss ensure() are aggregated into ONE
 * /api/schemas?includedSchemaIds=... request.
 */
export async function getSchemaWithClientCache(schemaId: string): Promise<FormSchema | null> {
  if (!schemaId) {
    return null;
  }

  // Prefer ensure (API/Redis → IndexedDB failover) for page-critical single-schema loads.
  const ensured = await ensureSchemaInClientCache(schemaId);
  if (ensured) {
    return ensured;
  }

  // Fallback: batched list endpoint for relation preloads.
  return new Promise<FormSchema | null>((resolve) => {
    pendingSchemaIds.add(schemaId);
    const existing = pendingResolvers.get(schemaId) || [];
    existing.push(resolve);
    pendingResolvers.set(schemaId, existing);
    queueSchemaBatchFetch();
  });
}

/**
 * Load multiple schemas in one API call (Redis-backed list). Does not write IndexedDB on success.
 * Use when preloading schemas for relation tables (e.g. Tender Items, Tender Invitations).
 *
 * - Happy path: GET `/api/schemas?includedSchemaIds=id1,id2,id3`.
 * - API failure or incomplete response: fill gaps from IndexedDB (read-only failover).
 */
export async function getSchemasWithClientCache(schemaIds: string[]): Promise<FormSchema[]> {
  const ids = Array.from(new Set(schemaIds)).filter(Boolean);
  if (ids.length === 0) {
    return [];
  }

  const byId = new Map<string, FormSchema>();
  const store = getSchemaIndexedDbStore();

  try {
    const encoded = ids.map((id) => encodeURIComponent(id)).join(',');
    const response = await apiRequest<FormSchema[]>(`/api/schemas?includedSchemaIds=${encoded}`);
    if (response.success && Array.isArray(response.data)) {
      for (const schema of response.data) {
        if (!schema?.id) continue;
        byId.set(schema.id, schema);
      }
    }
  } catch (error) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[client-schema-cache] Batched schema API fetch failed; trying IndexedDB:', error);
    }
  }

  const idsNeedingIdb = ids.filter(
    (id) => !(byId.has(id) && hasMinimalSchemaDefinition(byId.get(id))),
  );

  await Promise.all(
    idsNeedingIdb.map(async (id) => {
      try {
        const cached = await store.get(id);
        if (cached && hasMinimalSchemaDefinition(cached)) {
          byId.set(id, pickRicherSchemaDefinition(byId.get(id), cached) ?? cached);
        } else if (cached && !hasMinimalSchemaDefinition(cached)) {
          await store.remove(id);
        }
      } catch {
        // non-fatal
      }
    }),
  );

  return ids.map((id) => byId.get(id)!).filter(Boolean);
}

/**
 * IndexedDB-first batch load. Only hits `/api/schemas?includedSchemaIds=` for ids
 * missing a minimal definition in the client cache (skips the network when warm).
 */
export async function getSchemasPreferClientCache(schemaIds: string[]): Promise<FormSchema[]> {
  const ids = Array.from(new Set(schemaIds)).filter(Boolean);
  if (ids.length === 0) {
    return [];
  }

  const byId = new Map<string, FormSchema>();
  const store = getSchemaIndexedDbStore();
  const missing: string[] = [];

  await Promise.all(
    ids.map(async (id) => {
      try {
        const cached = await store.get(id);
        if (cached && hasMinimalSchemaDefinition(cached)) {
          byId.set(id, cached);
          return;
        }
        if (cached && !hasMinimalSchemaDefinition(cached)) {
          try {
            await store.remove(id);
          } catch {
            // non-fatal
          }
        }
      } catch {
        // treat as miss
      }
      missing.push(id);
    }),
  );

  if (missing.length > 0) {
    const loaded = await getSchemasWithClientCache(missing);
    for (const schema of loaded) {
      if (schema?.id) byId.set(schema.id, schema);
    }
  }

  return ids.map((id) => byId.get(id)!).filter(Boolean);
}

/**
 * Store or update a schema in client-side IndexedDB cache.
 * Useful after client-side edits where you already have the schema object.
 */
export async function setSchemaInClientCache(schema: FormSchema): Promise<boolean> {
  if (!schema?.id || !hasMinimalSchemaDefinition(schema)) {
    return false;
  }
  return getSchemaIndexedDbStore().set(schema.id, schema);
}

/**
 * Clear only the client-side IndexedDB schema cache (namespace "schemas").
 * Does NOT touch server-side caches.
 */
export async function clearClientSchemaCache(): Promise<void> {
  await getSchemaIndexedDbStore().clear();
}

/**
 * Clear schema cache both on the server (via /api/schemas/clear-cache)
 * and on the client (IndexedDB "schemas" namespace).
 *
 * This can be hooked into your existing "Clear cache" buttons instead of
 * calling the API directly.
 */
export async function clearSchemaCacheEverywhere(): Promise<{ success: boolean }> {
  try {
    const response = await fetch('/api/schemas/clear-cache/all', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const { clearAllIndexedDbKvStore } = await import('@/gradian-ui/shared/utils/indexdb-utils');
    await clearAllIndexedDbKvStore();
    await clearSchemasSummaryCache();

    if (!response.ok) {
      return { success: false };
    }

    return { success: true };
  } catch {
    try {
      const { clearAllIndexedDbKvStore } = await import('@/gradian-ui/shared/utils/indexdb-utils');
      await clearAllIndexedDbKvStore();
    } catch {
      // ignore
    }
    await clearSchemasSummaryCache();
    return { success: false };
  }
}

