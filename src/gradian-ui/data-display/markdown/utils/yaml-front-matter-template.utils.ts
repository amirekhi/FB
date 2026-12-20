import {
  coerceFrontMatterNumber,
  formatFrontMatterDate,
  formatFrontMatterDurationMs,
  formatFrontMatterLabel,
  formatFrontMatterScalar,
  type YamlFrontMatterData,
} from './parse-yaml-front-matter';
import {
  DEFAULT_UNKNOWN_FIELD_TEMPLATE,
  type ResolvedYamlFrontMatterField,
  type YamlFrontMatterFieldTemplate,
  type YamlFrontMatterPanelTemplate,
  type YamlFrontMatterSubtitleTemplate,
  type YamlFrontMatterTitleTemplate,
  type YamlFrontMatterValueFormat,
} from './yaml-front-matter-template.types';

export function formatSuiteTitle(suiteSlug: unknown): string {
  if (typeof suiteSlug !== 'string' || !suiteSlug.trim()) {
    return 'Document';
  }
  return suiteSlug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatTestTypeLabel(testType: unknown): string {
  if (typeof testType !== 'string') return formatFrontMatterScalar(testType);
  return testType
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatFrontMatterValue(
  value: unknown,
  format: YamlFrontMatterValueFormat = 'scalar',
  options?: { precision?: number },
): string {
  switch (format) {
    case 'date':
      return formatFrontMatterDate(value) ?? '—';
    case 'duration':
      return formatFrontMatterDurationMs(value, options?.precision) ?? '—';
    case 'test-type':
      return formatTestTypeLabel(value);
    case 'suite-title':
      return formatSuiteTitle(value);
    case 'uppercase':
      return typeof value === 'string' ? value.toUpperCase() : formatFrontMatterScalar(value);
    case 'mono':
    case 'scalar':
    default:
      return formatFrontMatterScalar(value);
  }
}

export function isEmptyFrontMatterValue(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === 'string') return value.trim() === '';
  return false;
}

export function resolveFieldRawValue(
  field: YamlFrontMatterFieldTemplate,
  data: YamlFrontMatterData,
): unknown {
  if ('value' in field && field.value !== undefined) {
    return field.value;
  }
  return data[field.key];
}

export function resolveFrontMatterField(
  field: YamlFrontMatterFieldTemplate,
  data: YamlFrontMatterData,
): ResolvedYamlFrontMatterField {
  const rawValue = resolveFieldRawValue(field, data);
  const displayValue = formatFrontMatterValue(rawValue, field.format, {
    precision: field.precision,
  });
  const isEmpty = isEmptyFrontMatterValue(rawValue);

  return {
    template: field,
    label: field.label ?? formatFrontMatterLabel(field.key),
    rawValue,
    displayValue,
    isEmpty,
  };
}

export function resolveTitleText(
  title: YamlFrontMatterTitleTemplate,
  data: YamlFrontMatterData,
): { primary: string; secondary: string | null } {
  const primaryRaw = data[title.primaryKey] ?? (title.fallbackKey ? data[title.fallbackKey] : null);
  const primary =
    typeof primaryRaw === 'string' && primaryRaw.trim()
      ? primaryRaw
      : formatSuiteTitle(primaryRaw);

  let secondary: string | null = null;
  if (title.secondaryKey) {
    const secondaryRaw = data[title.secondaryKey];
    secondary = formatFrontMatterValue(secondaryRaw, title.secondaryFormat ?? 'suite-title');
    if (secondary === '—') secondary = null;
  }

  return { primary, secondary };
}

export function resolveSubtitleText(
  subtitle: YamlFrontMatterSubtitleTemplate,
  data: YamlFrontMatterData,
): string | null {
  const raw = data[subtitle.key];
  const text = formatFrontMatterValue(raw, subtitle.format ?? 'date');
  return text === '—' ? null : text;
}

export function collectKnownTemplateKeys(template: YamlFrontMatterPanelTemplate): Set<string> {
  const keys = new Set<string>(template.knownKeys ?? []);
  for (const section of template.sections) {
    for (const field of section.fields) {
      keys.add(field.key);
    }
  }
  if (template.title) {
    keys.add(template.title.primaryKey);
    if (template.title.fallbackKey) keys.add(template.title.fallbackKey);
    if (template.title.secondaryKey) keys.add(template.title.secondaryKey);
  }
  if (template.subtitle) {
    keys.add(template.subtitle.key);
  }
  return keys;
}

export function buildGenericDetailFields(
  data: YamlFrontMatterData,
  excludeKeys: ReadonlySet<string>,
  defaults: Partial<Omit<YamlFrontMatterFieldTemplate, 'key' | 'label' | 'value'>> = {},
): YamlFrontMatterFieldTemplate[] {
  const fieldDefaults = { ...DEFAULT_UNKNOWN_FIELD_TEMPLATE, ...defaults };

  return Object.keys(data)
    .filter((key) => !excludeKeys.has(key))
    .map((key) => ({
      ...fieldDefaults,
      key,
      label: formatFrontMatterLabel(key),
    }));
}

export function statusBadgeVariant(
  status: string,
): 'success' | 'destructive' | 'warning' | 'secondary' {
  const normalized = status.toLowerCase();
  if (normalized === 'passed' || normalized === 'pass' || normalized === 'success') {
    return 'success';
  }
  if (normalized === 'failed' || normalized === 'fail' || normalized === 'error') {
    return 'destructive';
  }
  if (normalized === 'skipped' || normalized === 'skip') {
    return 'warning';
  }
  return 'secondary';
}

export function coerceIndicatorNumber(value: unknown): number {
  return coerceFrontMatterNumber(value) ?? 0;
}
