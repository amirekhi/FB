/**
 * Schema / dashboard `schemaAccessMappings` + tenant-scope access helpers.
 * Pure — safe for client and server.
 */

import type { User } from '@/types';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import { isSystemAdministratorUser } from '@/gradian-ui/shared/utils/is-system-administrator.util';
import {
  expandRoleIdsWithDescendants,
  roleIdsIntersectWithOptionalHierarchy,
} from '@/gradian-ui/shared/utils/user-role-hierarchy.util';

/** Shared util — do not import access-control here (avoids cycles). */
function isSystemAdministrator(user: User | null | undefined): boolean {
  return isSystemAdministratorUser(user);
}

export const ACCESS_SCHEMA_VIEWER = 'ACCESS_SCHEMA_VIEWER';
export const ACCESS_SCHEMA_ADMIN = 'ACCESS_SCHEMA_ADMIN';
export const ACCESS_SCHEMA_CONTRIBUTOR = 'ACCESS_SCHEMA_CONTRIBUTOR';
/** Explicit deny — hides schema even when another mapping would grant access. */
export const ACCESS_SCHEMA_DENY_VIEW = 'ACCESS_SCHEMA_DENY_VIEW';
/**
 * Eligible sticky/discussion audience roles only — does **not** grant view/edit.
 * Use {@link collectAudienceRoleIds} for picker allow-lists.
 */
export const ACCESS_SCHEMA_AUDIENCE = 'ACCESS_SCHEMA_AUDIENCE';

/** Access ids that never contribute to schema view/edit capabilities. */
const NON_CAPABILITY_ACCESS_IDS = new Set<string>([
  ACCESS_SCHEMA_DENY_VIEW,
  ACCESS_SCHEMA_AUDIENCE,
]);

/**
 * Platform schemas every authenticated user must load for shell / profile / pickers.
 * Empty mappings would otherwise deny under view-as; explicit Deny View still wins.
 * Keep in sync with BFF `resolveEffectiveSchemaRoleAccess` callers.
 */
export const PLATFORM_SCHEMA_DEFINITION_VIEW_IDS = new Set([
  'users',
  'user-roles',
  'tenants',
  'companies',
  'parameter-items',
  'parameter-groups',
  'applications',
  'application-config',
]);

export function isPlatformSchemaDefinitionReadable(schemaId: string | undefined): boolean {
  const id = typeof schemaId === 'string' ? schemaId.trim() : '';
  return Boolean(id) && PLATFORM_SCHEMA_DEFINITION_VIEW_IDS.has(id);
}

export type SchemaAccessLevel = 'viewer' | 'contributor' | 'admin';

export type SchemaAccessMappingRow = {
  id?: string;
  values?: Record<string, unknown>;
  checklistGroupId?: string;
};

export type DashboardTenantScope = {
  applyToAllTenants?: boolean;
  relatedTenants?: unknown;
};

export type MappedAccessResult = {
  canView: boolean;
  /** True when the user may create or update instance data (contributor or admin). */
  canEdit: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canEditSchema: boolean;
  accessLevel: SchemaAccessLevel | null;
  matchedAccessIds: string[];
};

const DENIED_ACCESS: MappedAccessResult = {
  canView: false,
  canEdit: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
  canEditSchema: false,
  accessLevel: null,
  matchedAccessIds: [],
};

export function capabilitiesFromAccessLevel(
  level: SchemaAccessLevel | null,
  matchedAccessIds: string[] = [],
): MappedAccessResult {
  if (level === 'admin') {
    return {
      canView: true,
      canEdit: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      // Schema definition /builder is System Administrator only.
      canEditSchema: false,
      accessLevel: 'admin',
      matchedAccessIds,
    };
  }
  if (level === 'contributor') {
    return {
      canView: true,
      canEdit: true,
      canCreate: true,
      canUpdate: true,
      canDelete: false,
      canEditSchema: false,
      accessLevel: 'contributor',
      matchedAccessIds,
    };
  }
  if (level === 'viewer') {
    return {
      canView: true,
      canEdit: false,
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canEditSchema: false,
      accessLevel: 'viewer',
      matchedAccessIds,
    };
  }
  return { ...DENIED_ACCESS, matchedAccessIds };
}

