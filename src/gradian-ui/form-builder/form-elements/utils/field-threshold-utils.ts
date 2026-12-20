import {
  replaceDynamicContext,
  type DynamicContextData,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import type {
  FieldValidationThreshold,
  FieldValidationThresholdRange,
} from '@/gradian-ui/schema-manager/types/form-schema';

export type { FieldValidationThreshold, FieldValidationThresholdRange };

const TEMPLATE_PATTERN = /\{\{/;

export function isDynamicThresholdBound(raw: unknown): boolean {
  return typeof raw === 'string' && TEMPLATE_PATTERN.test(raw);
}

export function readFieldThresholds(
  validation: Record<string, unknown> | undefined
): FieldValidationThreshold[] {
  const raw = validation?.thresholds;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t: unknown) => {
      const item = t as Record<string, unknown>;
      const fromRaw = item?.from;
      const toRaw = item?.to;
      const from =
        fromRaw === null || fromRaw === undefined || fromRaw === ''
          ? null
          : typeof fromRaw === 'number'
            ? fromRaw
            : String(fromRaw);
      const to =
        toRaw === null || toRaw === undefined || toRaw === ''
          ? null
          : typeof toRaw === 'number'
            ? toRaw
            : String(toRaw);
      return {
        from,
        to,
        color: String(item?.color ?? 'blue').trim(),
        caption: item?.caption as FieldValidationThreshold['caption'],
      };
    })
    .filter((t) => t.color.length > 0);
}

export function readFieldThresholdRange(
  validation: Record<string, unknown> | undefined
): FieldValidationThresholdRange {
  const raw = validation?.thresholdRange as { min?: unknown; max?: unknown } | undefined;
  const min = Number(raw?.min);
  const max = Number(raw?.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return { min: 0, max: 100 };
  return { min, max };
}

function parseStaticBound(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && !isDynamicThresholdBound(raw)) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Resolve a threshold bound at runtime (number or dynamic template). */
export function resolveThresholdBound(
  raw: number | string | null | undefined,
  context?: DynamicContextData
): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const resolved = replaceDynamicContext(raw, context).trim();
    if (!resolved) return null;
    const n = Number(resolved);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseFieldValueAsNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export type ResolvedFieldThresholdMatch = FieldValidationThreshold & {
  resolvedFrom: number | null;
  resolvedTo: number | null;
};

export function findMatchingFieldThreshold(
  value: unknown,
  thresholds: FieldValidationThreshold[] | undefined,
  context?: DynamicContextData
): ResolvedFieldThresholdMatch | null {
  if (!Array.isArray(thresholds) || thresholds.length === 0) return null;
  const numericValue = parseFieldValueAsNumber(value);
  if (numericValue === null) return null;

  for (const th of thresholds) {
    const resolvedFrom = resolveThresholdBound(th.from, context);
    const resolvedTo = resolveThresholdBound(th.to, context);
    const from = resolvedFrom ?? Number.NEGATIVE_INFINITY;
    const to = resolvedTo ?? Number.POSITIVE_INFINITY;
    if (numericValue >= from && numericValue < to) {
      return { ...th, resolvedFrom, resolvedTo };
    }
  }
  return null;
}

export function resolveThresholdCaption(
  threshold: ResolvedFieldThresholdMatch,
  context?: DynamicContextData
): string {
  const lang = useLanguageStore.getState?.()?.language ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const caption = threshold.caption;
  let text = '';
  if (caption != null && caption !== '') {
    text = resolveDisplayLabel(caption, lang, defaultLang) || String(caption);
  }
  if (!text) return '';

  const thresholdContext: DynamicContextData = {
    ...context,
    threshold: {
      from:
        threshold.resolvedFrom != null && Number.isFinite(threshold.resolvedFrom)
          ? String(threshold.resolvedFrom)
          : '',
      to:
        threshold.resolvedTo != null && Number.isFinite(threshold.resolvedTo)
          ? String(threshold.resolvedTo)
          : '',
    },
  };
  return replaceDynamicContext(text, thresholdContext);
}

export type FieldThresholdValidationIssue = {
  key:
    | 'FIELD_THRESHOLD_ERR_INVALID_RANGE'
    | 'FIELD_THRESHOLD_ERR_INFINITY_FROM'
    | 'FIELD_THRESHOLD_ERR_INFINITY_TO'
    | 'FIELD_THRESHOLD_ERR_FROM_GTE_TO'
    | 'FIELD_THRESHOLD_ERR_INVALID_BOUNDS'
    | 'FIELD_THRESHOLD_ERR_OVERLAP';
  index?: number;
};

export function getFieldThresholdValidationIssue(
  thresholds: FieldValidationThreshold[],
  range: FieldValidationThresholdRange
): FieldThresholdValidationIssue | null {
  if (!Number.isFinite(range.min) || !Number.isFinite(range.max) || range.min >= range.max) {
    return { key: 'FIELD_THRESHOLD_ERR_INVALID_RANGE' };
  }
  if (!Array.isArray(thresholds) || thresholds.length === 0) return null;

  const lastIndex = thresholds.length - 1;
  const staticBands: Array<{ index: number; from: number; to: number }> = [];

  for (let i = 0; i < thresholds.length; i++) {
    const t = thresholds[i];
    const fromDynamic = isDynamicThresholdBound(t.from);
    const toDynamic = isDynamicThresholdBound(t.to);

    if (fromDynamic || toDynamic) continue;

    const from = parseStaticBound(t.from);
    const to = parseStaticBound(t.to);

    if (from === null && i !== 0) {
      return { key: 'FIELD_THRESHOLD_ERR_INFINITY_FROM' };
    }
    if (to === null && i !== lastIndex) {
      return { key: 'FIELD_THRESHOLD_ERR_INFINITY_TO' };
    }
    if (from != null && to != null && from >= to) {
      return { key: 'FIELD_THRESHOLD_ERR_FROM_GTE_TO', index: i + 1 };
    }

    const effectiveFrom = from ?? range.min;
    const effectiveTo = to ?? range.max;
    if (!Number.isFinite(effectiveFrom) || !Number.isFinite(effectiveTo)) {
      return { key: 'FIELD_THRESHOLD_ERR_INVALID_BOUNDS', index: i + 1 };
    }
    staticBands.push({ index: i, from: effectiveFrom, to: effectiveTo });
  }

  const sorted = staticBands.slice().sort((a, b) => a.from - b.from);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].from < sorted[i - 1].to) {
      return { key: 'FIELD_THRESHOLD_ERR_OVERLAP' };
    }
  }
  return null;
}

