import type { FormSchema } from '../../types/form-schema';

/**
 * Schema roots not yet modeled as first-class Genora DSL lines.
 * Preserved in `extensions json` for lossless round-trip until full DSL coverage.
 */
export const GENORA_EXTENSION_SCHEMA_KEYS = [
  'cardMetadata',
  'cardConfig',
  'listMetadata',
  'listRelationCalculations',
  'detailPageMetadata',
  'defaultSettings',
  'defaultViews',
  'contentTypes',
  'businessRuleIds',
  'permissions',
  'schemaAccessMappings',
  'statusGroup',
  'statusTargetSchema',
  'entityTypeGroup',
  'entityTypeTargetSchema',
  'entityCategoryGroup',
  'entityCategoryTargetSchema',
  'requireReferenceOnEntityTypes',
  'entityTypeSystemFieldConfig',
  'entityTypeSystemFieldApplyToHierarchy',
  'parameterGroup',
  'forceGroup',
  'terminationGroup',
  'ratingGroup',
  'ratingTargetSchema',
  'process',
  'processFlow',
  'serializationStrategy',
  'uniquenessStrategy',
  'externalUrlSettings',
  'externalBaseUrl',
  'externalFetchPathTemplate',
  'applyToAllTenants',
  'relatedTenants',
  'publishForAllTenants',
  'publishedForTenants',
  'visibleToAllUsers',
  'syncToDatabases',
  'syncStrategy',
  'layout',
  'styling',
  'actions',
  'showActionsInModal',
  'validation',
  'customButtons',
  'isCollapsibleSections',
  'requiredSystemSectionFields',
  'minimumDistanceToDueDate',
  'attachmentSettings',
  '21cfrPart11',
  'allowCrudInProduction',
  'restrictDataToCreator',
  'canSelectMultiCompanies',
  'isNotCompanyBased',
  'immutableWhenPublished',
  'schemaCode',
] as const satisfies readonly (keyof FormSchema)[];

export type GenoraExtensionSchemaKey = (typeof GENORA_EXTENSION_SCHEMA_KEYS)[number];

export function pickGenoraExtensions(schema: FormSchema): Partial<FormSchema> {
  const out: Partial<FormSchema> = {};
  for (const key of GENORA_EXTENSION_SCHEMA_KEYS) {
    const value = schema[key];
    if (value !== undefined && value !== null) {
      (out as Record<string, unknown>)[key as string] = value;
    }
  }
  return out;
}

export function mergeGenoraExtensions(
  schema: FormSchema,
  extensions: Partial<FormSchema> | undefined,
): FormSchema {
  if (!extensions || typeof extensions !== 'object') return schema;
  return { ...schema, ...extensions };
}

export function hasGenoraExtensions(payload: Partial<FormSchema>): boolean {
  return Object.keys(payload).length > 0;
}
