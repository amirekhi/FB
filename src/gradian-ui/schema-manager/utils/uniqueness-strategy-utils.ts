import type {
  FormField,
  FormSchema,
  UniquenessCalendar,
  UniquenessScopeDimension,
  UniquenessStrategy,
} from '../types/form-schema';
import {
  getDefaultLanguage,
  resolveFromTranslationsArray,
} from '@/gradian-ui/shared/utils/translation-utils';

export const UNIQUENESS_FIELD_NAME_PATTERN = /^[A-Za-z0-9_]+$/;

export const UNIQUENESS_SCOPE_DIMENSIONS: Array<{
  id: UniquenessScopeDimension;
  labelKey: string;
}> = [
  { id: 'year', labelKey: 'year' },
  { id: 'month', labelKey: 'month' },
  { id: 'day', labelKey: 'day' },
  { id: 'company', labelKey: 'company' },
];

/** System fields allowed in uniquenessStrategy.fields but not in schema.fields. */
export const UNIQUENESS_SYSTEM_FIELD_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'companyId', label: 'companyId' },
];

export const DEFAULT_UNIQUENESS_STRATEGY: UniquenessStrategy = {
  enabled: true,
  fields: [],
  scopeStrategy: [],
};

const SCOPE_IDS = new Set<string>(UNIQUENESS_SCOPE_DIMENSIONS.map((d) => d.id));

function isValidFieldName(name: string): boolean {
  return UNIQUENESS_FIELD_NAME_PATTERN.test(name);
}

function uniqueStrings<T extends string>(values: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const value of values) {
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function resolveFieldLabel(
  field: Pick<FormField, 'name' | 'label' | 'translations'>,
  language?: string,
  defaultLang?: string,
): string {
  const lang = language || getDefaultLanguage();
  const fallback = defaultLang || getDefaultLanguage();
  const fromTranslations = resolveFromTranslationsArray(field.translations, lang, fallback);
  if (fromTranslations) return fromTranslations;
  const label = String(field.label ?? '').trim();
  return label || field.name;
}

/** Field options for uniqueness picker: schema fields + allowed system fields. */
export function buildUniquenessFieldOptions(
  schema: Pick<FormSchema, 'fields'>,
  language?: string,
  defaultLang?: string,
): Array<{ id: string; label: string }> {
  const options: Array<{ id: string; label: string }> = [];
  const seen = new Set<string>();

  for (const field of schema.fields ?? []) {
    const name = String(field.name ?? '').trim();
    if (!name || !isValidFieldName(name) || seen.has(name)) continue;
    seen.add(name);
    options.push({
      id: name,
      label: `${resolveFieldLabel(field, language, defaultLang)} (${name})`,
    });
  }

  for (const systemField of UNIQUENESS_SYSTEM_FIELD_OPTIONS) {
    if (seen.has(systemField.id)) continue;
    seen.add(systemField.id);
    options.push({ id: systemField.id, label: systemField.label });
  }

  return options;
}

export function scopeUsesDateDimension(scopeStrategy: UniquenessScopeDimension[] | undefined): boolean {
  return (scopeStrategy ?? []).some((d) => d === 'year' || d === 'month' || d === 'day');
}

export function formatUniquenessStrategyPreview(
  strategy: UniquenessStrategy | null | undefined,
): string {
  if (!strategy?.enabled) return '';
  const fields = strategy.fields ?? [];
  if (fields.length === 0) return '';

  const key = fields.join(' + ');
  const scope = strategy.scopeStrategy ?? [];
  if (scope.length === 0) {
    return `${key} (global)`;
  }

  const scopeLabel = scope.join(', ');
  const calendar =
    scopeUsesDateDimension(scope) && strategy.calendar ? ` · ${strategy.calendar}` : '';
  return `${key} · scope: ${scopeLabel}${calendar}`;
}

/** Preview for one or many uniqueness rules (legacy object or array). */
export function formatUniquenessPreview(
  strategy: UniquenessStrategy | UniquenessStrategy[] | null | undefined,
): string {
  const strategies = normalizeUniquenessStrategies(strategy).filter(
    (rule) => rule.enabled && (rule.fields?.length ?? 0) > 0,
  );
  if (strategies.length === 0) return '';
  return strategies.map(formatUniquenessStrategyPreview).filter(Boolean).join('\n');
}

export function normalizeUniquenessStrategy(raw: unknown): UniquenessStrategy {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_UNIQUENESS_STRATEGY, fields: [], scopeStrategy: [] };
  }

  const obj = raw as Record<string, unknown>;
  const enabled = obj.enabled === undefined ? true : obj.enabled === true;

  const fields = Array.isArray(obj.fields)
    ? uniqueStrings(
        obj.fields.filter(
          (f): f is string => typeof f === 'string' && isValidFieldName(f),
        ),
      )
    : [];

  const caseInsensitiveFields = Array.isArray(obj.caseInsensitiveFields)
    ? uniqueStrings(
        obj.caseInsensitiveFields.filter(
          (f): f is string => typeof f === 'string' && fields.includes(f),
        ),
      )
    : [];

  const scopeStrategy = Array.isArray(obj.scopeStrategy)
    ? uniqueStrings(
        obj.scopeStrategy.filter(
          (d): d is UniquenessScopeDimension =>
            typeof d === 'string' && SCOPE_IDS.has(d),
        ),
      )
    : [];

  const calendar: UniquenessCalendar | undefined =
    obj.calendar === 'shamsi' || obj.calendar === 'gregorian'
      ? obj.calendar
      : undefined;

  if (!enabled) {
    return {
      enabled: false,
      fields,
      scopeStrategy: [],
      ...(caseInsensitiveFields.length > 0 ? { caseInsensitiveFields } : {}),
    };
  }

  const strategy: UniquenessStrategy = {
    enabled: true,
    fields,
    scopeStrategy,
    ...(caseInsensitiveFields.length > 0 ? { caseInsensitiveFields } : {}),
  };

  if (scopeUsesDateDimension(scopeStrategy)) {
    strategy.calendar = calendar ?? 'shamsi';
  } else if (calendar) {
    strategy.calendar = calendar;
  }

  return strategy;
}

