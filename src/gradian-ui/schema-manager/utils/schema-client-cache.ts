'use client';

import type { QueryClient } from '@tanstack/react-query';
import type { FormSchema } from '../types/form-schema';
import { SCHEMAS_QUERY_KEY } from '../hooks/use-schemas';
import {
  hasMinimalSchemaDefinition,
  pickRicherSchemaDefinition,
  setSchemaInClientCache,
} from './client-schema-cache';

interface CacheOptions {
  queryClient?: QueryClient;
  persist?: boolean;
}

/**
 * Upsert one schema into an existing catalog list.
 * Never seed a 1-row list from an empty cache — that poisons `/page/:id` navigations.
 */
export function upsertSchemaInCatalogList(
  existing: FormSchema[] | undefined,
  schema: FormSchema,
): FormSchema[] | undefined {
  if (!existing || existing.length === 0) {
    return existing;
  }
  const index = existing.findIndex((item) => item.id === schema.id);
  if (index === -1) {
    if (!hasMinimalSchemaDefinition(schema)) {
      return existing;
    }
    return [...existing, schema];
  }
  const merged = pickRicherSchemaDefinition(schema, existing[index]) ?? existing[index];
  if (merged === existing[index]) {
    return existing;
  }
  const next = [...existing];
  next[index] = merged;
  return next;
}

/**
 * Persist a schema to IndexedDB and keep React Query caches in sync.
 * Refuses summary stubs so list-page cache cannot wipe field definitions.
 */
export async function cacheSchemaClientSide(schema: FormSchema | null | undefined, options?: CacheOptions) {
  if (!schema || !schema.id) {
    return;
  }

  const { queryClient, persist = true } = options || {};

  if (persist) {
    void setSchemaInClientCache(schema);
  }

  if (!queryClient) {
    return;
  }

  const byIdKey = ['schemas', schema.id] as const;
  const cachedById = queryClient.getQueryData<FormSchema>(byIdKey);
  const mergedById = pickRicherSchemaDefinition(schema, cachedById) ?? schema;
  if (!hasMinimalSchemaDefinition(mergedById)) {
    return;
  }
  if (cachedById !== mergedById) {
    queryClient.setQueryData<FormSchema>(byIdKey, mergedById);
  }

  queryClient.setQueriesData<FormSchema[]>(
    {
      predicate: (query) => {
        const key = query.queryKey;
        // Catalog: ['schemas', tenantIdsKey, aclIdentityKey]. Never touch ['schemas', schemaId].
        return Array.isArray(key) && key[0] === SCHEMAS_QUERY_KEY[0] && key.length >= 3;
      },
    },
    (existing) => upsertSchemaInCatalogList(existing, mergedById),
  );
}


