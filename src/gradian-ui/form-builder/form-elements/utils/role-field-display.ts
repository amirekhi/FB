import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import { formatDisplayDateLikeTable } from '@/gradian-ui/data-display/table/utils/display-date-format';
import {
  resolveFieldDecimalPointIsMandatory,
  resolveFieldDecimalPoints,
  resolveShowThousandSeparator,
} from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';
import {
  formatFormulaResult,
  type FormulaResultFormat,
} from '@/gradian-ui/formula-engine/utils/format-formula-result';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveDisplayLabel,
  resolveFieldTranslationLanguages,
  resolveFromTranslationsArray,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { extractLabels, normalizeOptionArray, normalizeOptionId } from './option-normalizer';

/**
 * Prefer `fieldName_translations` on a data row when present (e.g. schema
 * instances: singular_name + singular_name_translations).
 */
export function resolveCompanionFieldTranslations(
  fieldName: string | undefined,
  data: Record<string, unknown> | null | undefined,
  lang: string,
  defaultLang: string,
): string {
  if (!fieldName || !data || typeof data !== 'object') return '';
  const companion = data[`${fieldName}_translations`];
  if (!isTranslationArray(companion)) return '';
  return resolveFromTranslationsArray(companion, lang, defaultLang) || '';
}

export function isPickerLikeRoleComponent(component: string | undefined): boolean {
  const c = String(component ?? '')
    .toLowerCase()
    .replace(/_/g, '-');
  return (
    c === 'picker' ||
    c === 'popup-picker' ||
    c === 'popuppicker' ||
    c === 'popup-picker-input' ||
    c === 'pickerinput' ||
    // Parameter-group selects (e.g. production group) store ids like pickers.
    c === 'select'
  );
}

function pickerEntryId(entry: unknown): string | undefined {
  return normalizeOptionId(entry as Parameters<typeof normalizeOptionId>[0]);
}

/** Prefer a real display label; treat id-as-label as unresolved. */
function meaningfulPickerLabel(
  source: Record<string, unknown> | null | undefined,
  entryId: string | undefined,
  lang: string,
  defaultLang: string,
): string {
  if (!source || typeof source !== 'object') return '';

  const candidates: unknown[] = [
    source._resolvedLabel,
    source.label,
    source.name,
    source.title,
  ];
  for (const candidate of candidates) {
    if (candidate == null || candidate === '') continue;
    const resolved = resolveDisplayLabel(candidate, lang, defaultLang).trim();
    if (resolved && (!entryId || resolved !== entryId)) return resolved;
  }

  const first = resolveDisplayLabel(source.firstName, lang, defaultLang).trim();
  const last = resolveDisplayLabel(source.lastName, lang, defaultLang).trim();
  const personDisplay = [first, last].filter(Boolean).join(' ');
  if (personDisplay) return personDisplay;

  return '';
}

function lookupResolvedCompanion(
  field: { name?: string },
  entryId: string | undefined,
  data: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!field?.name || !entryId || !data || typeof data !== 'object') return null;
  const resolvedData = data[`_${field.name}_resolved`];
  if (Array.isArray(resolvedData)) {
    const matched = resolvedData.find(
      (item) => item && typeof item === 'object' && String((item as { id?: unknown }).id) === entryId,
    );
    return matched && typeof matched === 'object'
      ? (matched as Record<string, unknown>)
      : null;
  }
  if (
    resolvedData &&
    typeof resolvedData === 'object' &&
    String((resolvedData as { id?: unknown }).id) === entryId
  ) {
    return resolvedData as Record<string, unknown>;
  }
  return null;
}

export const resolvePickerEntry = (
  field: any,
  entry: any,
  data: any,
  lang?: string,
  defaultLang?: string,
): string => {
  if (entry === null || entry === undefined) {
    return '';
  }

  const resolvedLang = lang ?? getDefaultLanguage();
  const resolvedDefaultLang = defaultLang ?? getDefaultLanguage();
  const entryId = pickerEntryId(entry);

  if (typeof entry === 'object') {
    const fromEntry = meaningfulPickerLabel(entry, entryId, resolvedLang, resolvedDefaultLang);
    if (fromEntry) return fromEntry;

    const companion = lookupResolvedCompanion(field, entryId, data);
    const fromCompanion = meaningfulPickerLabel(
      companion,
      entryId,
      resolvedLang,
      resolvedDefaultLang,
    );
    if (fromCompanion) return fromCompanion;

    // extractLabels falls back to id; only use when it is a meaningful non-id label
    const labels = extractLabels(entry).filter((label) => !entryId || label !== entryId);
    if (labels.length > 0) return labels[0];

    if (entryId) return entryId;
    return JSON.stringify(entry);
  }

  if (typeof entry === 'string' || typeof entry === 'number') {
    const id = String(entry);
    const companion = lookupResolvedCompanion(field, id, data);
    const fromCompanion = meaningfulPickerLabel(companion, id, resolvedLang, resolvedDefaultLang);
    if (fromCompanion) return fromCompanion;
    return id;
  }

  return String(entry);
};

