import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import type { MetricItem } from '@/gradian-ui/data-display/components/DynamicMetricRenderer';
import { normalizeKeyValueFieldToInstances } from '@/gradian-ui/shared/utils/key-value-normalize.util';
import { resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';

function valuesMapFromRatingsField(ratings: unknown): Record<string, unknown> {
  const instances = normalizeKeyValueFieldToInstances(ratings);
  if (instances.length === 0) return {};
  return { ...(instances[0]?.values ?? {}) };
}

/**
 * Transform action-form ratings keyvalue value into persisted ratingMetrics array.
 */
export function buildRatingMetricsPayload(params: {
  ratings: unknown;
  definitions: KeyValueInputItem[];
  language: string;
  defaultLang: string;
  maxValue?: number;
}): MetricItem[] {
  const valuesMap = valuesMapFromRatingsField(params.ratings);
  const defByKey = new Map<string, KeyValueInputItem>();
  for (const row of params.definitions) {
    const key = String(row.key ?? row.id ?? '').trim();
    if (key) defByKey.set(key, row);
  }

  const metrics: MetricItem[] = [];

  for (const [key, raw] of Object.entries(valuesMap)) {
    const num = typeof raw === 'number' ? raw : Number.parseFloat(String(raw ?? ''));
    if (!Number.isFinite(num) || num <= 0) continue;

    const def = defByKey.get(key);
    const label =
      (typeof def?.label === 'string' && def.label) ||
      resolveFromTranslationsArray(def?.label, params.language, params.defaultLang) ||
      key;

    const rowMax =
      typeof (def?.fieldConfig as { maxValue?: number } | undefined)?.maxValue === 'number'
        ? (def!.fieldConfig as { maxValue: number }).maxValue
        : params.maxValue ?? 5;

    const icon = (def?.fieldConfig as { icon?: string } | undefined)?.icon;
    const color = (def?.fieldConfig as { color?: string } | undefined)?.color;

    const metric: MetricItem & { icon?: string; color?: string; maxValue?: number } = {
      id: key,
      label,
      value: num,
      maxValue: rowMax,
    };
    if (icon) metric.icon = icon;
    if (color) metric.color = color;
    metrics.push(metric);
  }

  return metrics;
}
