/**
 * Access Control Utilities
 * Functions to check user permissions and access rights
 */

import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { isSystemTypeSchema } from '@/gradian-ui/schema-manager/utils/schema-type.util';
import { schemaAllowsProductionCrud } from '@/gradian-ui/schema-manager/utils/system-schema-production-crud.util';
import {
  isSchemaDraftForTenant,
} from '@/gradian-ui/schema-manager/utils/published-for-tenants.util';
import { User } from '@/types';
import { READONLY_SYSTEM_SCHEMAS, USER_CONTENT_SYSTEM_SCHEMAS } from '@/gradian-ui/shared/configs/auth-config';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import {
  checkSchemaAccessMappings,
  schemaUiCapabilities,
} from '@/gradian-ui/shared/utils/schema-access-mappings.util';
import { isSystemAdministratorUser } from '@/gradian-ui/shared/utils/is-system-administrator.util';
import { extractUserRoleIdsFromUser } from '@/gradian-ui/ai/builder/utils/ai-agent-access.util';
import {
  resolveRecordAccess,
  schemaUsesRowLevelSecurity,
  type RecordWithAcl,
} from '@/gradian-ui/shared/utils/record-access.util';

export interface AccessCheckResult {
  hasAccess: boolean;
  reason?: string;
  code?:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'SYSTEM_SCHEMA'
    | 'ROLE_REQUIRED'
    | 'COMPANY_ACCESS'
    | 'VIEW_PERMISSION_REQUIRED'
    | 'RECORD_ACCESS_DENIED';
  requiredRole?: string;
  requiredPermission?: string;
  schemaId?: string;
  dataId?: string;
}

/**
 * Draft schemas are visible only to System Administrators.
 * DEMO_MODE must not open drafts to everyone — that breaks view-as previews
 * and published-for-tenant ACL.
 */
export function canViewDraftSchemaForTenant(user: User | null | undefined): boolean {
  return canAccessSystemAdminRoute(user ?? null);
}

/**
 * Whether a schema should appear in app list / sidebar for the current user + tenant.
 * Caller still applies showInNavigation / inactive / tenant sync filters.
 * `visibleToAllUsers` grants navigation view the same way as data GET / page ACL.
 *
 * Prefer BFF `accessLevel` only when present — under view-as the catalog must be
 * refetched with a subject-specific query key so DEMO admin accessLevel is not reused.
 * `ignoreAccessLevel` re-checks mappings when they are still present (stale actor
 * accessLevel safety). When mappings were redacted, keep trusting BFF accessLevel
 * so subject-scoped catalog rows stay visible.
 */
export function isSchemaVisibleInNavigation(
  schema: FormSchema | Record<string, unknown> | null | undefined,
  tenantId: string | null | undefined,
  user: User | null | undefined,
  userRoleIds?: string[] | null,
  options?: {
    automaticMemberRoleIds?: string[] | null;
    /** When true, ignore stale accessLevel and re-check mappings (view-as safety). */
    ignoreAccessLevel?: boolean;
  },
): boolean {
  if (!schema) return false;
  if (isSchemaDraftForTenant(schema as FormSchema, tenantId) && !canViewDraftSchemaForTenant(user)) {
    return false;
  }
  const record = schema as FormSchema & {
    accessLevel?: string;
    schemaAccessMappings?: unknown;
  };
  const hasBffAccessLevel =
    record.accessLevel === 'viewer' ||
    record.accessLevel === 'contributor' ||
    record.accessLevel === 'admin';
  const mappingsPresent =
    Array.isArray(record.schemaAccessMappings) && record.schemaAccessMappings.length > 0;
  // Trust BFF `accessLevel` after mappings are redacted; re-evaluating empty
  // mappings would hide every catalog row for non-admins. Under view-as,
  // only ignore accessLevel when mappings are still present to re-check.
  if (hasBffAccessLevel && !(options?.ignoreAccessLevel && mappingsPresent)) {
    return schemaUiCapabilities(record).canView;
  }
  const roleIds = userRoleIds ?? extractUserRoleIdsFromUser(user);
  const mapped = checkSchemaAccessMappings(schema as { schemaAccessMappings?: unknown }, {
    user: user ?? null,
    userRoleIds: roleIds,
    // Navigation must honor role mappings even when DEMO_MODE is on (view-as).
    enforce: true,
    automaticMemberRoleIds: options?.automaticMemberRoleIds,
  });
  return mapped.canView;
}

