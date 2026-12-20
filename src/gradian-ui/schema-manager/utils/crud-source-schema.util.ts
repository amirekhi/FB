import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

export const CRUD_SOURCE_PARENT_SCHEMA_HEADER = 'X-Gradian-Crud-Source-Schema';
export const CRUD_SOURCE_PARENT_INSTANCE_HEADER = 'X-Gradian-Crud-Source-Instance';
export const CRUD_SOURCE_STAMP_WRITE_HEADER = 'X-Gradian-Crud-Source-Stamp-Write';
/** Maintenance: allow PUT/PATCH to set create-only `creatorCostCenter`. */
export const CREATOR_COST_CENTER_WRITE_HEADER = 'X-Gradian-Creator-Cost-Center-Write';

export interface CrudSourceBypassContext {
  parentSchemaId?: string;
  parentInstanceId?: string;
  allowStampWrite?: boolean;
  allowCreatorCostCenterWrite?: boolean;
}

export interface CrudSourceInstanceStamp {
  sourceSchema: string;
  sourceInstanceId?: string;
}

export function isCrudSourceChildSchema(
  schema: Pick<FormSchema, 'sourceSchemaForCrud'> | null | undefined,
): boolean {
  return Boolean(schema?.sourceSchemaForCrud?.trim());
}

export function isCrudSourceBypassValid(
  schema: Pick<FormSchema, 'sourceSchemaForCrud'> | null | undefined,
  bypass?: CrudSourceBypassContext | null,
): boolean {
  const requiredParent = schema?.sourceSchemaForCrud?.trim();
  if (!requiredParent) return true;
  const bypassSchema = bypass?.parentSchemaId?.trim();
  return bypassSchema === requiredParent;
}

export function parseCrudSourceInstanceStamp(
  data: Record<string, unknown> | null | undefined,
): CrudSourceInstanceStamp | null {
  if (!data || typeof data !== 'object') return null;
  const sourceSchema =
    typeof data.sourceSchema === 'string' ? data.sourceSchema.trim() : '';
  if (!sourceSchema) return null;
  const sourceInstanceId =
    typeof data.sourceInstanceId === 'string' ? data.sourceInstanceId.trim() : '';
  return {
    sourceSchema,
    ...(sourceInstanceId ? { sourceInstanceId } : {}),
  };
}

export function isRowLevelCrudSourceBypassValid(
  stamp: CrudSourceInstanceStamp | null | undefined,
  bypass?: CrudSourceBypassContext | null,
): boolean {
  if (!stamp?.sourceSchema) return true;
  const bypassSchema = bypass?.parentSchemaId?.trim();
  if (bypassSchema !== stamp.sourceSchema) return false;
  const requiredInstance = stamp.sourceInstanceId?.trim();
  if (!requiredInstance) return true;
  return bypass?.parentInstanceId?.trim() === requiredInstance;
}

export function hasRowLevelCrudSourceStamp(
  data: Record<string, unknown> | null | undefined,
): boolean {
  return Boolean(parseCrudSourceInstanceStamp(data));
}

/**
 * Build stamp fields to merge into a create payload when adding from an addOnly parent.
 */
export function buildCrudSourceStampPayload(
  parentSchemaId?: string | null,
  parentInstanceId?: string | null,
): CrudSourceInstanceStamp | null {
  const sourceSchema = parentSchemaId?.trim();
  if (!sourceSchema) return null;
  const sourceInstanceId = parentInstanceId?.trim();
  return {
    sourceSchema,
    ...(sourceInstanceId ? { sourceInstanceId } : {}),
  };
}

/**
 * Child schemas with sourceSchemaForCrud are view-only on standalone list/detail pages.
 */
export function applyCrudSourceChildViewOnly(schema: FormSchema): FormSchema {
  if (!isCrudSourceChildSchema(schema)) return schema;
  return { ...schema, permissions: ['view'] };
}

/**
 * Per-row edit lock: stamped entities are not directly editable on standalone pages.
 * Schema-level sourceSchemaForCrud still forces whole-schema view-only via applyCrudSourceChildViewOnly.
 */
export function isEntityDirectEditBlockedByCrudSource(
  schema: Pick<FormSchema, 'sourceSchemaForCrud'> | null | undefined,
  entity: Record<string, unknown> | null | undefined,
): boolean {
  if (isCrudSourceChildSchema(schema)) return true;
  return hasRowLevelCrudSourceStamp(entity);
}

export function buildCrudSourceRequestHeaders(
  parentSchemaId?: string | null,
  parentInstanceId?: string | null,
  options?: { allowStampWrite?: boolean },
): Record<string, string> | undefined {
  const schemaId = parentSchemaId?.trim();
  const instanceId = parentInstanceId?.trim();
  if (!schemaId && !options?.allowStampWrite) return undefined;
  const headers: Record<string, string> = {};
  if (schemaId) {
    headers[CRUD_SOURCE_PARENT_SCHEMA_HEADER] = schemaId;
  }
  if (instanceId) {
    headers[CRUD_SOURCE_PARENT_INSTANCE_HEADER] = instanceId;
  }
  if (options?.allowStampWrite) {
    headers[CRUD_SOURCE_STAMP_WRITE_HEADER] = '1';
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

export function evaluateCrudSourceMutationGuard(params: {
  schema: Pick<FormSchema, 'sourceSchemaForCrud' | 'id'> | null | undefined;
  schemaId: string;
  bypass?: CrudSourceBypassContext | null;
  instanceStamp?: CrudSourceInstanceStamp | null;
}): { allowed: true } | { allowed: false; error: string } {
  const schemaParent = params.schema?.sourceSchemaForCrud?.trim();
  if (schemaParent && !isCrudSourceBypassValid(params.schema, params.bypass)) {
    return {
      allowed: false,
      error: `Mutation is disabled for "${params.schemaId}". Manage records through the parent schema "${schemaParent}" (send ${CRUD_SOURCE_PARENT_SCHEMA_HEADER} from parent context to bypass).`,
    };
  }

  const stamp = params.instanceStamp;
  if (stamp?.sourceSchema && !isRowLevelCrudSourceBypassValid(stamp, params.bypass)) {
    const parentLabel = stamp.sourceInstanceId
      ? `${stamp.sourceSchema}/${stamp.sourceInstanceId}`
      : stamp.sourceSchema;
    return {
      allowed: false,
      error: `Mutation is disabled for this "${params.schemaId}" record. Manage it through the parent "${parentLabel}" (send ${CRUD_SOURCE_PARENT_SCHEMA_HEADER} and ${CRUD_SOURCE_PARENT_INSTANCE_HEADER} from parent context to bypass).`,
    };
  }

  return { allowed: true };
}
