import 'server-only';

import type { DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  KEY_VALUE_DATA_SCHEMA_ID,
  RELATION_TYPE_HAS_KEY_VALUE_DATA,
} from '@/gradian-ui/shared/constants/key-value-relations.constants';
import {
  buildSoftDeleteAudit,
  isEntityDeleted,
  type SoftDeleteAuditFields,
} from './entity-deleted.util';
import { readSchemaData, writeSchemaData } from './data-storage.util';
import { readAllRelations, writeAllRelations } from './relations-storage.util';

function applyRelationSoftDelete(
  relation: DataRelation,
  audit: SoftDeleteAuditFields,
): DataRelation {
  return {
    ...relation,
    inactive: true,
    deletedBy: audit.deletedBy,
    deletedAt: audit.deletedAt,
    updatedAt: audit.deletedAt,
  };
}

/** Soft-delete key-value-data row nodes and their outgoing HAS_FIELD_VALUE edges. */
export function softDeleteKeyValueDataNodes(nodeIds: string[], deletedBy?: string): void {
  const uniqueIds = [...new Set(nodeIds.map((id) => String(id).trim()).filter(Boolean))];
  if (!uniqueIds.length) return;

  const audit = buildSoftDeleteAudit(deletedBy);
  const idSet = new Set(uniqueIds);

  const allNodes = readSchemaData<Record<string, unknown>>(KEY_VALUE_DATA_SCHEMA_ID);
  let nodesChanged = false;
  const nextNodes = allNodes.map((node) => {
    const nodeId = String(node.id ?? '');
    if (!idSet.has(nodeId) || isEntityDeleted(node)) return node;
    nodesChanged = true;
    return { ...node, ...audit, updatedAt: audit.deletedAt };
  });
  if (nodesChanged) {
    writeSchemaData(KEY_VALUE_DATA_SCHEMA_ID, nextNodes);
  }

  const relations = readAllRelations();
  let relationsChanged = false;
  const nextRelations = relations.map((relation) => {
    if (relation.sourceSchema !== KEY_VALUE_DATA_SCHEMA_ID || !idSet.has(relation.sourceId)) {
      return relation;
    }
    if (relation.inactive === true) return relation;
    relationsChanged = true;
    return applyRelationSoftDelete(relation, audit);
  });
  if (relationsChanged) {
    writeAllRelations(nextRelations);
  }
}

/**
 * Soft-delete an entity, its touching edges, and linked key-value-data nodes (Tier 2).
 * Matches live graph semantics: `deleted`, `deletedBy`, `deletedAt` on nodes; edges marked inactive.
 */
export function softDeleteEntityCascade(params: {
  schemaId: string;
  entityId: string;
  deletedBy?: string;
  cascadeKeyValueData?: boolean;
}): boolean {
  const { schemaId, entityId, deletedBy } = params;
  const cascadeKeyValueData = params.cascadeKeyValueData !== false;

  const entities = readSchemaData<Record<string, unknown>>(schemaId);
  const index = entities.findIndex((entity) => String(entity.id ?? '') === entityId);
  if (index === -1) return false;

  const entity = entities[index];
  if (isEntityDeleted(entity)) return true;

  const audit = buildSoftDeleteAudit(deletedBy);
  const relations = readAllRelations();

  const touchingRelations = relations.filter(
    (relation) =>
      (relation.sourceSchema === schemaId && relation.sourceId === entityId) ||
      (relation.targetSchema === schemaId && relation.targetId === entityId),
  );

  if (cascadeKeyValueData) {
    const kvNodeIds = touchingRelations
      .filter(
        (relation) =>
          relation.relationTypeId === RELATION_TYPE_HAS_KEY_VALUE_DATA &&
          relation.sourceSchema === schemaId &&
          relation.sourceId === entityId &&
          relation.inactive !== true,
      )
      .map((relation) => relation.targetId);
    if (kvNodeIds.length) {
      softDeleteKeyValueDataNodes(kvNodeIds, deletedBy);
    }
  }

  const relationIdsToDelete = new Set(
    touchingRelations.filter((relation) => relation.inactive !== true).map((relation) => relation.id),
  );

  if (relationIdsToDelete.size) {
    writeAllRelations(
      relations.map((relation) =>
        relationIdsToDelete.has(relation.id) ? applyRelationSoftDelete(relation, audit) : relation,
      ),
    );
  }

  entities[index] = {
    ...entity,
    ...audit,
    updatedAt: audit.deletedAt,
  };
  writeSchemaData(schemaId, entities);
  return true;
}

export function softDeleteRelationById(
  relationId: string,
  deletedBy?: string,
): DataRelation | null {
  const relations = readAllRelations();
  const index = relations.findIndex((relation) => relation.id === relationId);
  if (index === -1) return null;

  const audit = buildSoftDeleteAudit(deletedBy);
  const updated = applyRelationSoftDelete(relations[index], audit);
  relations[index] = updated;
  writeAllRelations(relations);
  return updated;
}
