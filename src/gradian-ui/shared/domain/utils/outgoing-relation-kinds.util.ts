import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import { KEY_VALUE_DATA_SCHEMA_ID } from '@/gradian-ui/shared/constants/key-value-relations.constants';
import { isRelationSoftDeleted } from './entity-deleted.util';

export const RELATION_TYPE_HAS_FIELD_VALUE = 'HAS_FIELD_VALUE';

export type FieldTranslation = Array<Record<string, string>>;

export interface OutgoingRelationKind {
  targetSchema: string;
  relationTypeId: string;
  fieldId?: string;
  field?: FieldTranslation;
}

type SchemaFieldLike = {
  id?: string;
  component?: string;
  targetSchema?: string;
  relationTo?: string;
  label?: string | Array<Record<string, string>>;
  translations?: FieldTranslation;
};

export function outgoingRelationKindKey(
  row: Pick<OutgoingRelationKind, 'targetSchema' | 'relationTypeId' | 'fieldId'>,
): string {
  return `${row.targetSchema}\0${row.relationTypeId}\0${row.fieldId ?? ''}`;
}

/** Stable select value for relation-kind dropdowns (includes picker fieldId when present). */
export function outgoingRelationKindSelectValue(
  row: Pick<OutgoingRelationKind, 'targetSchema' | 'relationTypeId' | 'fieldId'>,
): string {
  const fieldId = String(row.fieldId ?? '').trim();
  return fieldId
    ? `${row.targetSchema}__${row.relationTypeId}__${fieldId}`
    : `${row.targetSchema}__${row.relationTypeId}`;
}

export function parseOutgoingRelationKindSelectValue(value: string): {
  targetSchema: string;
  relationTypeId: string;
  fieldId?: string;
} | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const triple = trimmed.match(/^(.+)__(.+)__(.+)$/);
  if (triple) {
    return {
      targetSchema: triple[1],
      relationTypeId: triple[2],
      fieldId: triple[3],
    };
  }
  const pair = trimmed.match(/^(.+)__(.+)$/);
  if (!pair) return null;
  return { targetSchema: pair[1], relationTypeId: pair[2] };
}

export function buildOutgoingRelationKindSelectOptions(
  kinds: OutgoingRelationKind[],
  resolveLabel: (kind: OutgoingRelationKind) => string,
): Array<{ value: string; label: string }> {
  const map = new Map<string, { value: string; label: string }>();
  for (const kind of kinds) {
    const value = outgoingRelationKindSelectValue(kind);
    if (!map.has(value)) {
      map.set(value, { value, label: resolveLabel(kind) });
    }
  }
  return Array.from(map.values());
}

export function extractFieldTranslations(field: {
  translations?: FieldTranslation;
  label?: unknown;
}): FieldTranslation | undefined {
  if (Array.isArray(field.translations) && field.translations.length > 0) {
    return field.translations;
  }
  if (Array.isArray(field.label) && field.label.length > 0) {
    return field.label as FieldTranslation;
  }
  if (field.label && String(field.label).trim() && String(field.label) !== '[object Object]') {
    return [{ en: String(field.label).trim() }];
  }
  return undefined;
}

function resolvePickerTargetSchema(field: SchemaFieldLike): string {
  return String(field.targetSchema ?? field.relationTo ?? '').trim();
}

function isPickerLikeField(field: SchemaFieldLike): boolean {
  const component = String(field.component ?? '').trim().toLowerCase();
  if (component === 'picker' || component === 'relation-picker') return true;
  return !!resolvePickerTargetSchema(field);
}

/** Build HAS_FIELD_VALUE outgoing kinds from schema picker / targetSchema fields. */
export function pickerFieldsToOutgoingKinds(
  fields: SchemaFieldLike[] | undefined,
): OutgoingRelationKind[] {
  if (!fields?.length) return [];

  const rows: OutgoingRelationKind[] = [];
  for (const field of fields) {
    if (!field?.id || !isPickerLikeField(field)) continue;
    const targetSchema = resolvePickerTargetSchema(field);
    if (!targetSchema) continue;
    rows.push({
      targetSchema,
      relationTypeId: RELATION_TYPE_HAS_FIELD_VALUE,
      fieldId: field.id,
      field: extractFieldTranslations(field),
    });
  }
  return rows;
}

/** Distinct outgoing kinds from instance relation rows (schema-level edges only). */
export function relationRowsToOutgoingKinds(relations: DataRelation[], sourceSchema: string): OutgoingRelationKind[] {
  const map = new Map<string, OutgoingRelationKind>();
  for (const r of relations) {
    if (isRelationSoftDeleted(r)) continue;
    if (r.sourceSchema !== sourceSchema) continue;
    const targetSchema = String(r.targetSchema ?? '').trim();
    const relationTypeId = String(r.relationTypeId ?? '').trim();
    if (!targetSchema || !relationTypeId) continue;
    if (relationTypeId === RELATION_TYPE_HAS_FIELD_VALUE) continue;
    const row: OutgoingRelationKind = { targetSchema, relationTypeId };
    const key = outgoingRelationKindKey(row);
    if (!map.has(key)) map.set(key, row);
  }
  return Array.from(map.values());
}

export function mergeOutgoingRelationKinds(
  schemaKinds: OutgoingRelationKind[],
  relationKinds: OutgoingRelationKind[],
): OutgoingRelationKind[] {
  const map = new Map<string, OutgoingRelationKind>();
  for (const row of relationKinds) {
    map.set(outgoingRelationKindKey(row), row);
  }
  for (const row of schemaKinds) {
    map.set(outgoingRelationKindKey(row), row);
  }
  const list = Array.from(map.values());
  list.sort((a, b) => {
    const c = a.targetSchema.localeCompare(b.targetSchema);
    if (c !== 0) return c;
    const d = a.relationTypeId.localeCompare(b.relationTypeId);
    if (d !== 0) return d;
    return String(a.fieldId ?? '').localeCompare(String(b.fieldId ?? ''));
  });
  return list;
}

