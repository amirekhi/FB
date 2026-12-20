import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { isSystemTypeSchema } from '@/gradian-ui/schema-manager/utils/schema-type.util';

export function schemaAllowsProductionCrud(
  schema: Pick<FormSchema, 'allowCrudInProduction'> | null | undefined,
): boolean {
  return schema?.allowCrudInProduction === true;
}

export function isProductionSystemSchemaMutationRestricted(
  schema: FormSchema | null | undefined,
): boolean {
  if (!schema || !isSystemTypeSchema(schema)) return false;
  return true;
}
