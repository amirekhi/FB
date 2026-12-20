import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

export type SchemaType = 'system' | 'business' | 'action-form';

type SchemaTypeSource = Pick<FormSchema, 'schemaType' | 'isSystemSchema'>;

/**
 * Resolve schema type from `schemaType` or legacy `isSystemSchema`.
 */
export function resolveSchemaType(schema: SchemaTypeSource): SchemaType {
  if (schema.schemaType) {
    return schema.schemaType;
  }
  if (schema.isSystemSchema === true) {
    return 'system';
  }
  return 'business';
}

/** True when the schema is a System schema (not business or action-form). */
export function isSystemTypeSchema(schema: SchemaTypeSource): boolean {
  return resolveSchemaType(schema) === 'system';
}
