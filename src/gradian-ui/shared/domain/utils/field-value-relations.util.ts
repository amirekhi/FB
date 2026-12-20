// Utilities for synchronizing HAS_FIELD_VALUE relations based on form submissions
// SERVER-ONLY: intended to be used from API routes after main entity create/update.
import 'server-only';

import { FormSchema, DataRelation } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaById } from '@/gradian-ui/schema-manager/utils/schema-registry.server';
import {
  commitRelationUpserts,
  type FieldValueRelationUpsertSpec,
  upsertFieldValueRelations,
} from './relations-storage.util';
import { readAllRelations } from './relations-storage.util';
import {
  externalNodePickerId,
  upsertExternalNodeFromOption,
} from './external-nodes.util';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import {
  isTranslationArray,
  resolveFromTranslationsArray,
  recordToTranslationArray,
  translationArrayToRecord,
  getDefaultLanguage,
} from '@/gradian-ui/shared/utils/translation-utils';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';
import { resolveWhiteboardFieldId } from '@/gradian-ui/shared/utils/whiteboard-field-value.util';
import { minimizePickerStorageValue, minimizeKeyValueFieldPayloadForStorage } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { isKeyValueFieldComponent } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { resolveKeyValueInputFieldProps } from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import {
  getSingleValueByRole,
  getValueByRole,
} from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import { readSchemaData } from './data-storage.util';

type NormalizedOptionLike = {
  id?: string | number;
  label?: string;
  icon?: string;
  color?: string;
  url?: string;
  metadata?: any;
};

function optionUrlFromValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function toArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Coerce option id/label to a string. Handles primitives and translation-style objects
 * (e.g. [{ en: "x" }, { fa: "y" }] or { en: "x", fa: "y" }) so we never persist "[object object]".
 */
function optionValueToString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const v = Object.values(first)[0];
      if (typeof v === 'string') return v;
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const v = Object.values(value)[0];
    if (typeof v === 'string') return v;
  }
  return String(value);
}

