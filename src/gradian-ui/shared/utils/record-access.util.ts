/**
 * Generic per-record ACL (owner + schemaAccessMappings + visibleToAllUsers).
 * Used by whiteboards, surveys, and any schema with allowRowLevelSecurity.
 */
import type { User } from '@/types';
import {
  accessLevelFromMatchedIds,
  capabilitiesFromAccessLevel,
  parseSchemaAccessMappingRow,
  type SchemaAccessLevel,
} from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import { isSystemAdministratorUser } from '@/gradian-ui/shared/utils/is-system-administrator.util';
import { extractRecordCreatedByUserId } from '@/gradian-ui/shared/utils/record-ownership.util';

export type RecordWithAcl = {
  id?: string;
  /** String id or enriched user object from list/detail APIs. */
  createdBy?: string | null | { id?: string | null };
  schemaAccessMappings?: unknown[];
  visibleToAllUsers?: boolean;
};

export type RecordAccessResult = {
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManagePermissions: boolean;
  /** Alias for canEdit — whiteboard collaborate mode */
  canCollaborate: boolean;
  accessLevel: SchemaAccessLevel | null;
  isOwner: boolean;
};

function isSystemAdministrator(user: User | null | undefined): boolean {
  return isSystemAdministratorUser(user);
}

function extractUserId(user: User | null | undefined): string | null {
  if (!user) return null;
  const id = typeof user.id === 'string' ? user.id.trim() : '';
  return id || null;
}

function levelRank(level: SchemaAccessLevel | null): number {
  if (level === 'admin') return 3;
  if (level === 'contributor') return 2;
  if (level === 'viewer') return 1;
  return 0;
}

function maxLevel(a: SchemaAccessLevel | null, b: SchemaAccessLevel | null): SchemaAccessLevel | null {
  return levelRank(a) >= levelRank(b) ? a : b;
}

function mappingLevelForUser(record: RecordWithAcl, user: User | null | undefined): SchemaAccessLevel | null {
  const mappings = Array.isArray(record.schemaAccessMappings) ? record.schemaAccessMappings : [];
  if (!mappings.length || !user) return null;
  const userRoleIds = new Set<string>();
  if (Array.isArray(user.relatedUserRoles)) {
    for (const r of user.relatedUserRoles) {
      const id = r && typeof r === 'object' && 'id' in r ? String(r.id ?? '').trim() : '';
      if (id) userRoleIds.add(id);
    }
  }

  const matchedAccessIds: string[] = [];
  for (const row of mappings) {
    const parsed = parseSchemaAccessMappingRow(row);
    if (!parsed.roleIds.length) continue;
    const hit = parsed.roleIds.some((rid) => userRoleIds.has(rid));
    if (!hit) continue;
    matchedAccessIds.push(...parsed.accessIds);
  }
  return accessLevelFromMatchedIds(matchedAccessIds);
}

/**
 * Resolve effective record access for RLS-enabled schemas.
 */
export function resolveRecordAccess(params: {
  record: RecordWithAcl | null | undefined;
  user: User | null | undefined;
  /** Access inherited from a parent instance (e.g. HAS_WHITEBOARD). */
  inheritedFromParent?: SchemaAccessLevel | null;
}): RecordAccessResult {
  const { record, user, inheritedFromParent = null } = params;
  const userId = extractUserId(user);
  const denied: RecordAccessResult = {
    canView: false,
    canEdit: false,
    canDelete: false,
    canManagePermissions: false,
    canCollaborate: false,
    accessLevel: null,
    isOwner: false,
  };

  if (!record || !user) return denied;

  if (isSystemAdministrator(user)) {
    return {
      canView: true,
      canEdit: true,
      canDelete: true,
      canManagePermissions: true,
      canCollaborate: true,
      accessLevel: 'admin',
      isOwner: false,
    };
  }

  const ownerId = extractRecordCreatedByUserId(record);
  const isOwner = Boolean(userId && ownerId && userId === ownerId);

  let level: SchemaAccessLevel | null = isOwner ? 'admin' : null;
  level = maxLevel(level, mappingLevelForUser(record, user));

  if (record.visibleToAllUsers === true) {
    level = maxLevel(level, 'viewer');
  }

  level = maxLevel(level, inheritedFromParent);

  if (!level) return { ...denied, isOwner };

  const caps = capabilitiesFromAccessLevel(level);
  const canEdit = caps.canEdit || isOwner;
  const canDelete = level === 'admin' || isOwner;

  return {
    canView: caps.canView,
    canEdit,
    canDelete,
    canManagePermissions: level === 'admin' || isOwner,
    canCollaborate: canEdit,
    accessLevel: level,
    isOwner,
  };
}

/** Whether schema uses per-record ACL filtering. */
export function schemaUsesRowLevelSecurity(schema: { allowRowLevelSecurity?: boolean } | null | undefined): boolean {
  return schema?.allowRowLevelSecurity === true;
}