export function buildOutgoingRelationKindsForSchema(
  sourceSchema: string,
  relations: DataRelation[],
  schema?: FormSchema | null,
): OutgoingRelationKind[] {
  const fromRelations = relationRowsToOutgoingKinds(relations, sourceSchema);
  const fromFields = pickerFieldsToOutgoingKinds(schema?.fields);
  return mergeOutgoingRelationKinds(fromFields, fromRelations);
}

type KeyValueChecklistDefinitionLike = {
  key?: string;
  label?: unknown;
  componentType?: string;
  enabled?: boolean;
  inactive?: boolean;
  fieldConfig?: { targetSchema?: string; referenceSchema?: string };
};

const KEY_VALUE_PICKER_COMPONENTS = new Set([
  'select',
  'picker',
  'popup-picker',
  'popuppicker',
  'popup-picker-input',
  'pickerinput',
  'picker-input',
  'checkbox-list',
  'checkboxlist',
  'checkbox_list',
]);

function normalizeKeyValueComponentType(componentType?: string): string {
  return (componentType || 'text').trim().toLowerCase().replace(/_/g, '-');
}

function isKeyValueSubFieldPickerLike(row: KeyValueChecklistDefinitionLike): boolean {
  const componentId = normalizeKeyValueComponentType(row.componentType);
  if (KEY_VALUE_PICKER_COMPONENTS.has(componentId)) return true;
  const fieldConfig = row.fieldConfig ?? {};
  return Boolean(String(fieldConfig.targetSchema ?? '').trim() || String(fieldConfig.referenceSchema ?? '').trim());
}

/** Distinct HAS_FIELD_VALUE outgoing kinds for one entity instance. */
export function instanceHasFieldValueOutgoingKinds(
  relations: DataRelation[],
  sourceSchema: string,
  sourceId: string,
): OutgoingRelationKind[] {
  const map = new Map<string, OutgoingRelationKind>();
  const normalizedSourceId = sourceId.trim();
  if (!normalizedSourceId) return [];

  for (const relation of relations) {
    if (isRelationSoftDeleted(relation)) continue;
    if (relation.sourceSchema !== sourceSchema) continue;
    if (String(relation.sourceId ?? '').trim() !== normalizedSourceId) continue;
    if (relation.relationTypeId !== RELATION_TYPE_HAS_FIELD_VALUE) continue;

    const targetSchema = String(relation.targetSchema ?? '').trim();
    if (!targetSchema) continue;

    const fieldId = String(relation.fieldId ?? '').trim();
    const row: OutgoingRelationKind = {
      targetSchema,
      relationTypeId: RELATION_TYPE_HAS_FIELD_VALUE,
      ...(fieldId ? { fieldId } : {}),
    };
    map.set(outgoingRelationKindKey(row), row);
  }

  return Array.from(map.values());
}

/** Build picker outgoing kinds from a referenced checklist-group definition. */
export function keyValueChecklistFieldsToOutgoingKinds(
  definitions: KeyValueChecklistDefinitionLike[],
): OutgoingRelationKind[] {
  const rows: OutgoingRelationKind[] = [];

  for (const row of definitions) {
    if (row.enabled === false || row.inactive === true) continue;
    if (!isKeyValueSubFieldPickerLike(row)) continue;

    const key = String(row.key ?? '').trim();
    const targetSchema = String(row.fieldConfig?.targetSchema ?? '').trim();
    if (!key || !targetSchema) continue;

    rows.push({
      targetSchema,
      relationTypeId: RELATION_TYPE_HAS_FIELD_VALUE,
      fieldId: key,
      field: extractFieldTranslations({ label: row.label }),
    });
  }

  return rows;
}

export function enrichOutgoingKindsWithKeyValueFieldLabels(
  kinds: OutgoingRelationKind[],
  definitions: KeyValueChecklistDefinitionLike[],
): OutgoingRelationKind[] {
  const defByKey = new Map(
    definitions
      .map((row) => [String(row.key ?? '').trim(), row] as const)
      .filter(([key]) => Boolean(key)),
  );

  return kinds.map((kind) => {
    const fieldId = String(kind.fieldId ?? '').trim();
    if (!fieldId) return kind;
    const definition = defByKey.get(fieldId);
    if (!definition) return kind;
    const field = extractFieldTranslations({ label: definition.label });
    return field ? { ...kind, field } : kind;
  });
}

/** Merge Tier-2 key-value-data instance picker kinds into schema-level outgoing kinds. */
export function mergeKeyValueDataInstanceOutgoingKinds(
  baseKinds: OutgoingRelationKind[],
  relations: DataRelation[],
  sourceId: string,
  checklistDefinitions: KeyValueChecklistDefinitionLike[] = [],
): OutgoingRelationKind[] {
  const fromDefinitions = keyValueChecklistFieldsToOutgoingKinds(checklistDefinitions);
  const fromInstance = instanceHasFieldValueOutgoingKinds(
    relations,
    KEY_VALUE_DATA_SCHEMA_ID,
    sourceId,
  );

  const instanceKinds = mergeOutgoingRelationKinds(
    enrichOutgoingKindsWithKeyValueFieldLabels(fromDefinitions, checklistDefinitions),
    enrichOutgoingKindsWithKeyValueFieldLabels(fromInstance, checklistDefinitions),
  );

  return mergeOutgoingRelationKinds(instanceKinds, baseKinds);
}
