import type { KeyValueInputItem } from '../components/KeyValueInput';
import {
  mergeKeyValueDefinitionFieldConfigFromPrevious,
  resolveKeyValueRowComponentType,
  resolveKeyValueRowRequired,
  sanitizeKeyValueRowFieldConfig,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { flattenGroupedRelationItems } from '@/gradian-ui/shared/utils/column-mapper';
import { resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import type { MetricItem } from '@/gradian-ui/data-display/components/DynamicMetricRenderer';
import { firstPickerId } from '@/gradian-ui/form-builder/utils/resolve-system-lookup-source.util';

export type RatingParameterDefinitionsResult = {
  definitions: KeyValueInputItem[];
  maxValue: number;
  parameterGroupId: string;
};

function normalizeDefinitionRows(rows: KeyValueInputItem[] | undefined): KeyValueInputItem[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) =>
    sanitizeKeyValueRowFieldConfig({
      id: row.id ?? `kv-${row.key ?? 'field'}`,
      enabled: row.enabled ?? true,
      key: row.key ?? '',
      label: row.label,
      value: row.value ?? 0,
      componentType: resolveKeyValueRowComponentType(row),
      required: resolveKeyValueRowRequired(row),
      inactive: row.inactive ?? false,
      fieldConfig: row.fieldConfig,
    }),
  );
}

function ratingMetricsToValuesMap(metrics: unknown): Record<string, number> {
  if (!Array.isArray(metrics)) return {};
  const map: Record<string, number> = {};
  for (const entry of metrics) {
    if (!entry || typeof entry !== 'object') continue;
    const id = String((entry as MetricItem).id ?? '').trim();
    const raw = (entry as MetricItem).value;
    const num = typeof raw === 'number' ? raw : Number.parseFloat(String(raw ?? ''));
    if (id && Number.isFinite(num) && num > 0) {
      map[id] = num;
    }
  }
  return map;
}

function mapRatingItemsToDefinitions(params: {
  items: unknown[];
  language: string;
  defaultLang: string;
  valueByItemId: Record<string, number>;
  maxValue: number;
}): KeyValueInputItem[] {
  const definitions: KeyValueInputItem[] = [];
  for (const item of params.items) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id = String(record.id ?? record.targetId ?? '').trim();
    if (!id) continue;

    const label =
      resolveFromTranslationsArray(
        (record.label ?? record.translations) as Parameters<typeof resolveFromTranslationsArray>[0],
        params.language,
        params.defaultLang,
      ) ||
      String(record.label ?? id);

    const icon = typeof record.icon === 'string' ? record.icon : undefined;
    const color = typeof record.color === 'string' ? record.color : undefined;

    definitions.push(
      sanitizeKeyValueRowFieldConfig({
        id,
        enabled: true,
        key: id,
        label,
        value: params.valueByItemId[id] ?? 0,
        componentType: 'rating',
        required: false,
        inactive: false,
        fieldConfig: {
          maxValue: params.maxValue,
          ...(icon ? { icon } : {}),
          ...(color ? { color } : {}),
        },
      }),
    );
  }
  return definitions;
}

/**
 * Load rating criteria rows from a parameter group (parameter-items via HAS_PARAMETER_ITEM)
 * or from instances of a target schema when `targetSchemaId` is provided.
 */
export async function fetchRatingParameterDefinitions(params: {
  parameterGroupId?: string;
  targetSchemaId?: string;
  language: string;
  defaultLang: string;
  existingRatingMetrics?: unknown;
  previousDefinitions?: KeyValueInputItem[];
}): Promise<RatingParameterDefinitionsResult> {
  const targetSchemaId = String(params.targetSchemaId || '').trim();
  const groupId = String(params.parameterGroupId || '').trim();
  if (!targetSchemaId && !groupId) {
    return { definitions: [], maxValue: 5, parameterGroupId: '' };
  }

  const valueByItemId = ratingMetricsToValuesMap(params.existingRatingMetrics);
  let maxValue = 5;
  let items: unknown[] = [];
  let sourceId = groupId;

  if (targetSchemaId) {
    sourceId = targetSchemaId;
    const dataRes = await fetch(`/api/data/${encodeURIComponent(targetSchemaId)}`);
    const dataJson = await dataRes.json().catch(() => null);
    items = Array.isArray(dataJson)
      ? dataJson
      : Array.isArray(dataJson?.data)
        ? dataJson.data
        : [];
  } else {
    try {
      const groupRes = await fetch(`/api/data/parameter-groups/${encodeURIComponent(groupId)}`);
      const groupJson = await groupRes.json().catch(() => null);
      const groupData = groupJson?.data ?? groupJson;
      const rawMax = groupData?.maxValue;
      const parsedMax =
        typeof rawMax === 'number' ? rawMax : Number.parseInt(String(rawMax ?? ''), 10);
      if (Number.isFinite(parsedMax) && parsedMax > 0) {
        maxValue = parsedMax;
      }
    } catch {
      // keep default maxValue
    }

    const relationsUrl = `/api/all-relations/parameter-groups/${encodeURIComponent(groupId)}/parameter-items/HAS_PARAMETER_ITEM?direction=both&parameterType=rating`;
    const relRes = await fetch(relationsUrl);
    const relJson = await relRes.json().catch(() => null);
    const grouped =
      (Array.isArray(relJson?.data) ? relJson.data : null) ??
      (Array.isArray(relJson) ? relJson : []);
    items = flattenGroupedRelationItems(grouped);
  }

  const definitions = mapRatingItemsToDefinitions({
    items,
    language: params.language,
    defaultLang: params.defaultLang,
    valueByItemId,
    maxValue,
  });

  const merged = params.previousDefinitions?.length
    ? mergeKeyValueDefinitionFieldConfigFromPrevious(definitions, params.previousDefinitions)
    : definitions;

  const result = {
    definitions: normalizeDefinitionRows(merged),
    maxValue,
    parameterGroupId: sourceId,
  };
  setLastRatingDefinitionsCache(result);
  return result;
}

/** Prefer ratingTargetSchema; fall back to ratingGroup. */
export function resolveRatingParameterGroupIdFromParentSchema(
  parentFormSchema: unknown,
): string | null {
  if (!parentFormSchema || typeof parentFormSchema !== 'object') return null;
  const schema = parentFormSchema as {
    ratingGroup?: unknown;
    ratingTargetSchema?: unknown;
  };
  return firstPickerId(schema.ratingTargetSchema) || firstPickerId(schema.ratingGroup);
}

export function resolveRatingLookupFromParentSchema(parentFormSchema: unknown): {
  parameterGroupId?: string;
  targetSchemaId?: string;
} {
  if (!parentFormSchema || typeof parentFormSchema !== 'object') return {};
  const schema = parentFormSchema as {
    ratingGroup?: unknown;
    ratingTargetSchema?: unknown;
  };
  const targetSchemaId = firstPickerId(schema.ratingTargetSchema) || undefined;
  if (targetSchemaId) return { targetSchemaId };
  const parameterGroupId = firstPickerId(schema.ratingGroup) || undefined;
  return parameterGroupId ? { parameterGroupId } : {};
}

let lastRatingDefinitionsCache: RatingParameterDefinitionsResult | null = null;

export function getLastRatingDefinitionsCache(): RatingParameterDefinitionsResult | null {
  return lastRatingDefinitionsCache;
}

export function setLastRatingDefinitionsCache(result: RatingParameterDefinitionsResult | null): void {
  lastRatingDefinitionsCache = result;
}
