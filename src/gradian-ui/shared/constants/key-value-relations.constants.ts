/** Parent → key-value-data row instance (Tier 2 graph storage). */
export const RELATION_TYPE_HAS_KEY_VALUE_DATA = 'HAS_KEY_VALUE_DATA';

export const KEY_VALUE_DATA_SCHEMA_ID = 'key-value-data';

/** Keys on Tier-2 key-value-data nodes that are linkage metadata, not checklist field values. */
export const KEY_VALUE_DATA_NODE_META_KEYS = new Set([
  'id',
  'parentSchemaId',
  'parentFieldId',
  'parentInstanceId',
  'checklistGroupId',
  'instanceId',
  'businessId',
  'schemaId',
  'createdAt',
  'updatedAt',
  'createdBy',
  'updatedBy',
  'deletedAt',
  'deletedBy',
  'isDeleted',
  '__relationId',
  '__relationType',
  '__kvDisplayTitle',
  '__displayTitle',
]);

/** Delimiter for Tier 1 composite HAS_FIELD_VALUE fieldId: `{parentFieldId}.__kv.{instanceId}.{subRowKey}` */
export const KEY_VALUE_COMPOSITE_DELIMITER = '.__kv.';

export type KeyValueStorageTier = 'embedded' | 'graph';
