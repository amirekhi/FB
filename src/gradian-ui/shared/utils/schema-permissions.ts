/**
 * Normalizes schema `permissions` tokens for comparisons.
 * Values may be lowercase list keys (`view`, `edit`) or uppercase access-type ids (`VIEW`, `EDIT`).
 */
export function normalizeSchemaPermissions(permissions: string[] | null | undefined): string[] {
  if (!Array.isArray(permissions) || permissions.length === 0) return [];
  const lowered = permissions.map((p) => String(p).trim().toLowerCase()).filter(Boolean);
  return [...new Set(lowered)];
}

export function schemaPermissionsInclude(permissions: string[] | null | undefined, token: string): boolean {
  const t = token.trim().toLowerCase();
  if (!t) return false;
  return normalizeSchemaPermissions(permissions).includes(t);
}

/** Returns null when there is no restriction (show all actions the handlers allow). */
export function schemaPermissionsAllowedSet(permissions: string[] | null | undefined): Set<string> | null {
  const list = normalizeSchemaPermissions(permissions);
  if (list.length === 0) return null;
  return new Set(list);
}

export function schemaHasEditPermission(permissions: string[] | null | undefined): boolean {
  return schemaPermissionsAllowedSet(permissions)?.has('edit') ?? false;
}
