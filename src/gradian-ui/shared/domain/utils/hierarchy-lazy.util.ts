import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { isEntityDeleted } from '@/gradian-ui/shared/domain/utils/entity-deleted.util';

export type HierarchyLazyScope = 'roots' | 'children' | 'forest' | 'leaves';

export interface HierarchyLazyQuery {
  scope?: HierarchyLazyScope;
  parentId?: string | null;
  includeDeleted?: boolean;
  includeHasChildren?: boolean;
  page?: number;
  limit?: number;
}

export interface HierarchyLazyNode extends Record<string, unknown> {
  id: string;
  hasChildren?: boolean;
}

export interface HierarchyLazyResult {
  scope: HierarchyLazyScope;
  parentId: string | null;
  nodes: HierarchyLazyNode[];
  meta: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasMore: boolean;
  };
}

function normalizeId(input: unknown): string {
  return String(input ?? '').trim();
}

/** Numeric-aware `code` sort so roots start at 11 and siblings stay code-ordered. */
function compareRowsByCode(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): number {
  const ca = a?.code == null ? '' : String(a.code).trim();
  const cb = b?.code == null ? '' : String(b.code).trim();
  return ca.localeCompare(cb, undefined, { numeric: true, sensitivity: 'base' });
}

function shouldIncludeRow(
  row: Record<string, unknown>,
  includeDeleted: boolean,
): boolean {
  if (includeDeleted) return true;
  return !isEntityDeleted(row);
}

function buildParentChildIndex(
  schemaData: Array<Record<string, unknown>>,
  includeDeleted: boolean,
): {
  rowById: Map<string, Record<string, unknown>>;
  childrenByParentId: Map<string, string[]>;
} {
  const rowById = new Map<string, Record<string, unknown>>();
  const childrenByParentId = new Map<string, string[]>();

  for (const raw of schemaData) {
    const row = (raw ?? {}) as Record<string, unknown>;
    const id = normalizeId(row.id);
    if (!id) continue;
    if (!shouldIncludeRow(row, includeDeleted)) continue;
    rowById.set(id, row);
  }

  for (const [id, row] of rowById) {
    const parentId = getParentIdFromEntity(row);
    if (!parentId || parentId === id) continue;
    const pid = normalizeId(parentId);
    if (!pid || !rowById.has(pid)) continue;
    const arr = childrenByParentId.get(pid) ?? [];
    arr.push(id);
    childrenByParentId.set(pid, arr);
  }

  return { rowById, childrenByParentId };
}

function computeHasChildrenMap(
  childrenByParentId: Map<string, string[]>,
): Map<string, boolean> {
  const map = new Map<string, boolean>();
  for (const [parentId, childIds] of childrenByParentId) {
    map.set(parentId, childIds.length > 0);
  }
  return map;
}

function paginate<T>(
  items: T[],
  page: number,
  limit: number,
): { slice: T[]; meta: HierarchyLazyResult['meta'] } {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeLimit));
  const start = (safePage - 1) * safeLimit;
  const slice = items.slice(start, start + safeLimit);
  return {
    slice,
    meta: {
      page: safePage,
      limit: safeLimit,
      totalItems,
      totalPages,
      hasMore: safePage < totalPages,
    },
  };
}

function attachHasChildren(
  nodes: Array<Record<string, unknown>>,
  hasChildrenMap: Map<string, boolean>,
  includeHasChildren: boolean,
): HierarchyLazyNode[] {
  return nodes.map((row) => {
    const id = normalizeId(row.id);
    const out: HierarchyLazyNode = { ...row, id };
    if (includeHasChildren) {
      out.hasChildren = hasChildrenMap.get(id) ?? false;
    }
    return out;
  });
}

/**
 * Collect hierarchy nodes for lazy loading: roots, direct children, full forest, or leaves.
 * `leaves` = nodes with no children (Kanban / last-layer work items).
 */
export function collectHierarchyLazyLevel(params: {
  schemaId: string;
  query: HierarchyLazyQuery;
  getSchemaData: (schemaId: string) => Array<Record<string, unknown>>;
}): HierarchyLazyResult {
  const includeDeleted = Boolean(params.query.includeDeleted);
  const includeHasChildren = params.query.includeHasChildren !== false;
  const page = params.query.page ?? 1;
  const limit = params.query.limit ?? 1000;

  let scope: HierarchyLazyScope = params.query.scope ?? 'roots';
  let parentId: string | null = null;

  if (params.query.parentId != null && String(params.query.parentId).trim()) {
    scope = 'children';
    parentId = normalizeId(params.query.parentId);
  } else if (scope === 'children') {
    scope = 'roots';
  }

  const schemaData = params.getSchemaData(params.schemaId) ?? [];
  const { rowById, childrenByParentId } = buildParentChildIndex(
    schemaData,
    includeDeleted,
  );
  const hasChildrenMap = computeHasChildrenMap(childrenByParentId);

  let matched: Array<Record<string, unknown>> = [];

  if (scope === 'forest') {
    matched = [...rowById.values()];
  } else if (scope === 'leaves') {
    matched = [...rowById.values()].filter((row) => {
      const id = normalizeId(row.id);
      return !(hasChildrenMap.get(id) ?? false);
    });
  } else if (scope === 'roots') {
    matched = [...rowById.values()].filter((row) => {
      const pid = getParentIdFromEntity(row);
      return !pid || !rowById.has(normalizeId(pid));
    });
  } else if (scope === 'children' && parentId) {
    const childIds = childrenByParentId.get(parentId) ?? [];
    matched = childIds
      .map((id) => rowById.get(id))
      .filter((row): row is Record<string, unknown> => Boolean(row));
  }

  matched.sort(compareRowsByCode);

  const { slice, meta } = paginate(matched, page, limit);
  const nodes = attachHasChildren(slice, hasChildrenMap, includeHasChildren);

  return {
    scope,
    parentId: scope === 'children' ? parentId : null,
    nodes,
    meta,
  };
}
