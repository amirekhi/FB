import { normalizeOptionArray, normalizeOptionId } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';

export interface HierarchyNode {
  id: string;
  entity: any;
  parentId?: string | null;
  children: HierarchyNode[];
}

/**
 * Extract parentId from an entity's `parent` field (picker shape or plain id),
 * falling back to `parentId` when bulk-AI / APIs mirror the link there.
 */
export const getParentIdFromEntity = (entity: any): string | null => {
  if (!entity) return null;

  const fromValue = (raw: unknown): string | null => {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'string' || typeof raw === 'number') {
      return normalizeOptionId(raw) ?? null;
    }
    const arr = normalizeOptionArray(raw);
    if (!arr.length) return null;
    const first = arr[0];
    if (!first) return null;
    if (typeof first === 'string' || typeof first === 'number') {
      return String(first);
    }
    if ((first as { id?: unknown }).id != null) {
      return String((first as { id: unknown }).id);
    }
    return null;
  };

  return fromValue(entity.parent) ?? fromValue(entity.parentId);
};

/** Numeric-aware code compare so CoA roots start at 11, then 12, 21… and children sort by code too. */
export function compareEntitiesByCode(a: unknown, b: unknown): number {
  const codeOf = (row: unknown): string => {
    if (!row || typeof row !== 'object') return '';
    const raw = (row as { code?: unknown }).code;
    return raw == null ? '' : String(raw).trim();
  };
  return codeOf(a).localeCompare(codeOf(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Build a parent/child hierarchy from a flat list of entities.
 * Items whose parent is not present in the list are treated as roots.
 * Roots and each sibling list are sorted by `code` (numeric-aware).
 */
export const buildHierarchyTree = (
  items: any[]
): { roots: HierarchyNode[]; nodeMap: Map<string, HierarchyNode> } => {
  const nodeMap = new Map<string, HierarchyNode>();

  // First pass – create nodes
  for (const entity of items || []) {
    const id = entity?.id ? String(entity.id) : null;
    if (!id) continue;

    if (!nodeMap.has(id)) {
      nodeMap.set(id, {
        id,
        entity,
        parentId: null,
        children: [],
      });
    } else {
      // Merge entity into existing node if already created as a child
      const existing = nodeMap.get(id)!;
      existing.entity = entity;
    }
  }

  // Second pass – wire up parent/child relationships
  for (const node of nodeMap.values()) {
    const parentId = getParentIdFromEntity(node.entity);
    if (parentId && parentId !== node.id && nodeMap.has(parentId)) {
      node.parentId = parentId;
      const parentNode = nodeMap.get(parentId)!;
      if (!parentNode.children.some((child) => child.id === node.id)) {
        parentNode.children.push(node);
      }
    }
  }

  // Detect and avoid simple cycles by breaking parent links that create cycles
  const visited = new Set<string>();
  const inStack = new Set<string>();

  const dfsDetectCycle = (node: HierarchyNode) => {
    if (inStack.has(node.id)) {
      // Break cycle by removing parent
      node.parentId = null;
      return;
    }
    if (visited.has(node.id)) return;

    visited.add(node.id);
    inStack.add(node.id);
    for (const child of node.children) {
      dfsDetectCycle(child);
    }
    inStack.delete(node.id);
  };

  for (const node of nodeMap.values()) {
    dfsDetectCycle(node);
  }

  // Roots are nodes without a valid parentId
  const roots: HierarchyNode[] = [];
  for (const node of nodeMap.values()) {
    if (!node.parentId || !nodeMap.has(node.parentId)) {
      roots.push(node);
    }
  }

  const byCode = (left: HierarchyNode, right: HierarchyNode) =>
    compareEntitiesByCode(left.entity, right.entity);
  roots.sort(byCode);
  for (const node of nodeMap.values()) {
    if (node.children.length > 1) {
      node.children.sort(byCode);
    }
  }

  return { roots, nodeMap };
};

/**
 * Get all ancestor IDs (from closest parent up to the root) for a given node ID.
 */
export const getAncestorIds = (nodeMap: Map<string, HierarchyNode>, nodeId: string): string[] => {
  const ancestors: string[] = [];
  const visited = new Set<string>();

  let currentId: string | null = nodeId;

  while (currentId) {
    if (visited.has(currentId)) {
      // Safety guard against cycles
      break;
    }
    visited.add(currentId);

    const node = nodeMap.get(currentId);
    if (!node || !node.parentId) break;

    ancestors.push(node.parentId);
    currentId = node.parentId;
  }

  return ancestors;
};

/**
 * Check if a node or any of its descendants (recursive) are in the matched set.
 * This is used to determine if a node should be visible in search results.
 */
export const hasMatchingDescendant = (
  node: HierarchyNode,
  matchedIds: Set<string>,
  visited: Set<string> = new Set()
): boolean => {
  // Avoid infinite loops in case of cycles
  if (visited.has(node.id)) {
    return false;
  }
  visited.add(node.id);

  // If this node matches, return true
  if (matchedIds.has(node.id)) {
    return true;
  }

  // Recursively check all children
  for (const child of node.children) {
    if (hasMatchingDescendant(child, matchedIds, visited)) {
      return true;
    }
  }

  return false;
};

/**
 * Filter a hierarchy tree to only include nodes that match or have matching descendants.
 * Returns a new filtered tree structure.
 */
export const filterHierarchyTree = (
  nodes: HierarchyNode[],
  matchedIds: Set<string>
): HierarchyNode[] => {
  if (matchedIds.size === 0) {
    return nodes;
  }

  const filterNode = (node: HierarchyNode): HierarchyNode | null => {
    // Check if this node or any descendant matches
    if (!hasMatchingDescendant(node, matchedIds)) {
      return null;
    }

    // Recursively filter children
    const filteredChildren = node.children
      .map(filterNode)
      .filter((child): child is HierarchyNode => child !== null);

    // Return a new node with filtered children
    return {
      ...node,
      children: filteredChildren,
    };
  };

  return nodes.map(filterNode).filter((node): node is HierarchyNode => node !== null);
};

/** Flattened row for nested table / tree grids. */
export interface VisibleHierarchyRow<T = any> {
  id: string;
  entity: T;
  depth: number;
  hasChildren: boolean;
  /**
   * For each ancestor level `0..depth-1`, whether a vertical guide should
   * continue through this row (sibling exists after the ancestor branch).
   */
  ancestorContinues: boolean[];
  /** True when this node is the last sibling under its parent. */
  isLastSibling: boolean;
}

export type HierarchyHasChildrenFn = (id: string, node: HierarchyNode) => boolean;

/**
 * Visible rows given expand state (collapsed parents hide descendants).
 * Same expand semantics as HierarchyView / Gantt.
 * Optional `hasChildrenFn` supports lazy trees where parents advertise children
 * before child rows are loaded (`hasChildren: true`, `children: []`).
 */
export function flattenVisibleHierarchyRows<T = any>(
  roots: HierarchyNode[],
  expandedIds: Set<string>,
  hasChildrenFn?: HierarchyHasChildrenFn,
): VisibleHierarchyRow<T>[] {
  const out: VisibleHierarchyRow<T>[] = [];
  const walk = (
    nodes: HierarchyNode[],
    depth: number,
    ancestorContinues: boolean[],
  ) => {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!;
      const hasChildren = hasChildrenFn
        ? hasChildrenFn(node.id, node)
        : node.children.length > 0;
      const isLastSibling = i === nodes.length - 1;
      out.push({
        id: node.id,
        entity: node.entity as T,
        depth,
        hasChildren,
        ancestorContinues: [...ancestorContinues],
        isLastSibling,
      });
      if (hasChildren && expandedIds.has(node.id) && node.children.length > 0) {
        walk(node.children, depth + 1, [...ancestorContinues, !isLastSibling]);
      }
    }
  };
  walk(roots, 0, []);
  return out;
}

/** Ids of nodes that have at least one child (expandable). */
export function collectExpandableHierarchyIds(
  roots: HierarchyNode[],
  hasChildrenFn?: HierarchyHasChildrenFn,
): string[] {
  const ids: string[] = [];
  const walk = (nodes: HierarchyNode[]) => {
    for (const node of nodes) {
      const hasChildren = hasChildrenFn
        ? hasChildrenFn(node.id, node)
        : node.children.length > 0;
      if (hasChildren) {
        ids.push(node.id);
        if (node.children.length > 0) walk(node.children);
      }
    }
  };
  walk(roots);
  return ids;
}

/** This node’s loaded descendants (not including self). */
export function collectHierarchyDescendantIds(node: HierarchyNode): string[] {
  const ids: string[] = [];
  const walk = (n: HierarchyNode) => {
    for (const child of n.children) {
      ids.push(child.id);
      walk(child);
    }
  };
  walk(node);
  return ids;
}

/**
 * Leaf entities only (no children in the current set).
 * Used by Kanban on hierarchical schemas so only last-layer work items appear.
 */
export function collectLeafEntities<T = any>(items: T[]): T[] {
  const { nodeMap } = buildHierarchyTree(items as any[]);
  const leaves: T[] = [];
  for (const node of nodeMap.values()) {
    if (node.children.length === 0) {
      leaves.push(node.entity as T);
    }
  }
  return leaves;
}