function extractIdFromRelatedRoute(value: unknown, expectedSchemaId: string): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const routePrefix = `/page/${expectedSchemaId}/`;
  const idx = trimmed.indexOf(routePrefix);
  if (idx === -1) return null;
  const afterPrefix = trimmed.slice(idx + routePrefix.length);
  const targetId = afterPrefix.split(/[/?#]/)[0]?.trim();
  return targetId ? targetId : null;
}

const GRAPH_DESIGNERS_SCHEMA_ID = 'graph-designers';
const WHITEBOARDS_SCHEMA_ID = 'whiteboards';

/**
 * Extract relation-supporting field values from form data or entity.
 * Returns a map of fieldName -> value for fields that support HAS_FIELD_VALUE relations.
 * Supports: picker, select, checkbox-list, radio, toggle-group
 */
export function extractPickerFieldValues(params: {
  schema: FormSchema;
  data: any;
}): Record<string, any> {
  const { schema, data } = params;
  const pickerValues: Record<string, any> = {};

  const relationFields = (schema.fields || []).filter(
    (field) => shouldCreateFieldValueRelations(field),
  );

  for (const field of relationFields) {
    const fieldName = (field as any).name as string;
    const value = data[fieldName];
    if (value !== null && value !== undefined && value !== '') {
      pickerValues[fieldName] = value;
    }
  }

  return pickerValues;
}

/**
 * Convert relation-supporting field values to minimal `[{ id }, …]` format for tracing.
 * Display data is resolved from HAS_FIELD_VALUE relations / target nodes on read.
 * Also minimizes nested picker/select values inside repeating key-value / checklist fields.
 * Supports: picker, select, checkbox-list, radio, toggle-group
 */
export function minimizePickerFieldValues(params: {
  schema: FormSchema;
  data: any;
}): any {
  const { schema, data } = params;
  const minimized = { ...data };

  const relationFields = (schema.fields || []).filter(
    (field) => shouldCreateFieldValueRelations(field),
  );

  for (const field of relationFields) {
    const fieldName = (field as any).name as string;
    if (!fieldName || !Object.prototype.hasOwnProperty.call(minimized, fieldName)) {
      continue;
    }
    minimized[fieldName] = minimizePickerStorageValue(minimized[fieldName]);
  }

  for (const field of schema.fields || []) {
    if (!isKeyValueFieldComponent(field)) {
      continue;
    }
    const fieldName = (field as { name?: string }).name;
    if (!fieldName || !Object.prototype.hasOwnProperty.call(minimized, fieldName)) {
      continue;
    }
    const { referenceEntityId } = resolveKeyValueInputFieldProps(field);
    const groupId = String(referenceEntityId ?? '').trim();
    if (!groupId || groupId.includes('{{')) {
      continue;
    }
    const definitions = loadChecklistDefinitionsForMinimize(groupId);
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

function loadChecklistDefinitionsForMinimize(referenceEntityId: string): KeyValueInputItem[] {
  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const doc = rows.find((row) => String(row?.id ?? '') === referenceEntityId);
  const checklist = doc?.checklist;
  return Array.isArray(checklist) ? (checklist as KeyValueInputItem[]) : [];
}

/**
 * @deprecated Use minimizePickerFieldValues instead
 * Remove picker field values from data object (for relations-only storage).
 */
export function removePickerFieldValues(params: {
  schema: FormSchema;
  data: any;
}): any {
  return minimizePickerFieldValues(params);
}

/**
 * Check if a field component type should create HAS_FIELD_VALUE relations.
 * Supports: picker, select, checkbox-list, radio, toggle-group
 */
function shouldCreateFieldValueRelations(field: any): boolean {
  const component = field.component;
  const supportedComponents = [
    'picker',
    'popup-picker',
    'popuppicker',
    'popup-picker-input',
    'pickerinput',
    'select',
    'checkbox-list',
    'checkboxlist',
    'checkbox_list',
    'radio',
    'radio-group',
    'radiogroup',
    'toggle-group',
    'togglegroup',
    'graph',
    'template-designer',
    'whiteboard',
  ];
  return supportedComponents.includes(component) && (field as any).name;
}

function relationTypeForField(field: any): string {
  if (field?.component === 'graph') return 'HAS_GRAPH';
  if (field?.component === 'template-designer') return 'HAS_TEMPLATE';
  if (field?.component === 'whiteboard') return 'HAS_WHITEBOARD';
  return 'HAS_FIELD_VALUE';
}

function isPickerFieldMultiSelect(field: { component?: string }): boolean {
  const component = field.component;
  return component === 'picker' || component === 'checkbox-list';
}

/**
 * Build a field-value relation upsert spec (no I/O on relations file).
 */
export async function buildFieldValueRelationUpsertSpec(params: {
  schemaId: string;
  sourceSchema: string;
  sourceId: string;
  entity: Record<string, unknown>;
  field: any;
  rawValue: unknown;
  relationFieldId: string;
}): Promise<FieldValueRelationUpsertSpec | null> {
  const { schemaId, sourceSchema, sourceId, entity, field, rawValue, relationFieldId } = params;

  const schema: FormSchema = await getSchemaById(schemaId);
  const fieldId = relationFieldId;
    const rawTargetSchemaId = (field as any).targetSchema as string | undefined;
    const sourceUrl = (field as any).sourceUrl as string | undefined;
    const referenceEntityId = (field as any).referenceEntityId as string | undefined;
    const fieldOptions = (field as any).options as Array<{ id?: string; label?: string; value?: string; icon?: string; color?: string; url?: string }> | undefined;

    // Resolve dynamic targetSchema (e.g., "{{formData.resourceType}}") using entity data
    const targetSchemaId = rawTargetSchemaId
      ? replaceDynamicContext(rawTargetSchemaId, { formSchema: schema, formData: entity })
      : undefined;

    // Lookup options: targetSchema=lookups + referenceEntityId → treat like external source (external_nodes)
    // Use a stable sourceUrl so options are stored and resolved like sourceUrl-based pickers
    let effectiveSourceUrl: string | undefined = sourceUrl;
    if (!effectiveSourceUrl && targetSchemaId === 'lookups' && referenceEntityId) {
      const resolvedLookupId = replaceDynamicContext(referenceEntityId, { formSchema: schema, formData: entity });
      if (resolvedLookupId && typeof resolvedLookupId === 'string' && !resolvedLookupId.includes('{{')) {
        effectiveSourceUrl = `lookup-options:${resolvedLookupId}`;
      }
    }

    // For single-select components (select, radio, toggle-group), convert to array
    // For multi-select components (picker, checkbox-list), already array or convert
    const isMultiSelect = field.component === 'picker' || 
                         field.component === 'checkbox-list';
    
    // Handle both single values and arrays for all components
    // If rawValue is already an array, use it directly (for both single and multi-select)
    // If rawValue is a single value, convert to array
    let options: Array<NormalizedOptionLike | string | number> = [];
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      options = [];
    } else if (Array.isArray(rawValue)) {
      // Already an array - use it directly (handles both [{id: ...}] and [id1, id2, ...])
      options = rawValue;
    } else {
      // Single value - wrap in array
      options = [rawValue];
    }

    // Build target list for relations
    const targets: Array<{ targetSchema: string; targetId: string }> = [];

    for (const option of options) {
      if (option === null || option === undefined) continue;

      // Graph fields: always link to graph-designers (targetSchema on field is sidebar schema only).
      if (field.component === 'graph') {
        const graphId = resolveGraphFieldId(option);
        if (graphId) {
          targets.push({
            targetSchema: GRAPH_DESIGNERS_SCHEMA_ID,
            targetId: graphId,
          });
        }
        continue;
      }

      // Template designer fields: always link to template-designers.
      if (field.component === 'template-designer') {
        const templateId = resolveGraphFieldId(option);
        if (templateId) {
          targets.push({
            targetSchema: 'template-designers',
            targetId: templateId,
          });
        }
        continue;
      }

      // Whiteboard fields: always link to whiteboards.
      if (field.component === 'whiteboard') {
        const whiteboardId = resolveWhiteboardFieldId(option);
        if (whiteboardId) {
          targets.push({
            targetSchema: WHITEBOARDS_SCHEMA_ID,
            targetId: whiteboardId,
          });
        }
        continue;
      }

      // Internal schema-based picker/select (exclude lookups: lookup options are stored as external_nodes)
      if (targetSchemaId && targetSchemaId !== 'lookups') {
        if (typeof option === 'string' || typeof option === 'number') {
          targets.push({
            targetSchema: targetSchemaId,
            targetId: String(option),
          });
        } else if (typeof option === 'object') {
          const id = option.id ?? (option as any).value;
          if (id) {
            targets.push({
              targetSchema: targetSchemaId,
              targetId: String(id),
            });
          }
        }
      } else if (effectiveSourceUrl) {
        // External URL or lookup-options → map into external_nodes
        if (typeof option === 'object') {
          const optionIdStr =
            optionValueToString((option as any).id) ||
            optionValueToString((option as any).value);
          const optionBusinessIdStr = optionValueToString((option as any).businessId);
          const optionLabelStr =
            optionValueToString((option as any).label) ||
            optionBusinessIdStr ||
            optionIdStr;
          if (!optionIdStr && !optionBusinessIdStr) continue;
          const optionUrl = optionUrlFromValue((option as any).url);
          const externalNode = upsertExternalNodeFromOption({
            sourceUrl: effectiveSourceUrl,
            option: {
              id: optionIdStr || optionBusinessIdStr,
              ...(optionBusinessIdStr ? { businessId: optionBusinessIdStr } : {}),
              label: optionLabelStr,
              icon: (option as any).icon,
              color: (option as any).color,
              ...(optionUrl ? { url: optionUrl } : {}),
              metadata: (option as any).metadata,
            },
          });

          targets.push({
            targetSchema: 'external_nodes',
            targetId: externalNode.id,
          });
        } else {
          const externalNode = upsertExternalNodeFromOption({
            sourceUrl: effectiveSourceUrl,
            option: {
              id: option as any,
              label: String(option),
            },
          });

          targets.push({
            targetSchema: 'external_nodes',
            targetId: externalNode.id,
          });
        }
      } else if (fieldOptions && Array.isArray(fieldOptions) && fieldOptions.length > 0) {
        // Field has options defined directly (select, checkbox-list, radio, toggle-group with static options)
        // Create relations to external_nodes for these options
        let optionId: string | undefined;
        let optionLabel: string | undefined;
        let optionIcon: string | undefined;
        let optionColor: string | undefined;
        let optionUrl: string | undefined;

        if (typeof option === 'string' || typeof option === 'number') {
          // Find the option in fieldOptions by id or value
          const foundOption = fieldOptions.find(
            (opt) => opt.id === String(option) || opt.value === String(option)
          );
          if (foundOption) {
            optionId = foundOption.id || foundOption.value || String(option);
            optionLabel = foundOption.label || optionId;
            optionIcon = foundOption.icon;
            optionColor = foundOption.color;
            optionUrl = optionUrlFromValue((foundOption as any).url);
          } else {
            // Use the value as-is if not found in options
            optionId = String(option);
            optionLabel = String(option);
          }
        } else if (typeof option === 'object' && option !== null) {
          // Option is already an object (e.g. enriched with translation array label); coerce to string to avoid "[object object]"
          optionId = optionValueToString((option as any).id) || optionValueToString((option as any).value) || undefined;
          optionLabel = optionValueToString((option as any).label) || optionId;
          optionIcon = (option as any).icon;
          optionColor = (option as any).color;
          optionUrl = optionUrlFromValue((option as any).url);
        }

        if (optionId) {
          // Create external node for this option
          const externalNode = upsertExternalNodeFromOption({
            sourceUrl: `field-options:${schemaId}:${fieldId}`, // Use a unique sourceUrl for field options
            option: {
              id: optionId,
              label: optionLabel || optionId,
              icon: optionIcon,
              color: optionColor,
              ...(optionUrl ? { url: optionUrl } : {}),
            },
          });

          targets.push({
            targetSchema: 'external_nodes',
            targetId: externalNode.id,
          });
        }
      }
    }

  if (!fieldId) {
    return null;
  }

  return {
    sourceSchema,
    sourceId: String(sourceId),
    relationTypeId: relationTypeForField(field),
    fieldId,
    targets,
  };
}

/**
 * Sync HAS_FIELD_VALUE for one field value on a source node (parent or key-value-data row).
 */
export async function syncHasFieldValueRelationsForRawField(params: {
  schemaId: string;
  sourceSchema: string;
  sourceId: string;
  entity: Record<string, unknown>;
  field: any;
  rawValue: unknown;
  relationFieldId: string;
}): Promise<DataRelation[]> {
  const spec = await buildFieldValueRelationUpsertSpec(params);
  if (!spec) {
    return [];
  }

  return upsertFieldValueRelations(spec);
}

/**
 * Synchronize HAS_FIELD_VALUE relations for all relation-supporting fields on a given entity.
 * Supports: picker, select, checkbox-list, radio, toggle-group
 * This should be called after the main entity is created or updated.
 * 
 * Note: This function reads field values from the entity/data object.
 * For relations-only storage, field values should be removed from the entity
 * after relations are created.
 */
export async function syncHasFieldValueRelationsForEntity(params: {
  schemaId: string;
  entity: any;
}): Promise<DataRelation[]> {
  const { schemaId, entity } = params;

  if (!entity || !entity.id) {
    return [];
  }

  const schema: FormSchema = await getSchemaById(schemaId);

  const relationFields = (schema.fields || []).filter(
    (field) => shouldCreateFieldValueRelations(field),
  );

  const specs: FieldValueRelationUpsertSpec[] = [];
  for (const field of relationFields) {
    const fieldName = (field as any).name as string;
    const fieldId = field.id || fieldName;
    const rawValue = entity[fieldName];

    const spec = await buildFieldValueRelationUpsertSpec({
      schemaId,
      sourceSchema: schemaId,
      sourceId: String(entity.id),
      entity,
      field,
      rawValue,
      relationFieldId: fieldId,
    });
    if (spec) {
      specs.push(spec);
    }
  }

  if (!specs.length) {
    return [];
  }

  const allRelations = commitRelationUpserts({ fieldValueUpserts: specs });
  const entityId = String(entity.id);
  return allRelations.filter(
    (rel) =>
      rel.sourceSchema === schemaId &&
      rel.sourceId === entityId &&
      (rel.relationTypeId === 'HAS_FIELD_VALUE' ||
        rel.relationTypeId === 'HAS_GRAPH' ||
        rel.relationTypeId === 'HAS_TEMPLATE' ||
        rel.relationTypeId === 'HAS_WHITEBOARD') &&
      rel.inactive !== true,
  );
}

/** Translation array format: [{ en: "x" }, { fa: "y" }]. Used for label when entity has multi-lang data. */
type LabelTranslationArray = Array<Record<string, string>>;

/**
 * Build display label as a translation array when the target entity has translatable fields
 * (e.g. users with firstName/lastName as translation arrays).
 * Returns null when no translation data is present so caller can fall back to string label.
 */
function buildLabelTranslationArray(
  targetSchema: FormSchema,
  targetEntity: Record<string, unknown>
): LabelTranslationArray | null {
  const defaultLang = getDefaultLanguage();
  const fields = (targetSchema.fields || []) as Array<{ role?: string; name?: string; order?: number }>;
  const titleFields = fields
    .filter((f) => f.role === 'title' && f.name)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  if (titleFields.length > 0) {
    const languages = new Set<string>();
    for (const f of titleFields) {
      const value = targetEntity[f.name!];
      if (isTranslationArray(value)) {
        const record = translationArrayToRecord(value);
        Object.keys(record).forEach((lang) => languages.add(lang));
      }
    }
    if (languages.size === 0) return null;
    const record: Record<string, string> = {};
    for (const lang of languages) {
      const parts = titleFields.map((f) => {
        const value = targetEntity[f.name!];
        if (isTranslationArray(value)) return resolveFromTranslationsArray(value, lang, defaultLang);
        if (typeof value === 'string' && value.trim()) return value.trim();
        return '';
      });
      const combined = parts.filter(Boolean).join(' ').trim();
      if (combined) record[lang] = combined;
    }
    if (Object.keys(record).length === 0) return null;
    return recordToTranslationArray(record);
  }

  const labelRaw = targetEntity.label ?? targetEntity.name ?? targetEntity.title;
  if (labelRaw != null && isTranslationArray(labelRaw)) return labelRaw;
  if (labelRaw != null && typeof labelRaw === 'object' && !Array.isArray(labelRaw)) {
    const entries = Object.entries(labelRaw).filter(
      ([, v]) => v != null && typeof v === 'string' && String(v).trim() !== ''
    );
    if (entries.length > 0) {
      const byLang = Object.fromEntries(entries.map(([k, v]) => [k, String(v).trim()]));
      return recordToTranslationArray(byLang);
    }
  }
  return null;
}

function resolvePickerFieldRelations(params: {
  field: { id?: string; name?: string; component?: string };
  fieldName: string;
  fieldId: string;
  hasFieldValueRelations: DataRelation[];
  relationsByFieldId: Record<string, DataRelation[]>;
  relationsByFieldName: Record<string, DataRelation[]>;
}): DataRelation[] {
  const { fieldName, fieldId, hasFieldValueRelations, relationsByFieldId, relationsByFieldName } =
    params;

  let fieldRelations = relationsByFieldId[fieldId] || [];
  if (fieldRelations.length === 0) {
    fieldRelations = relationsByFieldId[fieldName] || [];
  }
  if (fieldRelations.length === 0) {
    fieldRelations = relationsByFieldName[fieldName] || [];
  }
  if (fieldRelations.length === 0) {
    fieldRelations = hasFieldValueRelations.filter((rel) => {
      if (!rel.fieldId) return false;
      return (
        rel.fieldId === fieldName ||
        rel.fieldId === fieldId ||
        rel.fieldId.endsWith(`-${fieldName}`) ||
        rel.fieldId.endsWith(`_${fieldName}`) ||
        rel.fieldId.includes(fieldName)
      );
    });
  }

  return fieldRelations;
}

function applyPickerEnrichmentToEntity(params: {
  entity: Record<string, unknown>;
  relationFields: Array<{ id?: string; name?: string; component?: string }>;
  hasFieldValueRelations: DataRelation[];
  context: PickerEnrichmentContext;
}): Record<string, unknown> {
  const { entity, relationFields, hasFieldValueRelations, context } = params;

  if (!hasFieldValueRelations.length) {
    return entity;
  }

  const relationsByFieldId = hasFieldValueRelations.reduce<Record<string, DataRelation[]>>(
    (acc, rel) => {
      if (!rel.fieldId) return acc;
      if (!acc[rel.fieldId]) {
        acc[rel.fieldId] = [];
      }
      acc[rel.fieldId].push(rel);
      return acc;
    },
    {},
  );

  const relationsByFieldName = hasFieldValueRelations.reduce<Record<string, DataRelation[]>>(
    (acc, rel) => {
      if (!rel.fieldId) return acc;

      for (const field of relationFields) {
        const fieldName = (field as { name?: string }).name;
        const fieldIdFromField = field.id || fieldName;

        if (rel.fieldId === fieldIdFromField || rel.fieldId === fieldName) {
          if (fieldName) {
            if (!acc[fieldName]) {
              acc[fieldName] = [];
            }
            acc[fieldName].push(rel);
          }
          break;
        }

        if (
          fieldName &&
          (rel.fieldId.includes(fieldName) ||
            fieldName.includes(rel.fieldId) ||
            rel.fieldId.endsWith(fieldName) ||
            rel.fieldId.startsWith(fieldName))
        ) {
          if (!acc[fieldName]) {
            acc[fieldName] = [];
          }
          acc[fieldName].push(rel);
          break;
        }
      }

      return acc;
    },
    {},
  );

  const enrichedEntity = { ...entity };

  for (const field of relationFields) {
    const fieldName = (field as { name?: string }).name as string;
    if (!fieldName) continue;

    const fieldId = field.id || fieldName;
    const fieldRelations = resolvePickerFieldRelations({
      field,
      fieldName,
      fieldId,
      hasFieldValueRelations,
      relationsByFieldId,
      relationsByFieldName,
    });

    if (fieldRelations.length === 0) {
      const existingValue = enrichedEntity[fieldName];
      if (Array.isArray(existingValue) && existingValue.length > 0) {
        continue;
      }
      continue;
    }

    enrichedEntity[fieldName] = mapRelationsToPickerOptions({
      context,
      relations: fieldRelations,
      storedRawValue: enrichedEntity[fieldName],
      isMultiSelect: isPickerFieldMultiSelect(field),
    });
  }

  return enrichedEntity;
}

/**
 * Enrich entity picker fields with full data from HAS_FIELD_VALUE relations.
 */
export async function enrichEntityPickerFieldsFromRelations(params: {
  schemaId: string;
  entity: any;
}): Promise<any> {
  const { schemaId, entity } = params;

  if (!entity || !entity.id) {
    return entity;
  }

  const [enriched] = await enrichEntitiesPickerFieldsFromRelations({
    schemaId,
    entities: [entity],
  });
  return enriched ?? entity;
}

/**
 * Enrich multiple entities with picker field data from relations.
 * One relations read, one targeted target fetch, shared picker context.
 */
export async function enrichEntitiesPickerFieldsFromRelations(params: {
  schemaId: string;
  entities: any[];
}): Promise<any[]> {
  const { schemaId, entities } = params;

  if (!Array.isArray(entities) || entities.length === 0) {
    return entities;
  }

  try {
    const schema = await getSchemaById(schemaId);
    if (!schema) {
      return entities;
    }

    const relationFields = (schema.fields || []).filter((field) =>
      shouldCreateFieldValueRelations(field),
    );
    if (!relationFields.length) {
      return entities;
    }

    const entityIds = new Set(
      entities.map((entity) => String(entity?.id ?? '').trim()).filter(Boolean),
    );
    if (!entityIds.size) {
      return entities;
    }

    const allRelations = readAllRelations();
    const relationsByEntityId = new Map<string, DataRelation[]>();
    const allHasFieldValue: DataRelation[] = [];

    for (const rel of allRelations) {
      if (rel.sourceSchema !== schemaId || !entityIds.has(String(rel.sourceId))) {
        continue;
      }
      if (rel.relationTypeId !== 'HAS_FIELD_VALUE' || rel.inactive) {
        continue;
      }
      allHasFieldValue.push(rel);
      const bucket = relationsByEntityId.get(rel.sourceId) ?? [];
      bucket.push(rel);
      relationsByEntityId.set(rel.sourceId, bucket);
    }

    if (!allHasFieldValue.length) {
      return entities;
    }

    const context = await createPickerEnrichmentContext(allHasFieldValue);

    return entities.map((entity) => {
      if (!entity?.id) {
        return entity;
      }
      const hasFieldValueRelations = relationsByEntityId.get(String(entity.id)) ?? [];
      if (!hasFieldValueRelations.length) {
        return entity;
      }
      return applyPickerEnrichmentToEntity({
        entity,
        relationFields,
        hasFieldValueRelations,
        context,
      });
    });
  } catch (error) {
    console.warn('[enrichEntitiesPickerFieldsFromRelations] Failed to enrich entities:', error);
    return entities;
  }
}

export type PickerEnrichmentContext = {
  externalNodeMap: Map<string, Record<string, unknown>>;
  schemaEntityMap: Map<string, Map<string, Record<string, unknown>>>;
  schemaMap: Map<string, FormSchema>;
};

/** Load external nodes + target schema entities once for a set of HAS_FIELD_VALUE relations. */
export async function createPickerEnrichmentContext(
  relations: DataRelation[],
): Promise<PickerEnrichmentContext> {
  const { getExternalNodes } = await import('./external-nodes.util');
  const { BaseRepository } = await import('../repositories/base.repository');

  const externalNodes = getExternalNodes();
  const externalNodeMap = new Map(
    externalNodes.map((node) => [node.id, node as unknown as Record<string, unknown>]),
  );

  const activeRelations = relations.filter(
    (r) => r.relationTypeId === 'HAS_FIELD_VALUE' && r.inactive !== true,
  );

  const targetIdsBySchema = new Map<string, Set<string>>();
  for (const rel of activeRelations) {
    if (!rel.targetSchema || rel.targetSchema === 'external_nodes') {
      continue;
    }
    if (!targetIdsBySchema.has(rel.targetSchema)) {
      targetIdsBySchema.set(rel.targetSchema, new Set());
    }
    targetIdsBySchema.get(rel.targetSchema)!.add(String(rel.targetId));
  }

  const schemaEntityMap = new Map<string, Map<string, Record<string, unknown>>>();
  const schemaMap = new Map<string, FormSchema>();

  await Promise.all(
    [...targetIdsBySchema.entries()].map(async ([targetSchemaId, targetIds]) => {
      const includeIds = [...targetIds];
      if (!includeIds.length) {
        return;
      }

      try {
        const [targetSchema, entities] = await Promise.all([
          getSchemaById(targetSchemaId),
          new BaseRepository(targetSchemaId).findAll({ includeIds }),
        ]);
        if (targetSchema) {
          schemaMap.set(targetSchemaId, targetSchema);
        }
        schemaEntityMap.set(
          targetSchemaId,
          new Map(
            entities.map((entity) => [
              String(entity.id),
              entity as unknown as Record<string, unknown>,
            ]),
          ),
        );
      } catch (error) {
        console.warn(
          `[createPickerEnrichmentContext] Failed to fetch schema ${targetSchemaId}:`,
          error,
        );
      }
    }),
  );

  return { externalNodeMap, schemaEntityMap, schemaMap };
}

/** Sync map relations → picker options using a preloaded context (no I/O). */
export function mapRelationsToPickerOptions(params: {
  context: PickerEnrichmentContext;
  relations: DataRelation[];
  storedRawValue?: unknown;
  isMultiSelect?: boolean;
}): unknown {
  const { context, relations, storedRawValue, isMultiSelect = true } = params;
  const { externalNodeMap, schemaEntityMap, schemaMap } = context;

  const activeRelations = relations.filter(
    (r) => r.relationTypeId === 'HAS_FIELD_VALUE' && r.inactive !== true,
  );
  if (activeRelations.length === 0) {
    return storedRawValue ?? (isMultiSelect ? [] : null);
  }

  const relationsToUse = isMultiSelect
    ? activeRelations
    : activeRelations.slice(0, 1);

  const existingValueMap = new Map<string, Record<string, unknown>>();
  const indexStoredItem = (item: Record<string, unknown>) => {
    if (item?.id != null && String(item.id).trim() !== '') {
      existingValueMap.set(String(item.id), item);
    }
    if (item?.businessId != null && String(item.businessId).trim() !== '') {
      existingValueMap.set(String(item.businessId), item);
    }
  };
  if (Array.isArray(storedRawValue)) {
    storedRawValue.forEach((item: Record<string, unknown>) => {
      indexStoredItem(item);
    });
  } else if (
    storedRawValue &&
    typeof storedRawValue === 'object' &&
    !Array.isArray(storedRawValue)
  ) {
    indexStoredItem(storedRawValue as Record<string, unknown>);
  }

  const enrichedValues = relationsToUse.map((rel) => {
    const externalNodeForLookup =
      rel.targetSchema === 'external_nodes'
        ? externalNodeMap.get(rel.targetId)
        : undefined;
    const storedItem =
      existingValueMap.get(String(rel.targetId)) ||
      (externalNodeForLookup?.businessId != null
        ? existingValueMap.get(String(externalNodeForLookup.businessId))
        : undefined);
    const storedMetadata = storedItem?.metadata as Record<string, unknown> | undefined;

    if (rel.targetSchema === 'external_nodes') {
      const externalNode = externalNodeMap.get(rel.targetId);
      if (externalNode) {
        const nodeId = String(externalNode.id);
        const businessId =
          externalNode.businessId != null && String(externalNode.businessId).trim() !== ''
            ? String(externalNode.businessId)
            : undefined;
        const nodeUrl =
          optionUrlFromValue(externalNode.url) ||
          optionUrlFromValue(storedItem?.url);
        return {
          // Expose lookup/source id as `id` so queryParams like {{formData.part.id}} work.
          id: externalNodePickerId({ id: nodeId, businessId }),
          externalNodeId: nodeId,
          ...(businessId != null ? { businessId } : {}),
          label: externalNode.label || businessId || nodeId,
          icon: externalNode.icon,
          color: externalNode.color,
          ...(nodeUrl ? { url: nodeUrl } : {}),
          targetSchema: rel.targetSchema,
          ...(storedMetadata ? { metadata: storedMetadata } : {}),
        };
      }
      return {
        id: rel.targetId,
        label: rel.targetId,
        targetSchema: rel.targetSchema,
        ...(storedMetadata ? { metadata: storedMetadata } : {}),
      };
    }

    const entityMap = schemaEntityMap.get(rel.targetSchema);
    const targetEntity = entityMap?.get(rel.targetId);
    const targetSchema = schemaMap.get(rel.targetSchema);

    if (targetEntity && targetSchema) {
      const labelTranslationArray = buildLabelTranslationArray(targetSchema, targetEntity);
      const labelFallback =
        getValueByRole(targetSchema, targetEntity, 'title') ||
        targetEntity.label ||
        targetEntity.name ||
        targetEntity.title ||
        targetEntity.plural_name ||
        targetEntity.singular_name ||
        rel.targetId;
      const label =
        labelTranslationArray ??
        (typeof labelFallback === 'string' ? labelFallback : String(labelFallback));
      const icon = getSingleValueByRole(targetSchema, targetEntity, 'icon') || targetEntity.icon;
      const color = getSingleValueByRole(targetSchema, targetEntity, 'color') || targetEntity.color;
      const calculationValue = (() => {
        const raw =
          targetEntity.calculationValue ??
          storedItem?.calculationValue;
        if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
        if (typeof raw === 'string' && raw.trim()) {
          const parsed = Number(raw.trim());
          return Number.isFinite(parsed) ? parsed : undefined;
        }
        return undefined;
      })();

      const metadata: Record<string, unknown> = storedMetadata || {};
      if (!storedMetadata || Object.keys(storedMetadata).length === 0) {
        const metadataFields =
          targetSchema.fields?.filter((f: { addToReferenceMetadata?: boolean }) => f.addToReferenceMetadata === true) || [];
        metadataFields.forEach((field: { name?: string }) => {
          const fieldName = field.name;
          if (fieldName && targetEntity[fieldName] !== undefined && targetEntity[fieldName] !== null) {
            metadata[fieldName] = targetEntity[fieldName];
          }
        });
      }

      return {
        id: rel.targetId,
        label,
        icon: icon ? String(icon) : undefined,
        color: color ? String(color) : undefined,
        ...(calculationValue !== undefined ? { calculationValue } : {}),
        targetSchema: rel.targetSchema,
        ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      };
    }

    return {
      id: rel.targetId,
      label: rel.targetId,
      targetSchema: rel.targetSchema,
      ...(storedMetadata ? { metadata: storedMetadata } : {}),
    };
  });

  return isMultiSelect ? enrichedValues : enrichedValues[0] || null;
}

/** Map HAS_FIELD_VALUE relations to enriched picker option objects. */
export async function enrichRelationsToPickerOptions(params: {
  relations: DataRelation[];
  storedRawValue?: unknown;
  isMultiSelect?: boolean;
  context?: PickerEnrichmentContext;
}): Promise<unknown> {
  const { relations, storedRawValue, isMultiSelect = true, context } = params;
  const pickerContext = context ?? (await createPickerEnrichmentContext(relations));
  return mapRelationsToPickerOptions({
    context: pickerContext,
    relations,
    storedRawValue,
    isMultiSelect,
  });
}


