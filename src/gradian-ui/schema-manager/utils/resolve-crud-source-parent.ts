import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { schemaPermissionsInclude } from '@/gradian-ui/shared/utils/schema-permissions';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

export type AllRelationsGroup = {
  schema?: string;
  data?: Array<Record<string, unknown>>;
};

export interface ResolvedCrudSourceParent {
  parentSchemaId: string;
  parentId: string;
  parentEntity: Record<string, unknown>;
}

function extractEntityTitle(entity: Record<string, unknown>): string {
  for (const key of ['title', 'name', 'label'] as const) {
    const resolved = resolveDisplayLabel(entity[key]).trim();
    if (resolved) return resolved;
  }
  const id = entity.id != null ? String(entity.id).trim() : '';
  return id;
}

/**
 * Resolve the parent record for a child entity via sourceSchemaForCrud.
 * GET /api/all-relations/{childSchema}/{childId}/{parentSchema}?direction=both
 */
export function parseCrudSourceParentFromRelations(
  parentSchemaId: string,
  groups: AllRelationsGroup[] | null | undefined,
): ResolvedCrudSourceParent | null {
  if (!Array.isArray(groups)) return null;
  const groupRow = groups.find((g) => g.schema === parentSchemaId);
  const parentEntity = groupRow?.data?.[0];
  if (!parentEntity || typeof parentEntity !== 'object') return null;

  const parentId = parentEntity.id != null ? String(parentEntity.id).trim() : '';
  if (!parentId) return null;

  return {
    parentSchemaId,
    parentId,
    parentEntity: parentEntity as Record<string, unknown>,
  };
}

export type CrudSourceParentSectionAction =
  | { kind: 'open-parent-edit'; parentSchemaId: string; parentId: string }
  | { kind: 'navigate-parent-detail'; parentSchemaId: string; parentId: string }
  | { kind: 'none' };

function parentSchemaAllowsEdit(permissions: string[] | undefined): boolean {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return schemaPermissionsInclude(permissions, 'edit');
}

function parentSchemaAllowsView(permissions: string[] | undefined): boolean {
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return schemaPermissionsInclude(permissions, 'view');
}

export function resolveCrudSourceParentSectionAction(
  resolved: Pick<ResolvedCrudSourceParent, 'parentSchemaId' | 'parentId'> | null,
  parentPermissions: string[] | undefined,
): CrudSourceParentSectionAction {
  if (!resolved) return { kind: 'none' };
  if (parentSchemaAllowsEdit(parentPermissions)) {
    return {
      kind: 'open-parent-edit',
      parentSchemaId: resolved.parentSchemaId,
      parentId: resolved.parentId,
    };
  }
  if (parentSchemaAllowsView(parentPermissions)) {
    return {
      kind: 'navigate-parent-detail',
      parentSchemaId: resolved.parentSchemaId,
      parentId: resolved.parentId,
    };
  }
  return { kind: 'none' };
}

/**
 * Prefer stamped parent ids on the child row; fall back to all-relations lookup
 * for schema-level sourceSchemaForCrud rows that predate stamps.
 */
export async function resolveCrudSourceParent(params: {
  childSchemaId: string;
  childEntityId: string;
  parentSchemaId: string;
  /** When set (row-level stamp), load parent by id instead of walking relations. */
  parentInstanceId?: string | null;
}): Promise<ResolvedCrudSourceParent | null> {
  const childSchemaId = params.childSchemaId?.trim();
  const childEntityId = params.childEntityId?.trim();
  const parentSchemaId = params.parentSchemaId?.trim();
  const parentInstanceId = params.parentInstanceId?.trim();
  if (!parentSchemaId) return null;

  if (parentInstanceId) {
    const detailUrl = `/api/data/${encodeURIComponent(parentSchemaId)}/${encodeURIComponent(parentInstanceId)}`;
    const detailRes = await apiRequest<Record<string, unknown>>(detailUrl);
    if (detailRes.success && detailRes.data && typeof detailRes.data === 'object') {
      const parentEntity = detailRes.data as Record<string, unknown>;
      const parentId =
        parentEntity.id != null ? String(parentEntity.id).trim() : parentInstanceId;
      return {
        parentSchemaId,
        parentId,
        parentEntity,
      };
    }
    // Fall through to relation lookup if direct fetch fails.
  }

  if (!childSchemaId || !childEntityId) return null;

  const url = `/api/all-relations/${encodeURIComponent(childSchemaId)}/${encodeURIComponent(childEntityId)}/${encodeURIComponent(parentSchemaId)}?direction=both`;
  const res = await apiRequest<AllRelationsGroup[]>(url);
  if (!res.success || !Array.isArray(res.data)) return null;

  return parseCrudSourceParentFromRelations(parentSchemaId, res.data);
}

export function getCrudSourceParentDisplayTitle(entity: Record<string, unknown>): string {
  return extractEntityTitle(entity);
}