/**
 * Entity page shell ACL: deny when role mappings are enforced and access failed.
 * Live mode and view-as both set `enforceRoleMappings`; plain DEMO does not.
 */
export function shouldDenySchemaPageAccess(
  enforceRoleMappings: boolean,
  hasAccess: boolean,
): boolean {
  return Boolean(enforceRoleMappings && !hasAccess);
}

/**
 * Check if user has access to a schema.
 * Draft (unpublished for tenant) schemas require System Administrator.
 * System-type schemas are allowed when role mappings grant view (not System-Admin-only).
 * Empty `schemaAccessMappings` deny for non–System Administrators.
 * Coarse `schema.permissions` AND role mappings.
 */
export function checkSchemaAccess(
  schema: FormSchema,
  user?: User | null,
  tenantId?: string | null,
  options?: {
    userRoleIds?: string[] | null;
    enforceRoleMappings?: boolean;
    roleChildrenByParentId?: Map<string, string[]> | null;
    automaticMemberRoleIds?: string[] | null;
  },
): AccessCheckResult {
  if (
    isSchemaDraftForTenant(schema, tenantId) &&
    !canViewDraftSchemaForTenant(user ?? null)
  ) {
    return {
      hasAccess: false,
      reason: 'This schema is not published for this tenant and is only available to System Administrators.',
      code: 'ROLE_REQUIRED',
      requiredRole: 'System Administrator',
      schemaId: schema.id,
    };
  }

  const roleIds = options?.userRoleIds ?? extractUserRoleIdsFromUser(user);
  const mapped = checkSchemaAccessMappings(schema, {
    user: user ?? null,
    userId: user?.id,
    userRoleIds: roleIds,
    enforce: options?.enforceRoleMappings,
    roleChildrenByParentId: options?.roleChildrenByParentId,
    automaticMemberRoleIds: options?.automaticMemberRoleIds,
  });
  if (mapped.denied || !mapped.canView) {
    return {
      hasAccess: false,
      reason: 'ACCESS_DENIED_SCHEMA_ROLE_VIEW',
      code: 'ROLE_REQUIRED',
      requiredRole: 'Mapped schema role',
      schemaId: schema.id,
    };
  }

  return {
    hasAccess: true,
    schemaId: schema.id,
  };
}

/**
 * Check if user can access routes that require System Administrator.
 * Prefers verified JWT `is_admin` mapped to `user.isAdmin`, then entityType id/label.
 * UI-only callers are not authoritative — BFF must set `isAdmin` from a verified token.
 */
export function canAccessSystemAdminRoute(user: User | null): boolean {
  return isSystemAdministratorUser(user);
}

/**
 * Manage AI agents, edit catalog rows, and browse admin prompt history.
 * Available in demo mode, to System Administrators, or users with AI_AGENT_MANAGER feature.
 */
export function canAccessAiAgentManagement(
  user: User | null,
  options?: { enabledFeatureIds?: Iterable<string> | null },
): boolean {
  if (DEMO_MODE) return true;
  if (canAccessSystemAdminRoute(user)) return true;
  if (options?.enabledFeatureIds) {
    for (const id of options.enabledFeatureIds) {
      if (id === 'AI_AGENT_MANAGER') return true;
    }
  }
  return false;
}

/**
 * Open the prompt preview drawer (user prompt, request params).
 * Same gate as {@link canAccessAiAgentManagement}.
 */
export function canAccessAiBuilderPromptPreview(user: User | null): boolean {
  return canAccessAiAgentManagement(user);
}

/**
 * View assembled system prompt inside prompt preview.
 * Demo mode or System Administrators only (proprietary agent instructions).
 */
export function canViewAiBuilderSystemPrompt(user: User | null): boolean {
  if (DEMO_MODE) return true;
  return canAccessSystemAdminRoute(user);
}

/**
 * True for schemas that are read-only through the UI (e.g. `system-features`).
 * These can only be modified by editing the underlying JSON / source files;
 * the API rejects POST/PUT/PATCH/DELETE for them in any mode, even for users
 * with the System Administrator role.
 */
