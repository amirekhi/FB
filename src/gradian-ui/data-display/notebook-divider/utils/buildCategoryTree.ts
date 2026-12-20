import type { CategoryTreeNode, ParameterItem } from '../types/notebook.types';
import { parameterParentId } from './normalizeParameterItems';
import { resolveLocalizedText } from './resolveLocalizedText';

export interface BuildCategoryTreeResult {
  roots: CategoryTreeNode[];
  byId: Map<string, CategoryTreeNode>;
}

/**
 * Build a category tree from parent references.
 * Missing parents become roots; cycles are broken by treating the looping node as a root.
 */
export function buildCategoryTree(
  items: ParameterItem[],
  locale = 'fa',
): BuildCategoryTreeResult {
  const byId = new Map<string, CategoryTreeNode>();

  for (const item of items) {
    const id = String(item.id ?? '').trim();
    if (!id) continue;
    byId.set(id, {
      ...item,
      id,
      children: [],
      depth: 0,
      pathIds: [id],
    });
  }

  const children = new Map<string, string[]>();
  const roots: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const hasCycleTo = (startId: string, parentId: string): boolean => {
    let cur: string | undefined = parentId;
    const seen = new Set<string>([startId]);
    while (cur) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      const node = byId.get(cur);
      if (!node) break;
      cur = parameterParentId(node) || undefined;
      if (cur && !byId.has(cur)) break;
    }
    return false;
  };

  for (const node of byId.values()) {
    const parentId = parameterParentId(node);
    if (parentId && byId.has(parentId) && !hasCycleTo(node.id, parentId)) {
      const list = children.get(parentId) ?? [];
      list.push(node.id);
      children.set(parentId, list);
    } else {
      roots.push(node.id);
    }
  }

  const sortIds = (ids: string[]) =>
    ids.sort((a, b) => {
      const la = resolveLocalizedText(byId.get(a)?.label, locale);
      const lb = resolveLocalizedText(byId.get(b)?.label, locale);
      return la.localeCompare(lb, locale);
    });

  sortIds(roots);
  for (const [, kids] of children) sortIds(kids);

  const attach = (id: string, depth: number, pathIds: string[]): CategoryTreeNode | null => {
    if (visiting.has(id)) return null;
    const node = byId.get(id);
    if (!node) return null;
    if (visited.has(id) && node.children.length > 0) return node;

    visiting.add(id);
    node.depth = depth;
    node.pathIds = pathIds;
    node.children = [];
    for (const childId of children.get(id) ?? []) {
      const child = attach(childId, depth + 1, [...pathIds, childId]);
      if (child) node.children.push(child);
    }
    visiting.delete(id);
    visited.add(id);
    return node;
  };

  const rootNodes = roots
    .map((id) => attach(id, 0, [id]))
    .filter((n): n is CategoryTreeNode => Boolean(n));

  return { roots: rootNodes, byId };
}

export function getCategoryPathIds(
  byId: Map<string, CategoryTreeNode>,
  categoryId: string | undefined,
): string[] {
  if (!categoryId) return [];
  return byId.get(categoryId)?.pathIds ?? [categoryId];
}

export function collectDescendantIds(
  byId: Map<string, CategoryTreeNode>,
  categoryId: string,
): string[] {
  const root = byId.get(categoryId);
  if (!root) return [categoryId];
  const out: string[] = [];
  const walk = (node: CategoryTreeNode) => {
    out.push(node.id);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return out;
}

export function flattenCategoryTree(roots: CategoryTreeNode[]): CategoryTreeNode[] {
  const out: CategoryTreeNode[] = [];
  const walk = (nodes: CategoryTreeNode[]) => {
    for (const n of nodes) {
      out.push(n);
      if (n.children.length) walk(n.children);
    }
  };
  walk(roots);
  return out;
}