export function accessLevelFromMatchedIds(matchedAccessIds: string[]): SchemaAccessLevel | null {
  if (matchedAccessIds.includes(ACCESS_SCHEMA_DENY_VIEW)) return null;
  const capabilityIds = matchedAccessIds.filter((id) => !NON_CAPABILITY_ACCESS_IDS.has(id));
  if (capabilityIds.includes(ACCESS_SCHEMA_ADMIN)) return 'admin';
  if (capabilityIds.includes(ACCESS_SCHEMA_CONTRIBUTOR)) return 'contributor';
  if (capabilityIds.includes(ACCESS_SCHEMA_VIEWER) || capabilityIds.length > 0) {
    return 'viewer';
  }
  return null;
}

/**
 * Coarse `schema.permissions` AND-combined with mapped access.
 * Empty / missing permissions → no extra restriction.
 * Missing `view` → deny. Missing `edit` → cap instance writes at viewer.
 */
export function applyCoarseSchemaPermissions(
  mapped: MappedAccessResult,
  permissions: string[] | null | undefined,
): MappedAccessResult {
  if (!Array.isArray(permissions) || permissions.length === 0) return mapped;
  const tokens = new Set(
    permissions.map((p) => String(p).trim().toLowerCase()).filter(Boolean),
  );
  if (!tokens.has('view')) {
    return { ...DENIED_ACCESS, matchedAccessIds: mapped.matchedAccessIds };
  }
  if (!tokens.has('edit') && mapped.canView) {
    return capabilitiesFromAccessLevel('viewer', mapped.matchedAccessIds);
  }
  return mapped;
}

/**
 * UI capabilities from BFF `accessLevel`, falling back to coarse `permissions`.
 * Do not re-evaluate mapping allow-lists (they are redacted for non-admins).
 */
export function schemaUiCapabilities(
  schema: { accessLevel?: SchemaAccessLevel | null; permissions?: string[] } | null | undefined,
): MappedAccessResult {
  const level = schema?.accessLevel;
  if (level === 'viewer' || level === 'contributor' || level === 'admin') {
    return applyCoarseSchemaPermissions(capabilitiesFromAccessLevel(level), schema?.permissions);
  }
  const permissions = schema?.permissions;
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return capabilitiesFromAccessLevel('admin');
  }
  const tokens = new Set(permissions.map((p) => String(p).trim().toLowerCase()).filter(Boolean));
  if (!tokens.has('view')) return { ...DENIED_ACCESS };
  if (!tokens.has('edit')) return capabilitiesFromAccessLevel('viewer');
  return capabilitiesFromAccessLevel('admin');
}

function extractRefId(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === 'string' || typeof raw === 'number') {
    const t = String(raw).trim();
    return t || null;
  }
  if (Array.isArray(raw)) {
    // Prefer first element with an id (select/picker often emit arrays)
    for (const entry of raw) {
      const id = extractRefId(entry);
      if (id) return id;
    }
    return null;
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (obj.id != null) {
      const id = String(obj.id).trim();
      return id || null;
    }
    if (obj.value != null) {
      const id = String(obj.value).trim();
      return id || null;
    }
  }
  return null;
}

function extractRefIds(raw: unknown): string[] {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const entry of raw) {
      const id = extractRefId(entry);
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }
  const single = extractRefId(raw);
  return single ? [single] : [];
}

/** Normalize checklist instance rows into access + role id lists. */
export function parseSchemaAccessMappingRow(row: unknown): {
  accessIds: string[];
  roleIds: string[];
  applyToHierarchy: boolean;
} {
  if (!row || typeof row !== 'object') {
    return { accessIds: [], roleIds: [], applyToHierarchy: false };
  }
  const values =
    (row as SchemaAccessMappingRow).values &&
    typeof (row as SchemaAccessMappingRow).values === 'object'
      ? ((row as SchemaAccessMappingRow).values as Record<string, unknown>)
      : (row as Record<string, unknown>);

  return {
    accessIds: extractRefIds(values.schemaAccess ?? values.access),
    roleIds: extractRefIds(values.userRoles ?? values.roles),
    applyToHierarchy: coerceChecklistBoolean(
      values.applyToHierarchy ?? values.apply_to_hierarchy,
    ),
  };
}