export function isReadOnlySystemSchema(
  schemaId: string | null | undefined,
  readOnlySystemSchemas: string[] = READONLY_SYSTEM_SCHEMAS
): boolean {
  if (!schemaId) return false;
  return readOnlySystemSchemas.includes(schemaId);
}

/**
 * True when a System Administrator may mutate a system schema in production.
 */
export function canSystemAdminCrudSystemSchemaInProduction(
  schema: FormSchema | null | undefined,
  user?: User | null,
): boolean {
  if (!schema || !isSystemTypeSchema(schema)) return false;
  if (isReadOnlySystemSchema(schema.id)) return false;
  return schemaAllowsProductionCrud(schema) && canAccessSystemAdminRoute(user ?? null);
}

/**
 * True when list/detail/print pages should render with view-only permissions
 * (no add/edit/delete affordances).
 */
export function isSystemSchemaViewOnly(schema: FormSchema, user?: User | null): boolean {
  if (isReadOnlySystemSchema(schema.id)) {
    return true;
  }
  if (USER_CONTENT_SYSTEM_SCHEMAS.includes(schema.id)) {
    return false;
  }
  if (DEMO_MODE || !isSystemTypeSchema(schema)) {
    return false;
  }
  return !canSystemAdminCrudSystemSchemaInProduction(schema, user);
}

export function getPageSchemaIdFromPathname(pathname: string | null): string | null {
  if (!pathname) return null;
  const match = pathname.match(/^\/page\/([^/]+)/);
  return match?.[1] ?? null;
}

/** Schema id from `/page/[schema-id]` or `/render/print/[schema-id]` routes. */
export function getSchemaIdFromProtectedPathname(pathname: string | null): string | null {
  if (!pathname) return null;
  const pageMatch = pathname.match(/^\/page\/([^/]+)/);
  if (pageMatch?.[1]) return pageMatch[1];
  const printMatch = pathname.match(/^\/render\/print\/([^/]+)/);
  if (printMatch?.[1]) return printMatch[1];
  return null;
}

/**
 * Check if the current pathname is a system-admin-only route.
 * Uses prefix match: pathname must equal or start with a route in SYSTEM_ADMIN_ROUTES.
 */
export function isSystemAdminRoute(
  pathname: string | null,
  systemAdminRoutes: string[]
): boolean {
  if (!pathname) return false;
  return systemAdminRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

/**
 * Check if user has access to a specific data record
 */
export async function checkDataAccess(
  schema: FormSchema,
  dataId: string,
  user?: User | null,
  tenantId?: string | null,
  options?: {
    userRoleIds?: string[] | null;
    enforceRoleMappings?: boolean;
    roleChildrenByParentId?: Map<string, string[]> | null;
    automaticMemberRoleIds?: string[] | null;
    /**
     * Loads the upstream row when the schema uses row-level security.
     * Server pages pass this; tests substitute a mock. Omitted loader fails closed.
     */
    loadRecord?: (input: { schema: FormSchema; dataId: string }) => Promise<unknown>;
  },
): Promise<AccessCheckResult> {
  const schemaAccess = checkSchemaAccess(schema, user, tenantId, options);
  if (!schemaAccess.hasAccess) {
    return schemaAccess;
  }

  if (!schemaUsesRowLevelSecurity(schema)) {
    return {
      hasAccess: true,
      schemaId: schema.id,
      dataId: dataId,
    };
  }

  const denied: AccessCheckResult = {
    hasAccess: false,
    reason: "You don't have permission to access this record.",
    code: 'RECORD_ACCESS_DENIED',
    schemaId: schema.id,
    dataId,
  };

  if (!user?.id) {
    return denied;
  }

  const loadRecord = options?.loadRecord;
  if (!loadRecord) {
    return denied;
  }

  let record: unknown;
  try {
    record = await loadRecord({ schema, dataId });
  } catch {
    return denied;
  }

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return denied;
  }

  const access = resolveRecordAccess({
    record: record as RecordWithAcl,
    user,
  });
  if (!access.canView) {
    return denied;
  }

  return {
    hasAccess: true,
    schemaId: schema.id,
    dataId: dataId,
  };
}
