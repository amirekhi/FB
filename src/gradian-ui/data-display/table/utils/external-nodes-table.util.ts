import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

/** Target schema id for picker / lookup external node storage. */
export const EXTERNAL_NODES_SCHEMA_ID = 'external_nodes';

/** Column field ids for relation tables showing external nodes (icon/color via avatar column). */
export const EXTERNAL_NODES_TABLE_FIELD_IDS = [
  'external-node-business-id',
  'external-node-label',
  'external-node-source-url',
  'external-node-extra-payload',
  'external-node-id',
] as const;

export function isExternalNodesSchema(schemaId: string | null | undefined): boolean {
  return schemaId === EXTERNAL_NODES_SCHEMA_ID;
}

/** Ordered visible fields for external node relation tables. */
export function resolveExternalNodesTableFields(schema: FormSchema | null | undefined): any[] {
  if (!schema?.fields?.length) return [];

  return EXTERNAL_NODES_TABLE_FIELD_IDS.map((fieldId) => {
    const field = resolveFieldById(schema, fieldId);
    if (!field) return null;
    if (fieldId === 'external-node-label') {
      return { ...field, showTranslationView: true };
    }
    return field;
  }).filter(Boolean);
}
