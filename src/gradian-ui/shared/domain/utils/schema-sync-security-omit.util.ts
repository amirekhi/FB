/**
 * Schema Security tab fields that must not overwrite production ACL when
 * syncing schema definitions from local JSON via Integrations.
 * Matches scripts/sync-purchase-requests-to-aryogen.py SECURITY_KEYS.
 */
export const SCHEMA_SYNC_OMIT_SECURITY_KEYS = [
  'schemaAccessMappings',
  'visibleToAllUsers',
] as const;

function omitSecurityKeysFromObject(
  item: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...item };
  for (const key of SCHEMA_SYNC_OMIT_SECURITY_KEYS) {
    if (Object.prototype.hasOwnProperty.call(out, key)) {
      delete out[key];
    }
  }
  return out;
}

function stripSecurityFromValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? omitSecurityKeysFromObject(item as Record<string, unknown>)
        : item,
    );
  }
  if (value && typeof value === 'object') {
    return omitSecurityKeysFromObject(value as Record<string, unknown>);
  }
  return value;
}

/**
 * Strip Schema Security mappings from an integration sync payload.
 * Supports a bare schema array, a single schema object, or a `{ data: ... }` wrapper.
 * Unrelated payloads (e.g. graph `{ nodes, edges }`) are left unchanged aside from
 * omitting keys only when present on object items.
 */
export function stripSchemaSecurityMappings<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return stripSecurityFromValue(data) as T;
  }

  if (typeof data !== 'object') {
    return data;
  }

  const obj = data as Record<string, unknown>;

  // Common wrapper: { data: Schema[] } or { data: Schema }
  if (Object.prototype.hasOwnProperty.call(obj, 'data')) {
    return {
      ...obj,
      data: stripSecurityFromValue(obj.data),
    } as T;
  }

  // Single schema object (or any object — omit keys if present)
  return omitSecurityKeysFromObject(obj) as T;
}
