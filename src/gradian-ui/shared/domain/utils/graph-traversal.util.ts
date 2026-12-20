import { DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import { isRelationSoftDeleted } from '@/gradian-ui/shared/domain/utils/entity-deleted.util';

type TraversalDirection = 'source' | 'target' | 'both';

export interface TraversedRelation extends DataRelation {
  direction: 'source' | 'target';
  hop: number;
}

interface TraversalNode {
  schema: string;
  id: string;
  hop: number;
}

interface TraverseRelationsParams {
  relations: DataRelation[];
  startSchema: string;
  startIds: string[];
  direction: TraversalDirection;
  maxHop: number;
  relationTypeId?: string | null;
  fieldId?: string | null;
  includeFieldRelations?: boolean;
  /** When false (default), edges with `inactive: true` are skipped. */
  includeInactive?: boolean;
  otherSchema?: string | null;
}

/** Schema catalog relations — meaningful only as direct lookups, not multi-hop graph walks. */
const SCHEMA_CATALOG_RELATION_TYPES = new Set([
  'HAS_PARAMETER_ITEM',
  'HAS_STATUS_ITEM',
  'HAS_ENTITY_TYPE_ITEM',
]);

/**
 * Traverses relations using BFS from a schema + set of IDs.
 * Returns relation records annotated with traversal direction and hop.
 */
export function traverseRelations(params: TraverseRelationsParams): TraversedRelation[] {
  const {
    relations,
    startSchema,
    startIds,
    direction,
    maxHop,
    relationTypeId,
    fieldId,
    includeFieldRelations = false,
    includeInactive = false,
    otherSchema,
  } = params;

  if (startIds.length === 0 || maxHop < 1) {
    return [];
  }

  const queue: TraversalNode[] = startIds.map((id) => ({
    schema: startSchema,
    id,
    hop: 0,
  }));

  const visitedNodes = new Set<string>(queue.map((node) => `${node.schema}::${node.id}`));
  const visitedEdges = new Set<string>();
  const traversed: TraversedRelation[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;

    if (current.hop >= maxHop) {
      continue;
    }

    const nextHop = current.hop + 1;

    for (const relation of relations) {
      if (!includeInactive && isRelationSoftDeleted(relation)) {
        continue;
      }

      const matchesRelationType =
        !relationTypeId || relation.relationTypeId === relationTypeId;
      if (!matchesRelationType) {
        continue;
      }

      if (current.hop >= 1 && SCHEMA_CATALOG_RELATION_TYPES.has(relation.relationTypeId)) {
        continue;
      }

      if (fieldId && relation.relationTypeId === 'HAS_FIELD_VALUE') {
        const relationFieldId = String((relation as { fieldId?: string }).fieldId ?? '').trim();
        if (relationFieldId !== fieldId) {
          continue;
        }
      }

      if (!relationTypeId && !includeFieldRelations && relation.relationTypeId === 'HAS_FIELD_VALUE') {
        continue;
      }

      if ((direction === 'source' || direction === 'both')
        && relation.sourceSchema === current.schema
        && relation.sourceId === current.id) {
        const edgeKey = `${relation.id}::source::${current.schema}::${current.id}::${nextHop}`;
        if (!visitedEdges.has(edgeKey)) {
          visitedEdges.add(edgeKey);
          traversed.push({ ...relation, direction: 'source', hop: nextHop });
        }

        const nextNodeKey = `${relation.targetSchema}::${relation.targetId}`;
        if (!visitedNodes.has(nextNodeKey)) {
          visitedNodes.add(nextNodeKey);
          queue.push({ schema: relation.targetSchema, id: relation.targetId, hop: nextHop });
        }
      }

      if ((direction === 'target' || direction === 'both')
        && relation.targetSchema === current.schema
        && relation.targetId === current.id) {
        const edgeKey = `${relation.id}::target::${current.schema}::${current.id}::${nextHop}`;
        if (!visitedEdges.has(edgeKey)) {
          visitedEdges.add(edgeKey);
          traversed.push({ ...relation, direction: 'target', hop: nextHop });
        }

        const nextNodeKey = `${relation.sourceSchema}::${relation.sourceId}`;
        if (!visitedNodes.has(nextNodeKey)) {
          visitedNodes.add(nextNodeKey);
          queue.push({ schema: relation.sourceSchema, id: relation.sourceId, hop: nextHop });
        }
      }
    }
  }

  if (!otherSchema) {
    return traversed;
  }

  return traversed.filter((relation) => {
    if (relation.direction === 'source') {
      return relation.targetSchema === otherSchema;
    }
    return relation.sourceSchema === otherSchema;
  });
}
