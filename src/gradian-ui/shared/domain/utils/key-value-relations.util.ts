import 'server-only';

import { ulid } from 'ulid';

import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import {
  isKeyValueDefinitionStorageField,
  resolveKeyValueInputFieldProps,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { isKeyValueNotApplicableValue } from '@/gradian-ui/form-builder/form-elements/utils/key-value-not-applicable-utils';
import type { ListInputChecklistInstance } from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';
import type { DataRelation, FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaById } from '@/gradian-ui/schema-manager/utils/schema-registry.server';
import {
  KEY_VALUE_DATA_SCHEMA_ID,
  KEY_VALUE_DATA_NODE_META_KEYS,
  RELATION_TYPE_HAS_KEY_VALUE_DATA,
} from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { encodeKeyValueCompositeFieldId, decodeKeyValueCompositeFieldId, isKeyValueCompositeFieldId } from '@/gradian-ui/shared/utils/key-value-composite-field-id.util';
import { instancesToKeyValueFieldArray, normalizeKeyValueFieldToInstances } from '@/gradian-ui/shared/utils/key-value-normalize.util';
import {
  isPickerStorageComponent,
  minimizeChecklistInstancesForStorage,
  minimizeKeyValueFieldPayloadForStorage,
} from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { readSchemaData, writeSchemaData } from './data-storage.util';
import { resolveKeyValueStorageTier } from './key-value-tier.util';
import { isEntityDeleted } from './entity-deleted.util';
import { softDeleteKeyValueDataNodes } from './entity-soft-delete.util';
import {
  commitRelationUpserts,
  getRelationsBySource,
  type FieldValueRelationUpsertSpec,
  type KeyValueDataRelationUpsertSpec,
} from './relations-storage.util';
import {
  buildFieldValueRelationUpsertSpec,
  createPickerEnrichmentContext,
  mapRelationsToPickerOptions,
  type PickerEnrichmentContext,
} from './field-value-relations.util';
import { readAllRelations } from './relations-storage.util';

function loadChecklistDefinitions(referenceEntityId: string): KeyValueInputItem[] {
  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const doc = rows.find((row) => String(row?.id ?? '') === referenceEntityId);
  const checklist = doc?.checklist;
  return Array.isArray(checklist) ? (checklist as KeyValueInputItem[]) : [];
}

function buildChecklistDefinitionsCache(groupIds: Iterable<string>): Map<string, KeyValueInputItem[]> {
  const uniqueIds = [...new Set([...groupIds].map((id) => String(id).trim()).filter(Boolean))];
  const cache = new Map<string, KeyValueInputItem[]>();
  if (!uniqueIds.length) {
    return cache;
  }

  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const rowById = new Map(rows.map((row) => [String(row?.id ?? ''), row]));

  for (const groupId of uniqueIds) {
    const doc = rowById.get(groupId);
    const checklist = doc?.checklist;
    cache.set(
      groupId,
      Array.isArray(checklist) ? (checklist as KeyValueInputItem[]) : [],
    );
  }

  return cache;
}

function resolveChecklistDefinitions(
  referenceEntityId: string | undefined,
  cache: Map<string, KeyValueInputItem[]>,
): KeyValueInputItem[] {
  const groupId = String(referenceEntityId ?? '').trim();
  if (!groupId) {
    return [];
  }
  if (cache.has(groupId)) {
    return cache.get(groupId) ?? [];
  }
  return loadChecklistDefinitions(groupId);
}

export type KeyValueHydrateBatchContext = {
  schema: FormSchema;
  pickerContext: PickerEnrichmentContext;
  relationsByParentId: Map<string, DataRelation[]>;
  kvRowRelationsByNodeId: Map<string, DataRelation[]>;
  kvNodesById: Map<string, Record<string, unknown>>;
  checklistByGroupId: Map<string, KeyValueInputItem[]>;
};

async function createKeyValueHydrateBatchContext(
  schemaId: string,
  entities: Record<string, unknown>[],
): Promise<KeyValueHydrateBatchContext | null> {
  const schema = await getSchemaById(schemaId);
  const keyValueFields = (schema.fields || []).filter((field) => isKeyValueFieldComponent(field));
  if (!keyValueFields.length) {
    return null;
  }

  const entityIds = new Set(
    entities.map((entity) => String(entity.id ?? '').trim()).filter(Boolean),
  );
  if (!entityIds.size) {
    return null;
  }

  const allRelations = readAllRelations();
  const relationsByParentId = new Map<string, DataRelation[]>();
  const kvTargetIds = new Set<string>();

  for (const relation of allRelations) {
    if (relation.inactive === true) {
      continue;
    }
    if (relation.sourceSchema !== schemaId || !entityIds.has(relation.sourceId)) {
      continue;
    }
    const bucket = relationsByParentId.get(relation.sourceId) ?? [];
    bucket.push(relation);
    relationsByParentId.set(relation.sourceId, bucket);

    if (relation.relationTypeId === RELATION_TYPE_HAS_KEY_VALUE_DATA && relation.targetId) {
      kvTargetIds.add(String(relation.targetId));
    }
  }

  const kvRowRelationsByNodeId = new Map<string, DataRelation[]>();
  const fieldValueRelations: DataRelation[] = [];

  for (const relation of allRelations) {
    if (relation.inactive === true) {
      continue;
    }

    if (relation.sourceSchema === schemaId && entityIds.has(relation.sourceId)) {
      if (relation.relationTypeId === 'HAS_FIELD_VALUE') {
        fieldValueRelations.push(relation);
      }
      continue;
    }

    if (
      relation.sourceSchema === KEY_VALUE_DATA_SCHEMA_ID &&
      kvTargetIds.has(relation.sourceId)
    ) {
      const bucket = kvRowRelationsByNodeId.get(relation.sourceId) ?? [];
      bucket.push(relation);
      kvRowRelationsByNodeId.set(relation.sourceId, bucket);
      if (relation.relationTypeId === 'HAS_FIELD_VALUE') {
        fieldValueRelations.push(relation);
      }
    }
  }

  const kvNodesById = new Map<string, Record<string, unknown>>();
  if (kvTargetIds.size > 0) {
    const allKvNodes = readSchemaData<Record<string, unknown>>(KEY_VALUE_DATA_SCHEMA_ID);
    for (const node of allKvNodes) {
      const nodeId = String(node.id ?? '');
      if (nodeId && kvTargetIds.has(nodeId) && !isEntityDeleted(node)) {
        kvNodesById.set(nodeId, node);
      }
    }
  }

  const checklistGroupIds: string[] = [];
  for (const field of keyValueFields) {
    const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
    const groupId = String(referenceEntityId ?? '').trim();
    if (groupId && !groupId.includes('{{')) {
      checklistGroupIds.push(groupId);
    }
  }

  const pickerContext = await createPickerEnrichmentContext(fieldValueRelations);

  return {
    schema,
    pickerContext,
    relationsByParentId,
    kvRowRelationsByNodeId,
    kvNodesById,
    checklistByGroupId: buildChecklistDefinitionsCache(checklistGroupIds),
  };
}

function checklistRowToPickerField(row: KeyValueInputItem): Record<string, unknown> {
  const fieldConfig =
    row.fieldConfig && typeof row.fieldConfig === 'object'
      ? (row.fieldConfig as Record<string, unknown>)
      : {};

  return {
    name: row.key,
    id: row.key,
    component: row.componentType ?? 'text',
    targetSchema: fieldConfig.targetSchema,
    referenceEntityId: fieldConfig.referenceEntityId,
    sourceUrl: fieldConfig.sourceUrl,
    options: fieldConfig.options,
  };
}

function isMultiSelectChecklistRow(row: KeyValueInputItem): boolean {
  const component = String(row.componentType ?? '').toLowerCase();
  return component === 'picker' || component === 'checkbox-list';
}

function activePickerRows(definitions: KeyValueInputItem[]): KeyValueInputItem[] {
  return definitions.filter(
    (row) =>
      row.enabled !== false &&
      row.inactive !== true &&
      isPickerStorageComponent(row.componentType) &&
      String(row.key ?? '').trim(),
  );
}

function splitScalarsAndPickers(
  values: Record<string, unknown>,
  definitions: KeyValueInputItem[],
): {
  scalars: Record<string, unknown>;
  pickers: Array<{ subRowKey: string; row: KeyValueInputItem; value: unknown }>;
} {
  const scalars = { ...values };
  const pickers: Array<{ subRowKey: string; row: KeyValueInputItem; value: unknown }> = [];

  for (const row of activePickerRows(definitions)) {
    const subRowKey = String(row.key).trim();
    if (!Object.prototype.hasOwnProperty.call(values, subRowKey)) {
      continue;
    }
    pickers.push({ subRowKey, row, value: values[subRowKey] });
    delete scalars[subRowKey];
  }

  return { scalars, pickers };
}

function readKeyValueFieldInstances(
  entity: Record<string, unknown>,
  fieldName: string,
  source?: Record<string, unknown>,
): ListInputChecklistInstance[] {
  const raw =
    source && Object.prototype.hasOwnProperty.call(source, fieldName)
      ? source[fieldName]
      : entity[fieldName];
  if (isKeyValueNotApplicableValue(raw)) {
    return [];
  }
  return normalizeKeyValueFieldToInstances(raw);
}

async function syncTier1EmbeddedKeyValueField(params: {
  schemaId: string;
  entity: Record<string, unknown>;
  field: FormField;
  instances: ListInputChecklistInstance[];
  definitions: KeyValueInputItem[];
}): Promise<FieldValueRelationUpsertSpec[]> {
  const { schemaId, entity, field, instances, definitions } = params;
  const fieldName = String(field.name ?? '').trim();
  const parentFieldId = String(field.id ?? fieldName).trim();
  const specs: FieldValueRelationUpsertSpec[] = [];

  const minimizedInstances = minimizeChecklistInstancesForStorage(instances, definitions);
  entity[fieldName] = instancesToKeyValueFieldArray(minimizedInstances);

  const pickerRows = activePickerRows(definitions);
  for (const instance of minimizedInstances) {
    for (const row of pickerRows) {
      const subRowKey = String(row.key).trim();
      const rawValue = instance.values[subRowKey];
      const pickerField = checklistRowToPickerField(row);
      const compositeFieldId = encodeKeyValueCompositeFieldId(
        parentFieldId,
        instance.id,
        subRowKey,
      );

      const spec = await buildFieldValueRelationUpsertSpec({
        schemaId,
        sourceSchema: schemaId,
        sourceId: String(entity.id),
        entity,
        field: pickerField,
        rawValue,
        relationFieldId: compositeFieldId,
      });
      if (spec) {
        specs.push(spec);
      }
    }
  }

  return specs;
}

function upsertKeyValueDataNode(node: Record<string, unknown>): string {
  const nodeId = String(node.id ?? '').trim() || ulid();
  const allNodes = readSchemaData<Record<string, unknown>>(KEY_VALUE_DATA_SCHEMA_ID);
  const index = allNodes.findIndex((entry) => String(entry.id) === nodeId);
  const nextNode = { ...node, id: nodeId };

  if (index >= 0) {
    allNodes[index] = { ...allNodes[index], ...nextNode };
  } else {
    allNodes.push(nextNode);
  }

  writeSchemaData(KEY_VALUE_DATA_SCHEMA_ID, allNodes);
  return nodeId;
}

function deleteKeyValueDataNodes(nodeIds: string[]): void {
  softDeleteKeyValueDataNodes(nodeIds);
}

async function syncTier2GraphKeyValueField(params: {
  schemaId: string;
  entity: Record<string, unknown>;
  field: FormField;
  instances: ListInputChecklistInstance[];
  definitions: KeyValueInputItem[];
  checklistGroupId: string;
}): Promise<{
  fieldValueSpecs: FieldValueRelationUpsertSpec[];
  kvSpec: KeyValueDataRelationUpsertSpec;
  orphanedTargetIds: string[];
}> {
  const { schemaId, entity, field, instances, definitions, checklistGroupId } = params;
  const fieldName = String(field.name ?? '').trim();
  const parentFieldId = String(field.id ?? fieldName).trim();
  const parentId = String(entity.id);
  const fieldValueSpecs: FieldValueRelationUpsertSpec[] = [];

  const existingEdges = getRelationsBySource(schemaId, parentId).filter(
    (rel) =>
      rel.relationTypeId === RELATION_TYPE_HAS_KEY_VALUE_DATA &&
      rel.fieldId === parentFieldId &&
      rel.inactive !== true,
  );

  const instanceIdToTargetId = new Map<string, string>();
  for (const edge of existingEdges) {
    if (edge.instanceId && edge.targetId) {
      instanceIdToTargetId.set(String(edge.instanceId), String(edge.targetId));
    }
  }

  const minimizedInstances = minimizeChecklistInstancesForStorage(instances, definitions);
  const rowPayloads: Array<{
    targetSchema: string;
    targetId: string;
    sortOrder: number;
    instanceId: string;
  }> = [];
  const usedTargetIds = new Set<string>();

  for (let sortOrder = 0; sortOrder < minimizedInstances.length; sortOrder += 1) {
    const instance = minimizedInstances[sortOrder];
    const targetId = instanceIdToTargetId.get(instance.id) ?? ulid();
    usedTargetIds.add(targetId);

    const { scalars, pickers } = splitScalarsAndPickers(instance.values, definitions);
    upsertKeyValueDataNode({
      id: targetId,
      parentSchemaId: schemaId,
      parentFieldId,
      parentInstanceId: parentId,
      checklistGroupId,
      instanceId: instance.id,
      ...scalars,
      ...Object.fromEntries(
        pickers.map(({ subRowKey, value }) => [subRowKey, value]),
      ),
    });

    for (const { subRowKey, row, value } of pickers) {
      const pickerField = checklistRowToPickerField(row);
      const spec = await buildFieldValueRelationUpsertSpec({
        schemaId,
        sourceSchema: KEY_VALUE_DATA_SCHEMA_ID,
        sourceId: targetId,
        entity: { ...scalars, id: targetId },
        field: pickerField,
        rawValue: value,
        relationFieldId: subRowKey,
      });
      if (spec) {
        fieldValueSpecs.push(spec);
      }
    }

    rowPayloads.push({
      targetSchema: KEY_VALUE_DATA_SCHEMA_ID,
      targetId,
      sortOrder,
      instanceId: instance.id,
    });
  }

  const orphanedTargetIds = existingEdges
    .map((edge) => String(edge.targetId))
    .filter((targetId) => !usedTargetIds.has(targetId));

  delete entity[fieldName];
  return {
    fieldValueSpecs,
    kvSpec: {
      sourceSchema: schemaId,
      sourceId: parentId,
      fieldId: parentFieldId,
      rows: rowPayloads,
    },
    orphanedTargetIds,
  };
}

/** Extract key-value field payloads from a write request before minimize/strip. */
export function extractKeyValueFieldValues(params: {
  schema: FormSchema;
  data: Record<string, unknown>;
}): Record<string, unknown> {
  const { schema, data } = params;
  const values: Record<string, unknown> = {};

  for (const field of schema.fields || []) {
    if (!isKeyValueFieldComponent(field)) {
      continue;
    }
    const fieldName = String(field.name ?? '').trim();
    if (!fieldName || !Object.prototype.hasOwnProperty.call(data, fieldName)) {
      continue;
    }
    values[fieldName] = data[fieldName];
  }

  return values;
}

/**
 * Sync key-value fields after parent create/update (Tier 1 embedded + Tier 2 graph).
 * Pass `keyValueSource` with pre-minimize request payload for full picker values.
 */
export async function syncKeyValueFieldsForEntity(params: {
  schemaId: string;
  entity: Record<string, unknown>;
  keyValueSource?: Record<string, unknown>;
}): Promise<{ entity: Record<string, unknown>; relations: DataRelation[] }> {
  const { schemaId, keyValueSource } = params;
  const entity = { ...params.entity };

  if (!entity.id) {
    return { entity, relations: [] };
  }

  const schema = await getSchemaById(schemaId);
  const fieldValueUpserts: FieldValueRelationUpsertSpec[] = [];
  const keyValueDataUpserts: KeyValueDataRelationUpsertSpec[] = [];
  const orphanedKvNodeIds: string[] = [];

  for (const field of schema.fields || []) {
    if (!isKeyValueFieldComponent(field)) {
      continue;
    }

    if (isKeyValueDefinitionStorageField(field)) {
      continue;
    }

    const fieldName = String(field.name ?? '').trim();
    if (!fieldName) {
      continue;
    }

    const instances = readKeyValueFieldInstances(entity, fieldName, keyValueSource);
    const tier = resolveKeyValueStorageTier(field, schema);
    const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
    const checklistGroupId = String(referenceEntityId ?? '').trim();

    if (tier === 'embedded') {
      if (!instances.length) {
        entity[fieldName] = [];
        continue;
      }
      const definitions = checklistGroupId ? loadChecklistDefinitions(checklistGroupId) : [];
      fieldValueUpserts.push(
        ...(await syncTier1EmbeddedKeyValueField({
          schemaId,
          entity,
          field,
          instances,
          definitions,
        })),
      );
      continue;
    }

    if (!instances.length) {
      const parentFieldId = String(field.id ?? fieldName).trim();
      const existingEdges = getRelationsBySource(schemaId, String(entity.id)).filter(
        (rel) =>
          rel.relationTypeId === RELATION_TYPE_HAS_KEY_VALUE_DATA &&
          rel.fieldId === parentFieldId,
      );
      orphanedKvNodeIds.push(...existingEdges.map((edge) => String(edge.targetId)));
      keyValueDataUpserts.push({
        sourceSchema: schemaId,
        sourceId: String(entity.id),
        fieldId: parentFieldId,
        rows: [],
      });
      delete entity[fieldName];
      continue;
    }

    const definitions = checklistGroupId ? loadChecklistDefinitions(checklistGroupId) : [];
    const tier2 = await syncTier2GraphKeyValueField({
      schemaId,
      entity,
      field,
      instances,
      definitions,
      checklistGroupId,
    });
    fieldValueUpserts.push(...tier2.fieldValueSpecs);
    keyValueDataUpserts.push(tier2.kvSpec);
    orphanedKvNodeIds.push(...tier2.orphanedTargetIds);
  }

  if (orphanedKvNodeIds.length) {
    deleteKeyValueDataNodes(orphanedKvNodeIds);
  }

  const relations =
    fieldValueUpserts.length || keyValueDataUpserts.length
      ? commitRelationUpserts({
          fieldValueUpserts,
          keyValueDataUpserts,
        })
      : [];

  return { entity, relations };
}

function hydrateTier1Field(params: {
  entity: Record<string, unknown>;
  field: FormField;
  parentRelations: DataRelation[];
  batch: KeyValueHydrateBatchContext;
}): ListInputChecklistInstance[] {
  const { entity, field, parentRelations, batch } = params;
  const fieldName = String(field.name ?? '').trim();
  const parentFieldId = String(field.id ?? fieldName).trim();
  const instances = normalizeKeyValueFieldToInstances(entity[fieldName]);
  if (!instances.length) {
    return [];
  }

  const compositeRelations = parentRelations.filter(
    (rel) =>
      rel.relationTypeId === 'HAS_FIELD_VALUE' &&
      rel.inactive !== true &&
      isKeyValueCompositeFieldId(rel.fieldId) &&
      decodeKeyValueCompositeFieldId(String(rel.fieldId))?.parentFieldId === parentFieldId,
  );

  if (!compositeRelations.length) {
    return instances;
  }

  const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
  const definitions = resolveChecklistDefinitions(
    referenceEntityId ? String(referenceEntityId) : undefined,
    batch.checklistByGroupId,
  );
  const rowByKey = new Map(
    definitions.map((row) => [String(row.key ?? '').trim(), row]),
  );

  return instances.map((instance) => {
    const nextValues = { ...instance.values };

    for (const rel of compositeRelations) {
      const decoded = decodeKeyValueCompositeFieldId(String(rel.fieldId));
      if (!decoded || decoded.instanceId !== instance.id) {
        continue;
      }

      const row = rowByKey.get(decoded.subRowKey);
      const storedRaw = nextValues[decoded.subRowKey];
      nextValues[decoded.subRowKey] = mapRelationsToPickerOptions({
        context: batch.pickerContext,
        relations: [rel],
        storedRawValue: storedRaw,
        isMultiSelect: row ? isMultiSelectChecklistRow(row) : true,
      });
    }

    return { id: instance.id, values: nextValues };
  });
}

function hydrateTier2Field(params: {
  field: FormField;
  parentRelations: DataRelation[];
  batch: KeyValueHydrateBatchContext;
}): ListInputChecklistInstance[] {
  const { field, parentRelations, batch } = params;
  const fieldName = String(field.name ?? '').trim();
  const parentFieldId = String(field.id ?? fieldName).trim();

  const kvEdges = parentRelations
    .filter(
      (rel) =>
        rel.relationTypeId === RELATION_TYPE_HAS_KEY_VALUE_DATA &&
        rel.fieldId === parentFieldId &&
        rel.inactive !== true,
    )
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  if (!kvEdges.length) {
    return [];
  }

  const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
  const definitions = resolveChecklistDefinitions(
    referenceEntityId ? String(referenceEntityId) : undefined,
    batch.checklistByGroupId,
  );
  const pickerRows = activePickerRows(definitions);

  const instances: ListInputChecklistInstance[] = [];

  for (const edge of kvEdges) {
    const node = batch.kvNodesById.get(String(edge.targetId));
    if (!node) {
      continue;
    }

    const instanceId = String(edge.instanceId ?? node.instanceId ?? edge.targetId);
    const values: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(node)) {
      if (!KEY_VALUE_DATA_NODE_META_KEYS.has(key)) {
        values[key] = value;
      }
    }

    const rowRelations = (batch.kvRowRelationsByNodeId.get(String(edge.targetId)) ?? []).filter(
      (rel) => rel.relationTypeId === 'HAS_FIELD_VALUE' && rel.inactive !== true,
    );

    for (const row of pickerRows) {
      const subRowKey = String(row.key).trim();
      const relsForRow = rowRelations.filter((rel) => rel.fieldId === subRowKey);
      if (!relsForRow.length) {
        continue;
      }
      values[subRowKey] = mapRelationsToPickerOptions({
        context: batch.pickerContext,
        relations: relsForRow,
        storedRawValue: values[subRowKey],
        isMultiSelect: isMultiSelectChecklistRow(row),
      });
    }

    instances.push({ id: instanceId, values });
  }

  return instances;
}