/** @deprecated Prefer getFieldThresholdValidationIssue + getT for i18n. */
export function getFieldThresholdValidationError(
  thresholds: FieldValidationThreshold[],
  range: FieldValidationThresholdRange
): string | null {
  const issue = getFieldThresholdValidationIssue(thresholds, range);
  if (!issue) return null;
  switch (issue.key) {
    case 'FIELD_THRESHOLD_ERR_INVALID_RANGE':
      return 'Overall threshold range is invalid.';
    case 'FIELD_THRESHOLD_ERR_INFINITY_FROM':
      return 'Only the first threshold can use -infinity for "from".';
    case 'FIELD_THRESHOLD_ERR_INFINITY_TO':
      return 'Only the last threshold can use +infinity for "to".';
    case 'FIELD_THRESHOLD_ERR_FROM_GTE_TO':
      return `Threshold ${issue.index} must satisfy from < to.`;
    case 'FIELD_THRESHOLD_ERR_INVALID_BOUNDS':
      return `Threshold ${issue.index} has invalid bounds.`;
    case 'FIELD_THRESHOLD_ERR_OVERLAP':
      return 'Threshold ranges overlap. Adjust static numeric bands so they do not overlap.';
    default:
      return null;
  }
}

export function normalizeFieldThresholdsOnSave(
  thresholds: FieldValidationThreshold[],
  range: FieldValidationThresholdRange
): FieldValidationThreshold[] {
  if (!Array.isArray(thresholds) || thresholds.length === 0) return [];
  return thresholds.map((t) => {
    const next: FieldValidationThreshold = {
      ...t,
      color: String(t.color || 'blue').trim(),
    };
    if (!isDynamicThresholdBound(t.from) && t.from != null && t.from !== '') {
      const n = Number(t.from);
      if (Number.isFinite(n)) next.from = Math.max(range.min, Math.min(range.max, n));
    }
    if (!isDynamicThresholdBound(t.to) && t.to != null && t.to !== '') {
      const n = Number(t.to);
      if (Number.isFinite(n)) next.to = Math.max(range.min, Math.min(range.max, n));
    }
    return next;
  });
}
