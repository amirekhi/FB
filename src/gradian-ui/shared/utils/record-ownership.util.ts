/**
 * Record ownership for schema instance mutate UI.
 *
 * - Schema Admin (`accessLevel: 'admin'`): may mutate any record
 * - Contributor / Viewer: only the creator (`createdBy`)
 * - Legacy fallback when `accessLevel` is missing: creator-only if `visibleToAllUsers`
 */

export function extractRecordCreatedByUserId(
  record: unknown,
): string | null {
  if (!record || typeof record !== 'object') return null;
  const createdBy = (record as Record<string, unknown>).createdBy;
  if (createdBy == null) return null;
  if (typeof createdBy === 'string' || typeof createdBy === 'number') {
    const id = String(createdBy).trim();
    return id || null;
  }
  if (typeof createdBy === 'object' && !Array.isArray(createdBy)) {
    const row = createdBy as Record<string, unknown>;
    for (const key of ['id', 'uuid', 'userId', 'user_id']) {
      const nested = row[key];
      if (typeof nested === 'string' || typeof nested === 'number') {
        const id = String(nested).trim();
        if (id) return id;
      }
    }
  }
  if (Array.isArray(createdBy) && createdBy.length > 0) {
    return extractRecordCreatedByUserId({ createdBy: createdBy[0] });
  }
  return null;
}

/**
 * Whether the current user may edit/delete a record under schema ACL ownership rules.
 */
export function canMutateSharedSchemaRecord(options: {
  schema?: {
    visibleToAllUsers?: boolean;
    accessLevel?: 'viewer' | 'contributor' | 'admin' | null;
  } | null;
  record?: unknown;
  userId?: string | null;
  /** System admins / DEMO elevated callers bypass creator-only writes. */
  bypassCreatorOwnership?: boolean;
}): boolean {
  if (options.bypassCreatorOwnership) return true;
  const level = options.schema?.accessLevel;
  if (level === 'admin') return true;
  if (level === 'contributor' || level === 'viewer') {
    const uid = options.userId?.trim();
    if (!uid) return false;
    const createdBy = extractRecordCreatedByUserId(options.record);
    return Boolean(createdBy && createdBy === uid);
  }
  // Legacy: only creator-only when visibleToAllUsers (pre-accessLevel payloads).
  if (options.schema?.visibleToAllUsers !== true) return true;
  const uid = options.userId?.trim();
  if (!uid) return false;
  const createdBy = extractRecordCreatedByUserId(options.record);
  return Boolean(createdBy && createdBy === uid);
}
