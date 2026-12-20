import 'server-only';

import type { DataRelation, FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaById } from '@/gradian-ui/schema-manager/utils/schema-registry.server';
import {
  applyColumnAggregation,
  applyCommaSeparatedAggregation,
  normalizeDashboardAggregation,
} from '@/gradian-ui/analytics/semantic-model/aggregation/column-aggregation-utils';
import { readAllRelations } from '@/gradian-ui/shared/domain/utils/relations-storage.util';
import { readSchemaData } from '@/gradian-ui/shared/domain/utils/data-storage.util';
import {
  RELATION_CALCULATION_SUMMARIES_KEY,
  relationCalculationSummaryKeyFromSpec,
  type RelationCalculationSpec,
  type RelationCalculationSummary,
} from '@/gradian-ui/shared/types/relation-calculation-spec';
import { isTranslationArray } from '@/gradian-ui/shared/utils/translation-utils';
import { isRelationRowCountAggregation } from '@/gradian-ui/shared/utils/relation-calculation-merge.util';
import {
  collectKeyValueSubFieldValues,
  isKeyValueFieldComponent,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';

export {
  mergeCalculationSpecsFromRequestAndSchema,
  parseCalculationArrayParam,
  isRelationRowCountAggregation,
  resolveRelationCalculationSpecsForRequest,
  isIncludeRelationCalculationsParam,
} from '@/gradian-ui/shared/utils/relation-calculation-merge.util';

function isRelationActive(r: DataRelation): boolean {
  return r.inactive !== true;
}

function resolveRowFieldValue(row: Record<string, unknown> | null | undefined, fieldKey: string, schema: FormSchema | null): unknown {
  if (!row || !fieldKey) return undefined;
  if (Object.prototype.hasOwnProperty.call(row, fieldKey) && row[fieldKey] !== undefined) {
    return row[fieldKey];
  }
  const fields = Array.isArray(schema?.fields) ? schema.fields : [];
  const byId = fields.find((f) => f.id === fieldKey);
  if (byId?.name && Object.prototype.hasOwnProperty.call(row, byId.name)) {
    return row[byId.name];
  }
  const byName = fields.find((f) => f.name === fieldKey);
  if (byName?.name && Object.prototype.hasOwnProperty.call(row, byName.name)) {
    return row[byName.name];
  }
  return undefined;
}

function findFieldOnTargetSchema(schema: FormSchema | null | undefined, fieldKey: string): FormField | undefined {
  if (!schema?.fields?.length) return undefined;
  return schema.fields.find((f) => f.name === fieldKey || f.id === fieldKey);
}

function loadChecklistDefinitionFromDemo(referenceEntityId: string): KeyValueInputItem[] {
  const id = String(referenceEntityId ?? '').trim();
  if (!id) return [];
  const rows = readSchemaData<Record<string, unknown>>('checklist-groups');
  const doc = rows.find((r) => String(r?.id ?? '') === id);
  const checklist = doc?.checklist;
  if (!Array.isArray(checklist)) return [];
  return checklist as KeyValueInputItem[];
}

function resolveKeyValueSubFieldLabel(
  referenceEntityId: string | undefined,
  subFieldKey: string,
): string | Array<Record<string, string>> | undefined {
  if (!referenceEntityId || !subFieldKey) return undefined;
  const defs = loadChecklistDefinitionFromDemo(referenceEntityId);
  const row = defs.find((r) => String(r.key ?? '').trim() === subFieldKey);
  if (!row) return subFieldKey;
  if (Array.isArray(row.label) && row.label.length > 0) return row.label;
  if (typeof row.label === 'string' && row.label.trim()) return row.label.trim();
  return subFieldKey;
}

/** Snapshot label / translations for API consumers and client fallback when schema cache is cold. */
function snapshotFieldLabelForSummary(field: FormField | undefined): string | Array<Record<string, string>> | undefined {
  if (!field) return undefined;
  if (Array.isArray(field.translations) && field.translations.length > 0) {
    return field.translations;
  }
  if (field.label != null && typeof field.label !== 'string' && isTranslationArray(field.label)) {
    return field.label;
  }
  if (typeof field.label === 'string' && field.label.trim()) {
    return field.label.trim();
  }
  return undefined;
}

/** Snapshot singular/plural target schema names for relation-only row counts (API + client i18n). */
function snapshotRelationTargetSchemaLabels(schema: FormSchema | null): {
  singular: string | Array<Record<string, string>>;
  plural: string | Array<Record<string, string>>;
} | null {
  if (!schema) return null;
  const sTrans = schema.singular_name_translations;
  const pTrans = schema.plural_name_translations;
  if (Array.isArray(sTrans) && sTrans.length > 0) {
    return {
      singular: sTrans,
      plural:
        Array.isArray(pTrans) && pTrans.length > 0
          ? pTrans
          : typeof schema.plural_name === 'string' && schema.plural_name.trim()
            ? schema.plural_name.trim()
            : typeof schema.title === 'string' && schema.title.trim()
              ? schema.title.trim()
              : typeof schema.singular_name === 'string' && schema.singular_name.trim()
                ? schema.singular_name.trim()
                : schema.name || schema.id || 'Items',
    };
  }
  if (Array.isArray(pTrans) && pTrans.length > 0) {
    return {
      singular:
        typeof schema.singular_name === 'string' && schema.singular_name.trim()
          ? schema.singular_name.trim()
          : typeof schema.name === 'string' && schema.name.trim()
            ? schema.name.trim()
            : schema.id || 'Item',
      plural: pTrans,
    };
  }
  const sing =
    (typeof schema.singular_name === 'string' && schema.singular_name.trim()) ||
    (typeof schema.name === 'string' && schema.name.trim()) ||
    schema.id ||
    'Item';
  const plur =
    (typeof schema.plural_name === 'string' && schema.plural_name.trim()) ||
    (typeof schema.title === 'string' && schema.title.trim()) ||
    sing;
  return { singular: sing, plural: plur };
}

const MAX_TARGETS_PER_ENTITY = 10_000;

async function loadTargetIndex(
  otherSchemaId: string,
  schemaCache: Map<string, FormSchema | null>,
): Promise<Map<string, Record<string, unknown>>> {
  let schema = schemaCache.get(otherSchemaId);
  if (schemaCache.has(otherSchemaId) === false) {
    try {
      schema = await getSchemaById(otherSchemaId);
    } catch {
      schema = null;
    }
    schemaCache.set(otherSchemaId, schema ?? null);
  } else {
    schema = schemaCache.get(otherSchemaId) ?? null;
  }

  const rows = readSchemaData<Record<string, unknown>>(otherSchemaId);
  const map = new Map<string, Record<string, unknown>>();
  for (const row of rows) {
    const id = row?.id != null ? String(row.id) : '';
    if (id) map.set(id, row);
  }
  return map;
}

/**
 * For each source entity, find active relations and aggregate a field on related targets.
 */
export async function enrichEntitiesWithRelationCalculations(params: {
  schemaId: string;
  entities: Array<Record<string, unknown>>;
  specs: RelationCalculationSpec[];
}): Promise<Array<Record<string, unknown>>> {
  const { schemaId, entities, specs } = params;
  if (!Array.isArray(entities) || entities.length === 0 || !specs?.length) {
    return entities;
  }

  const relations = readAllRelations().filter(isRelationActive);
  const schemaCache = new Map<string, FormSchema | null>();

  const uniqueTargets = Array.from(new Set(specs.map((s) => s.otherSchemaId)));
  const targetMaps = new Map<string, Map<string, Record<string, unknown>>>();
  for (const tid of uniqueTargets) {
    targetMaps.set(tid, await loadTargetIndex(tid, schemaCache));
  }

  return entities.map((entity) => {
    const sourceId = entity?.id != null ? String(entity.id) : '';
    if (!sourceId) {
      return entity;
    }

    const summaries: RelationCalculationSummary[] = [];

    for (const spec of specs) {
      const semanticAgg = normalizeDashboardAggregation(spec.aggregationType);
      if (!semanticAgg) continue;

      const targetMap = targetMaps.get(spec.otherSchemaId);
      const targetSchema = schemaCache.get(spec.otherSchemaId) ?? null;
      if (!targetMap) continue;

      const relatedIds: string[] = [];
      for (const r of relations) {
        if (relatedIds.length >= MAX_TARGETS_PER_ENTITY) break;
        if (
          r.sourceSchema === schemaId &&
          String(r.sourceId) === sourceId &&
          r.targetSchema === spec.otherSchemaId &&
          r.relationTypeId === spec.relationTypeId
        ) {
          relatedIds.push(String(r.targetId));
        }
      }

      const fieldKey = String(spec.fieldName ?? '').trim();
      const isRowCountMode =
        !fieldKey &&
        isRelationRowCountAggregation(spec.aggregationType) &&
        (semanticAgg === 'count' || semanticAgg === 'distinctCount');

      let value: number | string | null;
      let fieldLabel: string | Array<Record<string, string>> | undefined;
      let relationTargetSingularLabel: string | Array<Record<string, string>> | undefined;
      let relationTargetPluralLabel: string | Array<Record<string, string>> | undefined;

      if (isRowCountMode) {
        value =
          semanticAgg === 'distinctCount' ? new Set(relatedIds).size : relatedIds.length;
        const labels = snapshotRelationTargetSchemaLabels(targetSchema);
        if (labels) {
          relationTargetSingularLabel = labels.singular;
          relationTargetPluralLabel = labels.plural;
        }
      } else {
        const values: unknown[] = [];
        const targetField = findFieldOnTargetSchema(targetSchema, fieldKey);
        const subFieldKey = String(spec.keyValueSubField ?? '').trim();
        const useKeyValueSubField =
          Boolean(subFieldKey) && targetField && isKeyValueFieldComponent(targetField);

        for (const tid of relatedIds) {
          const row = targetMap.get(tid);
          const raw = resolveRowFieldValue(row, fieldKey, targetSchema);
          if (useKeyValueSubField) {
            values.push(...collectKeyValueSubFieldValues(raw, subFieldKey));
          } else {
            values.push(raw);
          }
        }
        value =
          semanticAgg === 'commaSeparated'
            ? applyCommaSeparatedAggregation(values)
            : applyColumnAggregation(values, semanticAgg);

        if (useKeyValueSubField) {
          const validation =
            targetField?.validation && typeof targetField.validation === 'object'
              ? (targetField.validation as Record<string, unknown>)
              : {};
          const referenceEntityId =
            (validation.referenceEntityId as string | undefined) ??
            (targetField as { referenceEntityId?: string }).referenceEntityId;
          const parentLabel = snapshotFieldLabelForSummary(targetField);
          const subLabel = resolveKeyValueSubFieldLabel(referenceEntityId, subFieldKey);
          if (parentLabel && subLabel) {
            const parentStr =
              typeof parentLabel === 'string' ? parentLabel : Array.isArray(parentLabel) ? 'Field' : 'Field';
            const subStr =
              typeof subLabel === 'string' ? subLabel : Array.isArray(subLabel) ? subFieldKey : subFieldKey;
            fieldLabel = `${parentStr} · ${subStr}`;
          } else {
            fieldLabel = subLabel ?? parentLabel;
          }
        } else {
          fieldLabel = snapshotFieldLabelForSummary(targetField);
        }
      }

      const summary: RelationCalculationSummary = {
        key: relationCalculationSummaryKeyFromSpec(spec),
        otherSchemaId: spec.otherSchemaId,
        relationTypeId: spec.relationTypeId,
        fieldName: fieldKey,
        aggregationType: spec.aggregationType,
        value,
        relatedCount: relatedIds.length,
      };
      if (fieldLabel !== undefined) {
        summary.fieldLabel = fieldLabel;
      }
      if (relationTargetSingularLabel != null && relationTargetPluralLabel != null) {
        summary.relationTargetSingularLabel = relationTargetSingularLabel;
        summary.relationTargetPluralLabel = relationTargetPluralLabel;
      }
      summaries.push(summary);
    }

    if (summaries.length === 0) {
      return entity;
    }
    return {
      ...entity,
      [RELATION_CALCULATION_SUMMARIES_KEY]: summaries,
    };
  });
}

export async function enrichEntityWithRelationCalculations(params: {
  schemaId: string;
  entity: Record<string, unknown>;
  specs: RelationCalculationSpec[];
}): Promise<Record<string, unknown>> {
  const rows = await enrichEntitiesWithRelationCalculations({
    schemaId: params.schemaId,
    entities: [params.entity],
    specs: params.specs,
  });
  return rows[0] ?? params.entity;
}
