import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getParentIdFromEntity } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import type { OutgoingRelationKind } from './outgoing-relation-kinds.util';
import {
  RELATION_TYPE_HIERARCHICAL_CHILD,
  RELATION_TYPE_HIERARCHICAL_PARENT,
} from './hierarchical-relation-groups.util';

/** Outgoing relation kinds derived from schema parent field (not graph edges). */
export function hierarchicalOutgoingRelationKinds(
  schema: FormSchema | null | undefined,
  nodePayload?: Record<string, unknown> | null,
): OutgoingRelationKind[] {
  const schemaId = String(schema?.id ?? '').trim();
  if (!schemaId || schema?.allowHierarchicalParent !== true) {
    return [];
  }

  const kinds: OutgoingRelationKind[] = [];
  const payload = nodePayload ?? {};

  if (getParentIdFromEntity(payload)) {
    kinds.push({
      targetSchema: schemaId,
      relationTypeId: RELATION_TYPE_HIERARCHICAL_PARENT,
      fieldId: 'parent',
    });
  }

  if (payload.hasChildren === true) {
    kinds.push({
      targetSchema: schemaId,
      relationTypeId: RELATION_TYPE_HIERARCHICAL_CHILD,
      fieldId: 'parent',
    });
  } else if (payload.hasChildren === undefined) {
    // Seed nodes and entities loaded before hierarchy metadata: offer child expansion;
    // the hierarchy API returns empty when there are no direct children.
    kinds.push({
      targetSchema: schemaId,
      relationTypeId: RELATION_TYPE_HIERARCHICAL_CHILD,
      fieldId: 'parent',
    });
  }

  return kinds;
}
