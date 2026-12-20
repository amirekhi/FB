import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { isEntityDeleted } from '@/gradian-ui/shared/domain/utils/entity-deleted.util';

export type HierarchyRecursiveType = 'all' | 'upward' | 'downward';

export interface CollectHierarchyNodesParams {
  schemaId: string;
  anchorId: string;
  recursiveType?: HierarchyRecursiveType;
  includeDeleted?: boolean;
  getSchemaData: (schemaId: string) => Array<Record<string, unknown>>;
}

export interface CollectedHierarchyNodesResult {
  schemaId: string;
  anchorId: string;
  recursiveType: HierarchyRecursiveType;
  nodes: Array<Record<string, unknown>>;
}

function normalizeId(input: unknown): string {
  return String(input ?? '').trim();
}

function shouldIncludeRow(row: Record<string, unknown>, includeDeleted: boolean): boolean {
  if (includeDeleted) return true;
  return !isEntityDeleted(row);
}

/**
 * Collect a closure of nodes around an anchor in a schema that uses `allowHierarchicalParent`.
 * Hierarchy is defined by the entity's `parent` field only (string or picker-style option array).
 *
 * - upward: anchor + all ancestors
 * - downward: anchor + all descendants
 * - all: union of upward + downward
 *
 * Always includes the anchor (if present in data).
 */
export function collectHierarchyNodes(params: CollectHierarchyNodesParams): CollectedHierarchyNodesResult {
  const recursiveType: HierarchyRecursiveType = params.recursiveType ?? 'all';
  const includeDeleted = Boolean(params.includeDeleted);

  const anchorId = normalizeId(params.anchorId);
  if (!anchorId) {
    return {
      schemaId: params.schemaId,
      anchorId: '',
      recursiveType,
      nodes: [],
    };
  }

  const schemaData = params.getSchemaData(params.schemaId) ?? [];

  const rowById = new Map<string, Record<string, unknown>>();
  const parentIdById = new Map<string, string | null>();
  const childrenByParentId = new Map<string, string[]>();

  for (const raw of schemaData) {
    const row = (raw ?? {}) as Record<string, unknown>;
    const id = normalizeId(row.id);
    if (!id) continue;
    rowById.set(id, row);
  }

  for (const [id, row] of rowById) {
    const parentId = getParentIdFromEntity(row as any);
    parentIdById.set(id, parentId ? normalizeId(parentId) : null);

    if (parentId) {
      const pid = normalizeId(parentId);
      if (!pid) continue;
      const arr = childrenByParentId.get(pid) ?? [];
      arr.push(id);
      childrenByParentId.set(pid, arr);
    }
  }

  const anchor = rowById.get(anchorId);
  if (!anchor) {
    return {
      schemaId: params.schemaId,
      anchorId,
      recursiveType,
      nodes: [],
    };
  }

  const collectedIds = new Set<string>();
  const pushIfIncluded = (id: string) => {
    const row = rowById.get(id);
    if (!row) return;
    if (!shouldIncludeRow(row, includeDeleted)) return;
    collectedIds.add(id);
  };

  // Always include anchor (unless excluded by includeDeleted)
  pushIfIncluded(anchorId);

  if (recursiveType === 'upward' || recursiveType === 'all') {
    const visited = new Set<string>();
    let currentId: string | null = anchorId;
    while (currentId) {
      if (visited.has(currentId)) break;
      visited.add(currentId);

      const parentId: string | null = parentIdById.get(currentId) ?? null;
      if (!parentId) break;
      pushIfIncluded(parentId);
      currentId = parentId;
    }
  }

  if (recursiveType === 'downward' || recursiveType === 'all') {
    const queue: string[] = [anchorId];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const currentId = queue.shift();
      if (!currentId) continue;
      if (visited.has(currentId)) continue;
      visited.add(currentId);

      const childIds = childrenByParentId.get(currentId) ?? [];
      for (const childId of childIds) {
        pushIfIncluded(childId);
        queue.push(childId);
      }
    }
  }

  const nodes = [...collectedIds]
    .map((id) => rowById.get(id))
    .filter((row): row is Record<string, unknown> => Boolean(row));

  return {
    schemaId: params.schemaId,
    anchorId,
    recursiveType,
    nodes,
  };
}