function coerceChecklistBoolean(raw: unknown): boolean {
  if (raw === true || raw === 1) return true;
  if (raw === false || raw === 0 || raw == null) return false;
  if (typeof raw === 'string') {
    const t = raw.trim().toLowerCase();
    return t === 'true' || t === '1' || t === 'yes' || t === 'on';
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return coerceChecklistBoolean(raw[0]);
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('value' in obj) return coerceChecklistBoolean(obj.value);
    if ('checked' in obj) return coerceChecklistBoolean(obj.checked);
  }
  return false;
}

export function normalizeSchemaAccessMappings(mappings: unknown): SchemaAccessMappingRow[] {
  if (!Array.isArray(mappings)) return [];
  return mappings.filter((row) => row && typeof row === 'object') as SchemaAccessMappingRow[];
}

export type ResolveMappedAccessOptions = {
  /**
   * user-roles parent → children map from hierarchy forest.
   * Required for rows with `applyToHierarchy`; ignored when absent.
   */
  roleChildrenByParentId?: Map<string, string[]> | null;
  /**
   * user-roles with `addMembersAutomatically: true` (typically one id).
   * Virtually assigned to every authenticated caller for ACL matching.
   */
  automaticMemberRoleIds?: string[] | null;
};

/**
 * Resolve view/edit from role ∩ mapping rows.
 * Empty mappings → deny (agent-like; System Admin bypass is in checkSchemaAccessMappings).
 * When a row has applyToHierarchy, mapped roles include all descendants under those roles
 * (grants and ACCESS_SCHEMA_DENY_VIEW alike) — except when a mapped role is the tenant
 * catch-all (`addMembersAutomatically`): hierarchy is ignored for that row (all users
 * already match via automaticMemberRoleIds).
 * Roles with addMembersAutomatically are treated as held by any logged-in user
 * (no HAS_MEMBER / hierarchy required for that catch-all role).
 * ACCESS_SCHEMA_DENY_VIEW on any matching row wins over grants.
 */
export function resolveMappedAccess(
  mappings: unknown,
  userRoleIds: string[] | null | undefined,
  options?: ResolveMappedAccessOptions,
): MappedAccessResult {
  const rows = normalizeSchemaAccessMappings(mappings);
  if (rows.length === 0) {
    return { ...DENIED_ACCESS };
  }

  const roleSet = new Set(
    (userRoleIds ?? []).map((id) => String(id).trim()).filter(Boolean),
  );
  const automaticMemberRoleIdSet = new Set<string>();
  for (const id of options?.automaticMemberRoleIds ?? []) {
    const t = String(id).trim();
    if (t) {
      roleSet.add(t);
      automaticMemberRoleIdSet.add(t);
    }
  }
  if (roleSet.size === 0) {
    return { ...DENIED_ACCESS };
  }

  const matchedAccessIds: string[] = [];
  const userRoleList = [...roleSet];
  let denied = false;

  for (const row of rows) {
    const { accessIds, roleIds, applyToHierarchy } = parseSchemaAccessMappingRow(row);
    if (roleIds.length === 0) continue;
    // Catch-all role already covers every logged-in user — do not expand hierarchy.
    const mapsCatchAllRole = roleIds.some((id) => automaticMemberRoleIdSet.has(id));
    const intersects = roleIdsIntersectWithOptionalHierarchy({
      userRoleIds: userRoleList,
      mappedRoleIds: roleIds,
      applyToHierarchy: mapsCatchAllRole ? false : applyToHierarchy,
      childrenByParentId: options?.roleChildrenByParentId,
    });
    if (!intersects) continue;

    if (accessIds.includes(ACCESS_SCHEMA_DENY_VIEW)) {
      denied = true;
      matchedAccessIds.push(ACCESS_SCHEMA_DENY_VIEW);
      continue;
    }

    for (const accessId of accessIds) {
      if (NON_CAPABILITY_ACCESS_IDS.has(accessId)) continue;
      matchedAccessIds.push(accessId);
    }
    // Mapping with roles but no access level still grants view
    if (accessIds.length === 0) {
      matchedAccessIds.push(ACCESS_SCHEMA_VIEWER);
    }
  }

  if (denied) {
    return {
      ...DENIED_ACCESS,
      matchedAccessIds: [...new Set(matchedAccessIds)],
    };
  }

  const uniqueIds = [...new Set(matchedAccessIds)].filter(
    (id) => !NON_CAPABILITY_ACCESS_IDS.has(id),
  );
  return capabilitiesFromAccessLevel(accessLevelFromMatchedIds(uniqueIds), uniqueIds);
}

