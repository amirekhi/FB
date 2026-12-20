import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { isReferenceEntityFeatureConfigured } from '@/gradian-ui/form-builder/utils/reference-entity-system-section.util';
import type { OutgoingRelationKind } from './outgoing-relation-kinds.util';

export const RELATION_TYPE_HAS_REFERENCE_ENTITY = 'HAS_REFERENCE_ENTITY';

/** Outgoing relation kinds synthesized from schema system-section flags (not SchemaRelationTypes rows). */
export function systemSectionOutgoingRelationKinds(
  schema: FormSchema | null | undefined,
): OutgoingRelationKind[] {
  const schemaId = String(schema?.id ?? '').trim();
  if (!schemaId || !isReferenceEntityFeatureConfigured(schema as FormSchema)) {
    return [];
  }
  return [
    {
      targetSchema: schemaId,
      relationTypeId: RELATION_TYPE_HAS_REFERENCE_ENTITY,
    },
  ];
}