function schemaFieldDateIncludeTime(component: string | undefined): boolean | null {
  const c = String(component ?? '').toLowerCase();
  if (c === 'date') return false;
  if (c === 'datetime' || c === 'datetime-local') return true;
  return null;
}

function formatSchemaDateEntries(
  field: { component?: string },
  valueArray: unknown[],
  joiner: string,
  localeCode: string,
): string | null {
  const includeTime = schemaFieldDateIncludeTime(field.component);
  if (includeTime === null) return null;
  const parts = valueArray
    .map((entry) => {
      if (entry === null || entry === undefined) return '';
      const d =
        entry instanceof Date
          ? entry
          : new Date(typeof entry === 'number' || typeof entry === 'string' ? entry : NaN);
      if (Number.isNaN(d.getTime())) return '';
      return formatDisplayDateLikeTable(d, includeTime, localeCode);
    })
    .filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join(joiner).trim();
}

export function isNumericRoleFieldComponent(component: string | undefined): boolean {
  const c = String(component ?? '').toLowerCase().replace(/_/g, '-');
  return c === 'number' || c === 'slider' || c === 'formula';
}

export function resolveRoleFieldLabel(
  field: {
    label?: string | Array<Record<string, string>>;
    translations?: Array<Record<string, string>>;
    name?: string;
  },
  lang: string,
  defaultLang: string,
): string {
  return (
    resolveSchemaFieldLabel(
      { label: field.label, translations: field.translations },
      lang,
      defaultLang,
    ) ||
    (typeof field.label === 'string' ? field.label : '') ||
    field.name ||
    ''
  );
}

export function formatNumericRoleFieldValue(
  field: {
    component?: string;
    formulaConfig?: { format?: FormulaResultFormat; precision?: number };
    validation?: Record<string, unknown>;
    decimalPoints?: number;
  },
  rawValue: unknown,
  locale: string,
): string {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '';

  const parseOne = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const cleaned = value.replace(/,/g, '').trim();
      if (!cleaned) return null;
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  };

  const formatOne = (value: unknown): string => {
    const num = parseOne(value);
    if (num === null) return value == null ? '' : String(value);
    const format =
      String(field.component ?? '').toLowerCase() === 'formula'
        ? (field.formulaConfig?.format ?? 'number')
        : 'number';
    return formatFormulaResult(num, {
      decimalPoints: resolveFieldDecimalPoints(field),
      decimalPointIsMandatory: resolveFieldDecimalPointIsMandatory(field),
      showThousandSeparator: resolveShowThousandSeparator(field),
      format,
      locale,
    });
  };

  if (Array.isArray(rawValue)) {
    return rawValue.map(formatOne).filter(Boolean).join(' | ').trim();
  }

  return formatOne(rawValue);
}

/**
 * Plain-text display for a single schema field (role lines, subtitles, cards).
 * Number / slider / formula values respect decimal and thousand-separator field config.
 */