/**
 * Role ids eligible for sticky/discussion audience pickers from Audience mapping rows.
 * Expands descendants when `applyToHierarchy` is set (catch-all role skips expansion).
 */
export function collectAudienceRoleIds(
  mappings: unknown,
  options?: ResolveMappedAccessOptions,
): string[] {
  const rows = normalizeSchemaAccessMappings(mappings);
  if (rows.length === 0) return [];

  const automaticMemberRoleIdSet = new Set<string>();
  for (const id of options?.automaticMemberRoleIds ?? []) {
    const t = String(id).trim();
    if (t) automaticMemberRoleIdSet.add(t);
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const { accessIds, roleIds, applyToHierarchy } = parseSchemaAccessMappingRow(row);
    if (!accessIds.includes(ACCESS_SCHEMA_AUDIENCE) || roleIds.length === 0) continue;
    const mapsCatchAllRole = roleIds.some((id) => automaticMemberRoleIdSet.has(id));
    const effective = !mapsCatchAllRole && applyToHierarchy
      ? expandRoleIdsWithDescendants(roleIds, options?.roleChildrenByParentId)
      : roleIds;
    for (const id of effective) {
      const trimmed = String(id).trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

/**
 * Dashboard / resource tenant scope (applyToAllTenants + relatedTenants).
 * Legacy: both unset → all tenants. Explicit false + empty related → deny (draft-like).
 */
export function isAllowedForTenantScope(
  scope: DashboardTenantScope | null | undefined,
  tenantId: string | null | undefined,
): boolean {
  if (!scope || typeof scope !== 'object') return true;

  if (scope.applyToAllTenants === true) return true;

  const related = scope.relatedTenants;
  const hasRelatedField = Object.prototype.hasOwnProperty.call(scope, 'relatedTenants');
  const hasApplyField = Object.prototype.hasOwnProperty.call(scope, 'applyToAllTenants');

  // Legacy: neither field set → all tenants
  if (!hasApplyField && !hasRelatedField) return true;

  // applyToAllTenants unset but relatedTenants unset → all
  if (scope.applyToAllTenants !== false && (related === undefined || related === null)) {
    return true;
  }

  const allowedIds = extractRefIds(related);
  if (allowedIds.length === 0) return false;

  const tid = typeof tenantId === 'string' ? tenantId.trim() : '';
  if (!tid) return false;
  return allowedIds.includes(tid);
}

export function getDashboardSecurityUi(
  dashboard: { ui?: object | null } | null | undefined,
): {
  applyToAllTenants?: boolean;
  relatedTenants?: unknown;
  schemaAccessMappings?: unknown;
} {
  const ui = dashboard?.ui as Record<string, unknown> | null | undefined;
  if (!ui || typeof ui !== 'object') return {};
  return {
    applyToAllTenants:
      typeof ui.applyToAllTenants === 'boolean' ? ui.applyToAllTenants : undefined,
    relatedTenants: ui.relatedTenants,
    schemaAccessMappings: ui.schemaAccessMappings,
  };
}

export type DashboardAccessContext = {
  user?: User | null;
  userRoleIds?: string[] | null;
  tenantId?: string | null;
  /** When true (tests), ignore DEMO_MODE short-circuit */
  enforce?: boolean;
  roleChildrenByParentId?: Map<string, string[]> | null;
  automaticMemberRoleIds?: string[] | null;
};

export type DashboardAccessResult = {
  canView: boolean;
  canEdit: boolean;
  reason?: string;
};

/**
 * Full dashboard gate: System Admin bypass, then role mappings.
 * Tenant isolation is Genora DB / X-Tenant-Domain for `dashboard-acl` — do not
 * re-check applyToAllTenants / relatedTenants on the merged UI (false+[] was
 * draft-like and 403'd valid role members).
 * Empty / missing schemaAccessMappings → deny for non–System Administrators
 * (role grant is required; unlike schemas which stay open when unmapped).
 */
export function checkDashboardAccess(
  dashboard: { ui?: object | null } | null | undefined,
  ctx: DashboardAccessContext = {},
): DashboardAccessResult {
  const enforce = ctx.enforce ?? !DEMO_MODE;
  if (!enforce) {
    return { canView: true, canEdit: true };
  }

  if (isSystemAdministrator(ctx.user)) {
    return { canView: true, canEdit: true };
  }

  const security = getDashboardSecurityUi(dashboard);

  const rows = normalizeSchemaAccessMappings(security.schemaAccessMappings);
  if (rows.length === 0) {
    return { canView: false, canEdit: false, reason: 'ROLE_REQUIRED' };
  }

  const mapped = resolveMappedAccess(security.schemaAccessMappings, ctx.userRoleIds, {
    roleChildrenByParentId: ctx.roleChildrenByParentId,
    automaticMemberRoleIds: ctx.automaticMemberRoleIds,
  });
  if (!mapped.canView) {
    return { canView: false, canEdit: false, reason: 'ROLE_REQUIRED' };
  }

  return { canView: true, canEdit: mapped.canEdit };
}

/**
 * Schema gate for schemaAccessMappings + coarse `permissions` (AND).
 * Empty mappings → deny for non–System Administrators, unless
 * `visibleToAllUsers` or a platform shell schema grants Viewer
 * (Deny View still wins). Same rule as Genora/BFF data GET.
 */
export function checkSchemaAccessMappings(
  schema:
    | {
        schemaAccessMappings?: unknown;
        permissions?: string[];
        visibleToAllUsers?: boolean;
        id?: string;
      }
    | null
    | undefined,
  ctx: {
    user?: User | null;
    userId?: string | null;
    userRoleIds?: string[] | null;
    enforce?: boolean;
    roleChildrenByParentId?: Map<string, string[]> | null;
    automaticMemberRoleIds?: string[] | null;
  } = {},
): MappedAccessResult & { denied?: boolean } {
  const enforce = ctx.enforce ?? !DEMO_MODE;
  if (!enforce) {
    return {
      ...capabilitiesFromAccessLevel('admin'),
      canEditSchema: true,
      denied: false,
    };
  }
  if (isSystemAdministrator(ctx.user)) {
    return {
      ...capabilitiesFromAccessLevel('admin'),
      canEditSchema: true,
      denied: false,
    };
  }

  let mapped = applyCoarseSchemaPermissions(
    resolveMappedAccess(schema?.schemaAccessMappings, ctx.userRoleIds, {
      roleChildrenByParentId: ctx.roleChildrenByParentId,
      automaticMemberRoleIds: ctx.automaticMemberRoleIds,
    }),
    schema?.permissions,
  );

  const deniedExplicitly = mapped.matchedAccessIds.includes(ACCESS_SCHEMA_DENY_VIEW);
  const hasAuthenticatedIdentity =
    Boolean(typeof ctx.userId === 'string' && ctx.userId.trim()) ||
    Boolean(ctx.user?.id) ||
    (ctx.userRoleIds?.length ?? 0) > 0 ||
    (ctx.automaticMemberRoleIds?.length ?? 0) > 0;

  if (
    !mapped.canView &&
    !deniedExplicitly &&
    hasAuthenticatedIdentity &&
    (schema?.visibleToAllUsers === true ||
      isPlatformSchemaDefinitionReadable(schema?.id))
  ) {
    mapped = applyCoarseSchemaPermissions(
      capabilitiesFromAccessLevel('viewer'),
      schema?.permissions,
    );
  }

  return { ...mapped, denied: !mapped.canView };
}
