import type { FormSchema } from '../types/form-schema';

/**
 * Schema builder editor tab ids (must match TabsTrigger values in SchemaBuilderEditor).
 */
export const SCHEMA_BUILDER_TAB_IDS = [
  'general',
  'security',
  'sections',
  'card',
  'detail',
  'default-views',
  'advanced-json',
  'advanced-genora',
] as const;

export type SchemaBuilderTabId = (typeof SCHEMA_BUILDER_TAB_IDS)[number];

/**
 * Tabs a System Administrator may edit without the SCHEMA_BUILDER feature
 * (typical production: structure locked, security still manageable).
 * Sections and fields stay off this list so production can inspect them
 * without persisting structure changes.
 *
 * Append tab ids here to unlock more tabs for System Admins later.
 * Also add matching keys in {@link SCHEMA_BUILDER_TAB_SCHEMA_KEYS}.
 */
export const SYSTEM_ADMIN_PARTIAL_EDITABLE_TABS: readonly SchemaBuilderTabId[] = [
  'general',
  'security',
  'default-views',
];

/**
 * Schema keys each tab may change in partial-edit mode.
 * Full SCHEMA_BUILDER edit ignores this and allows the whole schema.
 */
export const SCHEMA_BUILDER_TAB_SCHEMA_KEYS: Record<
  SchemaBuilderTabId,
  readonly (keyof FormSchema)[]
> = {
  /** General tab keys editable in partial System Admin mode. */
  general: [
    'schemaType',
    'isSystemSchema',
    'allowCrudInProduction',
    'singular_name',
    'singular_name_translations',
    'plural_name',
    'plural_name_translations',
    'description',
    'description_translations',
    'icon',
    'inactive',
    'showInNavigation',
    'sourceSchemaForCrud',
    'isNotCompanyBased',
    'canSelectMultiCompanies',
    'allowDataRelatedTenants',
    'allowDataInactive',
    'enableDataQuickEdit',
    'allowDataForce',
    'allowDataHardDelete',
    'restrictDataToCreator',
    'allowDataAssignedTo',
    'allowDataAssignedToProcessDefinition',
    'allowDataDueDate',
    'minimumDistanceToDueDate',
    'allowDataStartDate',
    'allowDataBookmark',
    'allowHierarchicalParent',
    'allowFillWithAi',
    'allowAttachment',
    'attachmentSettings',
    'allowDataTimesheet',
    'requireDataTimesheet',
    'timesheetMaxPastDays',
    'allowQuadrantView',
    'allowReferenceEntity',
    'requiredSystemSectionFields',
    'allowDataEntityCode',
    'serializationStrategy',
    'schemaCode',
    'uniquenessStrategy',
    'statusGroup',
    'statusTargetSchema',
    'parameterGroup',
    'entityTypeGroup',
    'entityTypeTargetSchema',
    'entityCategoryGroup',
    'entityCategoryTargetSchema',
    'requireReferenceOnEntityTypes',
    'entityTypeSystemFieldConfig',
    'entityTypeSystemFieldApplyToHierarchy',
    'ratingGroup',
    'ratingTargetSchema',
    'forceGroup',
    'terminationGroup',
    'applyToAllTenants',
    'relatedTenants',
    'publishForAllTenants',
    'publishedForTenants',
    'syncStrategy',
    'contentTypes',
  ],
  /** Access mappings + visibility — keep in sync when extending Security tab. */
  security: ['schemaAccessMappings', 'visibleToAllUsers'],
  /** Wizards + sections/fields live on the same builder tab. */
  sections: ['wizards', 'sections', 'fields', 'listRelationCalculations'],
  card: ['cardMetadata'],
  detail: ['detailPageMetadata'],
  'default-views': ['defaultViews'],
  /** Full JSON replace is full-edit only. */
  'advanced-json': [],
  'advanced-genora': [],
};

export function isSchemaBuilderTabId(value: string): value is SchemaBuilderTabId {
  return (SCHEMA_BUILDER_TAB_IDS as readonly string[]).includes(value);
}

/** Keys System Admin may persist when only partial tabs are unlocked. */
export function getPartialEditableSchemaKeys(
  editableTabs: ReadonlySet<SchemaBuilderTabId> | readonly SchemaBuilderTabId[],
): Set<keyof FormSchema> {
  const tabs: Iterable<SchemaBuilderTabId> =
    editableTabs instanceof Set ? editableTabs : new Set(editableTabs);
  const keys = new Set<keyof FormSchema>();
  for (const tab of tabs) {
    for (const key of SCHEMA_BUILDER_TAB_SCHEMA_KEYS[tab] ?? []) {
      keys.add(key);
    }
  }
  return keys;
}

function assignFormSchemaKey<K extends keyof FormSchema>(
  target: FormSchema,
  source: FormSchema,
  key: K,
): void {
  target[key] = source[key];
}

/**
 * Keep original schema, overlaying only keys allowed by `editableTabs`.
 * Use when saving under partial System Admin edit (not full SCHEMA_BUILDER).
 */
export function mergePartialEditableSchema(
  original: FormSchema,
  current: FormSchema,
  editableTabs: ReadonlySet<SchemaBuilderTabId> | readonly SchemaBuilderTabId[],
): FormSchema {
  const allowedKeys = getPartialEditableSchemaKeys(editableTabs);
  if (allowedKeys.size === 0) {
    return original;
  }

  const next: FormSchema = { ...original };
  for (const key of allowedKeys) {
    if (key in current) {
      assignFormSchemaKey(next, current, key);
    }
  }
  return next;
}

export function resolveSchemaBuilderEditableTabs(options: {
  isSystemAdmin: boolean;
  hasSchemaBuilderFeature: boolean;
}): Set<SchemaBuilderTabId> {
  const { isSystemAdmin, hasSchemaBuilderFeature } = options;
  if (!isSystemAdmin) {
    return new Set();
  }
  if (hasSchemaBuilderFeature) {
    return new Set(SCHEMA_BUILDER_TAB_IDS);
  }
  return new Set(SYSTEM_ADMIN_PARTIAL_EDITABLE_TABS);
}
