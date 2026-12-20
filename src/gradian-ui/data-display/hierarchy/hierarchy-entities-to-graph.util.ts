import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { toGraphSyncNode } from '@/gradian-ui/shared/domain/utils/graph-sync-node-sanitize.util';
import type { HierarchyLazyResult } from '@/gradian-ui/shared/domain/utils/hierarchy-lazy.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { HIERARCHY_FOREST_MAX_NODES } from '@/gradian-ui/data-display/hierarchy/hierarchy-search-limits';

/** Parent→child edge type used by hierarchy sync / graph export. */
export const HIERARCHY_EXPORT_RELATION_TYPE_ID = 'IS_PARENT_OF';

export type HierarchyExportGraph = {
  nodes: Record<string, unknown>[];
  edges: Record<string, unknown>[];
};

export function isGraphExportDataset(
  dataset: unknown,
): dataset is HierarchyExportGraph {
  return (
    !!dataset &&
    typeof dataset === 'object' &&
    !Array.isArray(dataset) &&
    Array.isArray((dataset as HierarchyExportGraph).nodes) &&
    Array.isArray((dataset as HierarchyExportGraph).edges)
  );
}

/**
 * Convert hierarchical entities into a portable `{ nodes, edges }` graph.
 * Edges are synthesized from each entity's `parent` field (IS_PARENT_OF).
 */
export function hierarchyEntitiesToGraphExport(params: {
  schemaId: string;
  entities: unknown[];
}): HierarchyExportGraph {
  const schemaId = String(params.schemaId ?? '').trim();
  const entities = Array.isArray(params.entities) ? params.entities : [];
  const idSet = new Set<string>();
  const nodes: Record<string, unknown>[] = [];

  for (const raw of entities) {
    if (!raw || typeof raw !== 'object') continue;
    const entity = { ...(raw as Record<string, unknown>) };
    const id = entity.id != null ? String(entity.id).trim() : '';
    if (!id || idSet.has(id)) continue;
    idSet.add(id);
    // Lazy hierarchy API may attach UI-only hasChildren — strip from export.
    delete entity.hasChildren;
    nodes.push(
      schemaId
        ? toGraphSyncNode(schemaId, entity)
        : (entity as Record<string, unknown>),
    );
  }

  const edges: Record<string, unknown>[] = [];
  for (const node of nodes) {
    const childId = node.id != null ? String(node.id).trim() : '';
    if (!childId) continue;
    const parentId = getParentIdFromEntity(node);
    if (!parentId || parentId === childId || !idSet.has(parentId)) continue;
    const edgeId = `${HIERARCHY_EXPORT_RELATION_TYPE_ID}:${parentId}:${childId}`;
    edges.push({
      id: edgeId,
      source: parentId,
      target: childId,
      sourceId: parentId,
      targetId: childId,
      sourceSchema: schemaId,
      targetSchema: schemaId,
      relationTypeId: HIERARCHY_EXPORT_RELATION_TYPE_ID,
      fieldId: 'parent',
    });
  }

  return { nodes, edges };
}

/**
 * Load the full hierarchy forest and convert it to `{ nodes, edges }` for export.
 */
export async function fetchHierarchyExportGraph(params: {
  schemaId: string;
  companyIds?: string[];
}): Promise<HierarchyExportGraph> {
  const schemaId = String(params.schemaId ?? '').trim();
  if (!schemaId) {
    return { nodes: [], edges: [] };
  }

  const sp = new URLSearchParams({
    scope: 'forest',
    limit: String(HIERARCHY_FOREST_MAX_NODES),
  });
  if (params.companyIds?.length) {
    sp.set('companyIds', params.companyIds.join(','));
  }

  const response = await apiRequest<HierarchyLazyResult>(
    `/api/data/${encodeURIComponent(schemaId)}/hierarchy?${sp.toString()}`,
    { disableCache: true },
  );

  const entities =
    response.success && response.data && Array.isArray(response.data.nodes)
      ? response.data.nodes
      : [];

  return hierarchyEntitiesToGraphExport({ schemaId, entities });
}