/**
 * Coerce legacy single-object uniquenessStrategy (or array) into a normalized array.
 */
export function normalizeUniquenessStrategies(
  raw: UniquenessStrategy | UniquenessStrategy[] | null | undefined | unknown,
): UniquenessStrategy[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (typeof raw === 'string') {
    try {
      return normalizeUniquenessStrategies(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  if (Array.isArray(raw)) {
    return raw.map((item) => normalizeUniquenessStrategy(item));
  }
  if (typeof raw === 'object') {
    return [normalizeUniquenessStrategy(raw)];
  }
  return [];
}

/** Returns an error message key suffix or null when valid. */
export function validateUniquenessStrategy(
  strategy: UniquenessStrategy,
): 'fields_required' | 'case_insensitive_subset' | null {
  if (!strategy.enabled) return null;
  if (!strategy.fields || strategy.fields.length === 0) {
    return 'fields_required';
  }
  const fieldsSet = new Set(strategy.fields);
  for (const name of strategy.caseInsensitiveFields ?? []) {
    if (!fieldsSet.has(name)) return 'case_insensitive_subset';
  }
  return null;
}

/**
 * Validate all enabled rules. Returns first error found, or null when all valid.
 */
export function validateUniquenessStrategies(
  strategies: UniquenessStrategy[],
): { index: number; error: 'fields_required' | 'case_insensitive_subset' } | null {
  for (let index = 0; index < strategies.length; index += 1) {
    const error = validateUniquenessStrategy(strategies[index]);
    if (error) {
      return { index, error };
    }
  }
  return null;
}

/**
 * Payload value for schema sync: validated strategy array, or `null` to clear remote config.
 * Legacy string sentinels (e.g. `"none"`) clear to `null` — Genora rejects non-objects.
 */
export function uniquenessStrategyForSync(
  strategy: UniquenessStrategy | UniquenessStrategy[] | null | undefined | unknown,
): UniquenessStrategy[] | null {
  if (strategy === undefined || strategy === null) return null;
  if (typeof strategy === 'string') {
    const trimmed = strategy.trim();
    if (!trimmed || trimmed.toLowerCase() === 'none') return null;
  }
  const normalized = normalizeUniquenessStrategies(strategy);
  const active = normalized.filter(
    (rule) => rule.enabled && (rule.fields?.length ?? 0) > 0,
  );
  if (active.length === 0) {
    // Preserve an explicit disabled payload when the only rule is disabled.
    if (normalized.length === 1 && !normalized[0].enabled) {
      const disabled = normalized[0];
      return [
        {
          enabled: false,
          fields: disabled.fields,
          scopeStrategy: [],
          ...(disabled.caseInsensitiveFields?.length
            ? { caseInsensitiveFields: disabled.caseInsensitiveFields }
            : {}),
        },
      ];
    }
    return null;
  }
  if (validateUniquenessStrategies(active)) return null;
  return active;
}

/**
 * Genora Schema Sync accepts `object | null` for `uniquenessStrategy`.
 * Coerce legacy primitives (e.g. `"none"`) to `null` without reshaping valid objects/arrays.
 */
export function coerceUniquenessStrategyForGenoraSync(
  raw: unknown,
): UniquenessStrategy | UniquenessStrategy[] | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object') return null;
  return raw as UniquenessStrategy | UniquenessStrategy[];
}

function applyUniquenessCoercionToSchemaObject(
  item: Record<string, unknown>,
): Record<string, unknown> {
  if (!Object.prototype.hasOwnProperty.call(item, 'uniquenessStrategy')) {
    return item;
  }
  return {
    ...item,
    uniquenessStrategy: coerceUniquenessStrategyForGenoraSync(item.uniquenessStrategy),
  };
}

function coerceUniquenessOnValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? applyUniquenessCoercionToSchemaObject(item as Record<string, unknown>)
        : item,
    );
  }
  if (value && typeof value === 'object') {
    return applyUniquenessCoercionToSchemaObject(value as Record<string, unknown>);
  }
  return value;
}

/**
 * Coerce invalid `uniquenessStrategy` values on integration schema sync payloads.
 * Supports a bare schema array, a single schema object, or a `{ data: ... }` wrapper.
 */
export function normalizeSchemaUniquenessStrategiesForSync<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return coerceUniquenessOnValue(data) as T;
  }

  if (typeof data !== 'object') {
    return data;
  }

  const obj = data as Record<string, unknown>;

  if (Object.prototype.hasOwnProperty.call(obj, 'data')) {
    return {
      ...obj,
      data: coerceUniquenessOnValue(obj.data),
    } as T;
  }

  return applyUniquenessCoercionToSchemaObject(obj) as T;
}

export function isUniquenessStrategyActive(
  strategy: UniquenessStrategy | UniquenessStrategy[] | null | undefined,
): boolean {
  return normalizeUniquenessStrategies(strategy).some(
    (rule) => rule.enabled && (rule.fields?.length ?? 0) > 0,
  );
}