function hydrateEntityKeyValueFields(
  entity: Record<string, unknown>,
  batch: KeyValueHydrateBatchContext,
): Record<string, unknown> {
  const hydrated = { ...entity };
  const entityId = String(entity.id ?? '');
  if (!entityId) {
    return hydrated;
  }

  const parentRelations = batch.relationsByParentId.get(entityId) ?? [];

  for (const field of batch.schema.fields || []) {
    if (!isKeyValueFieldComponent(field)) {
      continue;
    }

    if (isKeyValueDefinitionStorageField(field)) {
      continue;
    }

    const fieldName = String(field.name ?? '').trim();
    if (!fieldName) {
      continue;
    }

    const tier = resolveKeyValueStorageTier(field, batch.schema);

    if (tier === 'graph') {
      const fromEdges = hydrateTier2Field({
        field,
        parentRelations,
        batch,
      });
      if (fromEdges.length) {
        hydrated[fieldName] = fromEdges;
        continue;
      }
    }

    const embedded = hydrateTier1Field({
      entity: hydrated,
      field,
      parentRelations,
      batch,
    });
    if (embedded.length) {
      hydrated[fieldName] = embedded;
      continue;
    }

    const normalized = normalizeKeyValueFieldToInstances(hydrated[fieldName]);
    if (normalized.length) {
      hydrated[fieldName] = normalized;
    }
  }

  return hydrated;
}

