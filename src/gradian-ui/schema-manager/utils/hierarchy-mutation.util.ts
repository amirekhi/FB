import {
  buildHierarchyTree,
  getParentIdFromEntity,
} from '@/gradian-ui/schema-manager/utils/hierarchy-utils';

export type HierarchyMutation =
  | {
      type: 'upsert';
      entities: any[];
      /** Expand this parent after insert so the new child is visible */
      expandParentId?: string | null;
    }
  | {
      type: 'remove';
      ids: string[];
      includeDescendants?: boolean;
    }
  | {
      type: 'reparent';
      entityId: string;
      entity: any;
      previousParentId?: string | null;
      newParentId?: string | null;
      expandParentId?: string | null;
    };

export function normalizeEntityFromMutationResult(data: unknown): any | null {
  if (data == null || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  if (obj.id != null) return obj;
  const nested = obj.data;
  if (nested && typeof nested === 'object' && (nested as Record<string, unknown>).id != null) {
    return nested;
  }
  return obj;
}

export function collectDescendantIdsFromItems(items: any[], rootId: string): string[] {
  const { nodeMap } = buildHierarchyTree(items);
  const result: string[] = [];
  const visited = new Set<string>();
  const stack = [...(nodeMap.get(rootId)?.children ?? [])];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (visited.has(node.id)) continue;
    visited.add(node.id);
    result.push(node.id);
    stack.push(...node.children);
  }

  return result;
}

export function applyFlatHierarchyMutation(
  items: any[],
  mutation: HierarchyMutation,
): any[] {
  switch (mutation.type) {
    case 'upsert': {
      const next = [...items];
      for (const entity of mutation.entities) {
        const id = entity?.id != null ? String(entity.id) : '';
        if (!id) continue;
        const idx = next.findIndex((row) => String(row?.id) === id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...entity };
        } else {
          next.push(entity);
        }
      }
      return next;
    }
    case 'remove': {
      const includeDescendants = mutation.includeDescendants !== false;
      const toRemove = new Set(
        mutation.ids.map((id) => String(id)).filter(Boolean),
      );
      if (includeDescendants) {
        for (const id of [...toRemove]) {
          collectDescendantIdsFromItems(items, id).forEach((descendantId) =>
            toRemove.add(descendantId),
          );
        }
      }
      return items.filter((row) => !toRemove.has(String(row?.id)));
    }
    case 'reparent': {
      const id = String(mutation.entityId);
      const exists = items.some((row) => String(row?.id) === id);
      if (!exists) {
        return [...items, mutation.entity];
      }
      return items.map((row) =>
        String(row?.id) === id ? { ...row, ...mutation.entity } : row,
      );
    }
    default:
      return items;
  }
}

export function buildUpsertMutationFromEntity(
  entity: any,
  options?: { expandParentId?: string | null },
): HierarchyMutation {
  const parentId =
    options?.expandParentId ?? getParentIdFromEntity(entity) ?? undefined;
  return {
    type: 'upsert',
    entities: [entity],
    expandParentId: parentId ?? undefined,
  };
}
