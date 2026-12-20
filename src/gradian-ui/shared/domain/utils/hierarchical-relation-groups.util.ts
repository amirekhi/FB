import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { collectHierarchyLazyLevel } from '@/gradian-ui/shared/domain/utils/hierarchy-lazy.util';
import { MAX_LIMIT } from '@/gradian-ui/shared/utils/pagination-utils';

export const RELATION_TYPE_HIERARCHICAL_PARENT = 'HIERARCHICAL_PARENT';
export const RELATION_TYPE_HIERARCHICAL_CHILD = 'HIERARCHICAL_CHILD';

type GroupedMapEntry = {
  schema: string;
  direction: 'source' | 'target';
  relation_type: string;
  fieldId?: string;
  entityIds: Set<string>;
  relationIdByEntityId: Map<string, string>;
  sortOrderByEntityId?: Map<string, number>;
};

function normalizeId(input: unknown): string {
  return String(input ?? '').trim();
}

function addEntityToGroup(
  groupedMap: Map<string, GroupedMapEntry>,
  params: {
    schemaId: string;
    entityId: string;
    direction: 'source' | 'target';
    relationTypeId: string;
    fieldId: string;
  },
) {
  const { schemaId, entityId, direction, relationTypeId, fieldId } = params;
  const groupKey = `${schemaId}-${direction}-${relationTypeId}-${fieldId}`;
  if (!groupedMap.has(groupKey)) {
    groupedMap.set(groupKey, {
      schema: schemaId,
      direction,
      relation_type: relationTypeId,
      fieldId,
      entityIds: new Set(),
      relationIdByEntityId: new Map(),
      // Match edge-based all-relations groups; route reads this without optional chaining.
      sortOrderByEntityId: new Map(),
    });
  }
  const group = groupedMap.get(groupKey)!;
  group.entityIds.add(entityId);
  if (!group.relationIdByEntityId.has(entityId)) {
    group.relationIdByEntityId.set(
      entityId,
      `hier:${relationTypeId}:${entityId}`,
    );
  }
}

export function isHierarchicalRelationType(relationTypeId: string): boolean {
  const id = relationTypeId.trim();
  return (
    id === RELATION_TYPE_HIERARCHICAL_PARENT ||
    id === RELATION_TYPE_HIERARCHICAL_CHILD
  );
}

/**
 * One-level parent + direct children for an anchor entity (lazy hierarchy semantics).
 */
export function collectHierarchicalRelationEntities(params: {
  schemaId: string;
  anchorEntityId: string;
  allowHierarchicalParent?: boolean;
  getSchemaData: (schemaId: string) => Array<Record<string, unknown>>;
  includeDeleted?: boolean;
}): {
  parent: Record<string, unknown> | null;
  children: Array<Record<string, unknown>>;
  /** True when direct children exceed {@link MAX_LIMIT} (same cap as list APIs). */
  childrenHasMore: boolean;
} {
  const {
    schemaId,
    anchorEntityId,
    allowHierarchicalParent,
    getSchemaData,
    includeDeleted,
  } = params;

  if (!allowHierarchicalParent) {
    return { parent: null, children: [], childrenHasMore: false };
  }

  const entityId = normalizeId(anchorEntityId);
  if (!entityId) {
    return { parent: null, children: [], childrenHasMore: false };
  }

  const schemaData = getSchemaData(schemaId) ?? [];
  const anchor = schemaData.find((row) => normalizeId(row.id) === entityId);
  if (!anchor) {
    return { parent: null, children: [], childrenHasMore: false };
  }

  const childrenResult = collectHierarchyLazyLevel({
    schemaId,
    query: {
      parentId: entityId,
      includeDeleted,
      includeHasChildren: false,
      limit: MAX_LIMIT,
    },
    getSchemaData,
  });

  const parentId = getParentIdFromEntity(anchor);
  let parent: Record<string, unknown> | null = null;
  if (parentId) {
    const parentRow = schemaData.find(
      (row) => normalizeId(row.id) === normalizeId(parentId),
    );
    parent = parentRow ?? null;
  }

  return {
    parent,
    children: childrenResult.nodes,
    childrenHasMore: childrenResult.meta.hasMore,
  };
}

/**
 * When schema.allowHierarchicalParent is true, append direct parent/children to the
 * same grouped map used by /api/data/all-relations (parent field on entity, not edges).
 */
export function appendHierarchicalEntitiesToGroupedMap(
  groupedMap: Map<string, GroupedMapEntry>,
  params: {
    schemaId: string;
    anchorEntityIds: string[];
    allowHierarchicalParent?: boolean;
    getSchemaData: (schemaId: string) => Array<Record<string, unknown>>;
    includeDeleted?: boolean;
    /** When set, hierarchy is same-schema only — skip if filtering to another schema. */
    otherSchema?: string | null;
    /** When set to a non-hierarchical type (e.g. HAS_MEMBER), skip hierarchy groups. */
    relationTypeId?: string | null;
  },
): void {
  const {
    schemaId,
    anchorEntityIds,
    allowHierarchicalParent,
    getSchemaData,
    includeDeleted,
    otherSchema,
    relationTypeId,
  } = params;
  if (!allowHierarchicalParent || anchorEntityIds.length !== 1) return;

  const other = otherSchema?.trim() || '';
  if (other && other !== schemaId) return;

  const requestedType = relationTypeId?.trim() || '';
  if (requestedType && !isHierarchicalRelationType(requestedType)) return;

  const entityId = anchorEntityIds[0]?.trim();
  if (!entityId) return;

  const { parent, children } = collectHierarchicalRelationEntities({
    schemaId,
    anchorEntityId: entityId,
    allowHierarchicalParent: true,
    getSchemaData,
    includeDeleted,
  });

  if (parent && normalizeId(parent.id)) {
    if (!requestedType || requestedType === RELATION_TYPE_HIERARCHICAL_PARENT) {
      addEntityToGroup(groupedMap, {
        schemaId,
        entityId: normalizeId(parent.id),
        direction: 'target',
        relationTypeId: RELATION_TYPE_HIERARCHICAL_PARENT,
        fieldId: 'parent',
      });
    }
  }

  for (const child of children) {
    const childId = normalizeId(child.id);
    if (!childId || childId === entityId) continue;
    if (requestedType && requestedType !== RELATION_TYPE_HIERARCHICAL_CHILD) continue;
    addEntityToGroup(groupedMap, {
      schemaId,
      entityId: childId,
      direction: 'source',
      relationTypeId: RELATION_TYPE_HIERARCHICAL_CHILD,
      fieldId: 'parent',
    });
  }
}