/**
 * Batch hydrate key-value fields for many entities (one relations read, shared picker context).
 */
export async function hydrateEntitiesKeyValueFieldsFromRelations(params: {
  schemaId: string;
  entities: Record<string, unknown>[];
}): Promise<Record<string, unknown>[]> {
  const { schemaId, entities } = params;
  if (!entities.length) {
    return entities;
  }

  const batch = await createKeyValueHydrateBatchContext(schemaId, entities);
  if (!batch) {
    return entities;
  }

  return entities.map((entity) => hydrateEntityKeyValueFields(entity, batch));
}

/**
 * Hydrate key-value fields from relations (Tier 1 composite + Tier 2 graph edges).
 * Sets `entity[fieldName]` to always-array `[{ id, values }, ...]`.
 */
export async function hydrateKeyValueFieldsFromRelations(params: {
  schemaId: string;
  entity: Record<string, unknown>;
  batch?: KeyValueHydrateBatchContext;
}): Promise<Record<string, unknown>> {
  const { schemaId, entity, batch } = params;

  if (!entity.id) {
    return entity;
  }

  const resolvedBatch =
    batch ?? (await createKeyValueHydrateBatchContext(schemaId, [entity]));
  if (!resolvedBatch) {
    return entity;
  }

  return hydrateEntityKeyValueFields(entity, resolvedBatch);
}

/** Minimize key-value fields in entity; Tier 2 fields are stripped after sync. */
export function minimizeKeyValueFieldsForStorage(params: {
  schema: FormSchema;
  data: Record<string, unknown>;
}): Record<string, unknown> {
  const { schema } = params;
  const minimized = { ...params.data };

  for (const field of schema.fields || []) {
    if (!isKeyValueFieldComponent(field)) {
      continue;
    }
    const fieldName = String(field.name ?? '').trim();
    if (!fieldName || !Object.prototype.hasOwnProperty.call(minimized, fieldName)) {
      continue;
    }

    if (resolveKeyValueStorageTier(field, schema) === 'graph') {
      continue;
    }

    const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
    const groupId = String(referenceEntityId ?? '').trim();
    if (!groupId || groupId.includes('{{')) {
      continue;
    }
    const definitions = loadChecklistDefinitions(groupId);
    if (!definitions.length) {
      continue;
    }
    minimized[fieldName] = minimizeKeyValueFieldPayloadForStorage(
      minimized[fieldName],
      definitions,
    );
  }

  return minimized;
}
