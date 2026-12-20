/**
 * Helpers for schema publishForAllTenants / publishedForTenants draft vs published visibility,
 * plus applyToAllTenants / relatedTenants sync normalization (mirrors publish scope).
 */

import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { isSystemTypeSchema } from '@/gradian-ui/schema-manager/utils/schema-type.util';

export type TenantRefLike = { id?: unknown } | string | null | undefined;

/** Minimal shape for publish-for-all checks (schemas, AI agents, legacy records). */
export type PublishForAllTenantsInput = {
  publishForAllTenants?: boolean;
  publishedForTenants?: unknown;
} | null | undefined;

/** Minimal shape for apply-to-all-tenants sync checks. */
export type ApplyToAllTenantsInput = {
  applyToAllTenants?: boolean;
  relatedTenants?: unknown;
} | null | undefined;

type PublishScopeSchema = Pick<
  FormSchema,
  'publishForAllTenants' | 'publishedForTenants' | 'schemaType'
>;

function extractTenantId(item: TenantRefLike): string | undefined {
  if (typeof item === 'string') {
    const trimmed = item.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (item && typeof item === 'object' && 'id' in item) {
    const id = (item as { id: unknown }).id;
    if (typeof id === 'string' || typeof id === 'number') {
      const trimmed = String(id).trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }
  }
  return undefined;
}

/**
 * True when the schema is published for every tenant.
 * When `publishForAllTenants` is true, `publishedForTenants` is ignored.
 * Explicit `publishForAllTenants: false` always means restricted/draft
 * (missing/null list treated as [] = draft for all).
 * Legacy: missing boolean + missing/null `publishedForTenants` = all.
 * Legacy: missing boolean + array (including []) = restricted/draft.
 */
export function isPublishedForAllTenants(schema: PublishForAllTenantsInput): boolean {
  if (!schema || typeof schema !== 'object') return true;
  if (schema.publishForAllTenants === true) return true;
  // Explicit false always wins — do not recover false+null as publish-for-all.
  if (schema.publishForAllTenants === false) return false;
  const raw = schema.publishedForTenants;
  return raw === undefined || raw === null;
}

/**
 * Sync payload for publish-for-all flag (always send boolean so Genora persists it).
 */
export function publishForAllTenantsForSync(
  schema: Pick<FormSchema, 'publishForAllTenants' | 'publishedForTenants'>,
): boolean {
  return isPublishedForAllTenants(schema);
}

/**
 * Sync payload for tenant list:
 * - publish-for-all → `null` (clears remote restriction)
 * - otherwise → array (including [] = draft for all)
 */
export function publishedForTenantsForSync(
  schema: Pick<FormSchema, 'publishForAllTenants' | 'publishedForTenants'>,
): NonNullable<FormSchema['publishedForTenants']> | null {
  if (isPublishedForAllTenants(schema)) return null;
  const raw = schema.publishedForTenants;
  if (Array.isArray(raw)) return raw;
  // Picker sometimes persists a single object instead of a one-item array.
  if (raw && typeof raw === 'object') {
    return [raw] as NonNullable<FormSchema['publishedForTenants']>;
  }
  return [];
}

/** True when the schema applies to every tenant (sync scope). */
export function isApplyToAllTenants(schema: ApplyToAllTenantsInput): boolean {
  if (!schema || typeof schema !== 'object') return false;
  return schema.applyToAllTenants === true;
}

/**
 * Sync payload for apply-to-all flag (always send boolean so Genora persists it).
 */
export function applyToAllTenantsForSync(
  schema: Pick<FormSchema, 'applyToAllTenants' | 'relatedTenants'>,
): boolean {
  return isApplyToAllTenants(schema);
}

/**
 * Sync payload for related tenants:
 * - apply-to-all → `null` (clears remote restriction)
 * - otherwise → array (including [] = scoped to none)
 */
export function relatedTenantsForSync(
  schema: Pick<FormSchema, 'applyToAllTenants' | 'relatedTenants'>,
): NonNullable<FormSchema['relatedTenants']> | null {
  if (isApplyToAllTenants(schema)) return null;
  const raw = schema.relatedTenants;
  if (Array.isArray(raw)) return raw;
  // Picker sometimes persists a single object instead of a one-item array.
  if (raw && typeof raw === 'object') {
    return [raw] as NonNullable<FormSchema['relatedTenants']>;
  }
  return [];
}

/**
 * Canonical tenant-scope + publish fields for Schema Sync / Genora upserts.
 * apply/publish-for-all always clear their picker lists so stale refs cannot
 * re-restrict after a toggle.
 */
export function normalizeSchemaTenantScopeForSync<T extends Record<string, unknown>>(
  schema: T,
): T & {
  applyToAllTenants: boolean;
  relatedTenants: NonNullable<FormSchema['relatedTenants']> | null;
  publishForAllTenants: boolean;
  publishedForTenants: NonNullable<FormSchema['publishedForTenants']> | null;
} {
  const applyInput = schema as ApplyToAllTenantsInput & PublishForAllTenantsInput;
  return {
    ...schema,
    applyToAllTenants: applyToAllTenantsForSync(
      applyInput as Pick<FormSchema, 'applyToAllTenants' | 'relatedTenants'>,
    ),
    relatedTenants: relatedTenantsForSync(
      applyInput as Pick<FormSchema, 'applyToAllTenants' | 'relatedTenants'>,
    ),
    publishForAllTenants: publishForAllTenantsForSync(
      applyInput as Pick<FormSchema, 'publishForAllTenants' | 'publishedForTenants'>,
    ),
    publishedForTenants: publishedForTenantsForSync(
      applyInput as Pick<FormSchema, 'publishForAllTenants' | 'publishedForTenants'>,
    ),
  };
}

/**
 * Normalize publishedForTenants picker values to tenant id strings.
 * Returns null when published for all (no per-tenant restriction).
 */
export function getPublishedForTenantIds(
  schema: PublishForAllTenantsInput,
): string[] | null {
  if (!schema || typeof schema !== 'object') return null;
  if (isPublishedForAllTenants(schema)) return null;
  const raw = schema.publishedForTenants;
  if (!Array.isArray(raw)) return [];
  return raw.map(extractTenantId).filter((id): id is string => !!id);
}

/**
 * True when the schema is published for the given tenant.
 * System schemas are always published. Publish-for-all = published.
 */
export function isSchemaPublishedForTenant(
  schema: PublishScopeSchema | Record<string, unknown> | null | undefined,
  tenantId: string | null | undefined,
): boolean {
  if (!schema) return true;
  if (isSystemTypeSchema(schema as FormSchema)) return true;

  const publishedIds = getPublishedForTenantIds(schema);
  if (publishedIds === null) return true;

  if (!tenantId || String(tenantId).trim().length === 0) {
    // No tenant context: treat as published so local/demo browsing is not blocked.
    return true;
  }

  const normalized = String(tenantId).trim();
  return publishedIds.some((id) => id === normalized);
}

/**
 * True when the schema is synced/visible for a tenant but not published for it.
 * Empty `publishedForTenants` = draft for all tenants (icon shows even without
 * tenant context / on the local tenant).
 */
export function isSchemaDraftForTenant(
  schema: PublishScopeSchema | Record<string, unknown> | null | undefined,
  tenantId: string | null | undefined,
): boolean {
  if (!schema) return false;
  if (isSystemTypeSchema(schema as FormSchema)) return false;
  const publishedIds = getPublishedForTenantIds(schema);
  if (publishedIds === null) return false;
  // Draft for every tenant — no need for a specific tenant id.
  if (publishedIds.length === 0) return true;
  if (!tenantId || String(tenantId).trim().length === 0) return false;
  return !isSchemaPublishedForTenant(schema, tenantId);
}