export function formatFieldValueTextForRoleDisplay(
  field: any,
  rawValue: unknown,
  data: any,
  _schema: FormSchema,
  lang: string,
  defaultLang: string,
  joiner = ' | ',
): string {
  const preferred = resolveFieldTranslationLanguages(field, lang, defaultLang);
  lang = preferred.lang;
  defaultLang = preferred.defaultLang;

  if (isNumericRoleFieldComponent(field?.component)) {
    return formatNumericRoleFieldValue(field, rawValue, lang);
  }

  const companionTranslated = resolveCompanionFieldTranslations(
    field?.name,
    data,
    lang,
    defaultLang,
  );
  if (companionTranslated) {
    return companionTranslated;
  }

  const valueArray = Array.isArray(rawValue)
    ? rawValue
    : rawValue !== undefined && rawValue !== null
      ? [rawValue]
      : [];

  // Picker values are often minimized to `[{ id }]` or hydrated as `[{ id, label }]`,
  // which can look like a translation array. Resolve pickers before that check —
  // inline labels work even when `targetSchema` is absent (e.g. tab title fixtures).
  if (isPickerLikeRoleComponent(field?.component)) {
    const pickerStrings = valueArray
      .map((entry) => resolvePickerEntry(field, entry, data, lang, defaultLang))
      .filter(Boolean);
    if (pickerStrings.length > 0) {
      return pickerStrings.join(joiner).trim();
    }
  }

  if (isTranslationArray(rawValue)) {
    return resolveFromTranslationsArray(rawValue, lang, defaultLang);
  }

  if (rawValue !== undefined && rawValue !== null && typeof rawValue === 'object') {
    // Prefer resolveDisplayLabel so caller lang wins over the language store
    // (getPrimaryDisplayString reads the store and can disagree with `lang`).
    const fromDisplayLabel = resolveDisplayLabel(rawValue, lang, defaultLang).trim();
    if (fromDisplayLabel && fromDisplayLabel !== '[object Object]') {
      return fromDisplayLabel;
    }
    const resolved = getPrimaryDisplayString(rawValue);
    if (resolved && resolved.trim() !== '' && resolved !== '[object Object]') {
      return resolved;
    }
  }

  if (isTranslationArray(rawValue)) {
    return resolveFromTranslationsArray(rawValue, lang, defaultLang);
  }

  if (rawValue !== undefined && rawValue !== null && typeof rawValue === 'object') {
    // Prefer resolveDisplayLabel so caller lang wins over the language store
    // (getPrimaryDisplayString reads the store and can disagree with `lang`).
    const fromDisplayLabel = resolveDisplayLabel(rawValue, lang, defaultLang).trim();
    if (fromDisplayLabel && fromDisplayLabel !== '[object Object]') {
      return fromDisplayLabel;
    }
    const resolved = getPrimaryDisplayString(rawValue);
    if (resolved && resolved.trim() !== '' && resolved !== '[object Object]') {
      return resolved;
    }
  }

  if (field.component === 'select' && field.options && field.options.length > 0) {
    const selectStrings = valueArray
      .map((entry) => {
        if (entry === null || entry === undefined) return '';
        if (typeof entry === 'object') {
          const labels = extractLabels(entry);
          if (labels.length > 0) return labels[0];
          return '';
        }
        const entryId = String(entry);
        const option = field.options.find((opt: { id?: string; value?: string; label?: unknown }) =>
          String(opt.id) === entryId || String(opt.value) === entryId,
        );
        if (option) {
          return resolveDisplayLabel(option.label ?? option.id ?? entryId, lang, defaultLang) || entryId;
        }
        return entryId;
      })
      .filter(Boolean);
    return selectStrings.join(joiner).trim();
  }

  const dateJoined = formatSchemaDateEntries(field, valueArray, joiner, lang);
  if (dateJoined) return dateJoined;

  const labels = extractLabels(valueArray);
  if (labels.length > 0) {
    return labels.join(joiner).trim();
  }

  const fallbackStrings = valueArray
    .map((entry) => {
      if (entry === null || entry === undefined) return '';
      if (typeof entry === 'object') {
        return (
          getPrimaryDisplayString(entry) ||
          resolveDisplayLabel(entry, lang, defaultLang) ||
          ''
        );
      }
      return String(entry);
    })
    .filter((s) => Boolean(s) && s !== '[object Object]');

  return fallbackStrings.join(joiner).trim();
}

/** `Quantity: 1,234.50` style segment for subtitle role fields. */
export function formatLabeledSubtitleFieldSegment(
  field: any,
  data: any,
  schema: FormSchema,
  lang?: string,
  defaultLang?: string,
  joiner = ' | ',
): string {
  const resolvedLang = lang ?? getDefaultLanguage();
  const resolvedDefaultLang = defaultLang ?? getDefaultLanguage();
  const rawValue = data?.[field.name];
  const valueText = formatFieldValueTextForRoleDisplay(
    field,
    rawValue,
    data,
    schema,
    resolvedLang,
    resolvedDefaultLang,
    joiner,
  );
  if (!valueText.trim()) return '';
  const label = resolveRoleFieldLabel(field, resolvedLang, resolvedDefaultLang);
  return `${label}: ${valueText}`;
}

/** Select/picker subtitle fields that can render as option badges. */
export function subtitleFieldCanRenderAsBadge(field: {
  component?: string;
  targetSchema?: string;
} | null | undefined): boolean {
  return Boolean(field?.targetSchema) && isPickerLikeRoleComponent(field?.component);
}

/** Merge `_{field}_resolved` hydration onto stored picker/select values (label, icon, color). */
export function mergePickerCompanionValue(
  field: { name?: string },
  data: Record<string, unknown> | null | undefined,
): unknown {
  if (!field?.name || !data || typeof data !== 'object') return undefined;
  const raw = data[field.name];
  const companion = data[`_${field.name}_resolved`];
  if (raw == null && companion == null) return undefined;

  const companions: Record<string, unknown>[] =
    companion == null
      ? []
      : Array.isArray(companion)
        ? companion.filter(
            (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
          )
        : typeof companion === 'object'
          ? [companion as Record<string, unknown>]
          : [];

  const options = normalizeOptionArray(raw);
  if (options.length === 0) {
    if (companions.length === 1) return companions[0];
    if (companions.length > 0) return companions;
    return raw;
  }

  return options.map((opt) => {
    const id = normalizeOptionId(opt);
    const match = id
      ? companions.find((item) => String(item.id ?? '') === id)
      : undefined;
    if (!match) return opt;
    const resolvedLabel =
      (typeof match._resolvedLabel === 'string' && match._resolvedLabel.trim()) ||
      match.label ||
      match.title ||
      opt.label;
    return {
      ...opt,
      ...match,
      id: id ?? opt.id,
      label: resolvedLabel,
      icon: match.icon ?? opt.icon,
      color: match.color ?? opt.color,
    };
  });
}
