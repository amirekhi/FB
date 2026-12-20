import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import type { QuadrantPoint, QuadrantPointBadge } from '@/components/ui/quadrant-matrix';
import { resolveDisplayLabel, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveDisplayedFieldLabel } from '@/gradian-ui/shared/utils/entity-system-field-label';
import { resolveSystemGroupBadgeMetadata } from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import {
  getArrayValuesByRole,
  getSingleValueByRole,
  getValueByRole,
} from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';
import {
  readFieldThresholds,
  resolveThresholdBound,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';

export const QUADRANT_NUMERIC_COMPONENTS = new Set([
  'number',
  'slider',
  'rating',
  'numberinput',
  'number-input-animated',
  'animated-counting-number',
]);

export type QuadrantDataMode = 'raw' | 'schema';

/** Crockford ULID / opaque graph ids should never appear as tooltip copy. */
function looksLikeOpaqueId(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(trimmed)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return true;
  }
  // Truncated ULID tails like "...D7WWZ9EMY5J3KH56J76A"
  if (/^[0-9A-HJKMNP-TV-Z]{16,}$/i.test(trimmed)) return true;
  return false;
}

function isUsableDetail(text: string | undefined, entityId: string): text is string {
  if (!text?.trim()) return false;
  const trimmed = text.trim();
  if (trimmed === entityId) return false;
  if (looksLikeOpaqueId(trimmed)) return false;
  return true;
}

export function isQuadrantNumericField(field: FormField | null | undefined): boolean {
  if (!field || field.inactive) return false;
  const component = String(field.component ?? '').toLowerCase();
  return QUADRANT_NUMERIC_COMPONENTS.has(component);
}

export function listQuadrantNumericFields(schema: FormSchema | null | undefined): FormField[] {
  const numeric = (schema?.fields ?? []).filter(isQuadrantNumericField);
  const preferred = numeric.filter((f) => f.allowQuadrantView);
  return preferred.length >= 2 ? preferred : numeric;
}

export function canShowQuadrantForSchema(schema: FormSchema | null | undefined): boolean {
  if (!schema?.allowQuadrantView) return false;
  return listQuadrantNumericFields(schema).length >= 2;
}

export function fieldAxisBounds(field: FormField | null | undefined): { min: number; max: number } {
  const scale = resolveFieldAxisScale(field);
  return { min: scale.min, max: scale.max };
}

export type FieldAxisScale = {
  min: number;
  max: number;
  step: number;
  stepType?: 'default' | 'twoPowers';
};

function readFiniteNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function stepDecimalPlaces(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const text = String(step);
  if (!text.includes('.')) return 0;
  return text.split('.')[1]?.replace(/0+$/, '').length ?? 0;
}

/** Resolve min / max / step from field top-level props or validation. */
export function resolveFieldAxisScale(field: FormField | null | undefined): FieldAxisScale {
  const anyField = field as FormField & {
    min?: unknown;
    max?: unknown;
    step?: unknown;
    stepType?: unknown;
  };
  const min =
    readFiniteNumber(anyField?.min) ??
    readFiniteNumber(field?.validation?.min) ??
    0;
  const max =
    readFiniteNumber(anyField?.max) ??
    readFiniteNumber(field?.validation?.max) ??
    100;
  const step =
    readFiniteNumber(anyField?.step) ??
    readFiniteNumber((field?.validation as { step?: unknown } | undefined)?.step) ??
    1;
  const stepType = anyField?.stepType === 'twoPowers' ? 'twoPowers' : 'default';
  if (!(max > min)) {
    return { min: 0, max: 100, step: step > 0 ? step : 1, stepType: 'default' };
  }
  return { min, max, step: step > 0 ? step : 1, stepType };
}

export function snapToAxisStep(value: number, scale: FieldAxisScale): number {
  if (scale.stepType === 'twoPowers') {
    if (!(value > 0)) return 2 ** scale.min;
    const exp = Math.log2(value);
    const s = scale.step > 0 ? scale.step : 1;
    const snappedExp =
      Math.round((Math.max(scale.min, Math.min(scale.max, exp)) - scale.min) / s) * s + scale.min;
    const clampedExp = Math.max(scale.min, Math.min(scale.max, snappedExp));
    return 2 ** clampedExp;
  }

  const s = scale.step > 0 ? scale.step : 1;
  const raw = Math.round((value - scale.min) / s) * s + scale.min;
  const rounded = Number(raw.toFixed(Math.max(stepDecimalPlaces(s), 6)));
  return Math.min(Math.max(rounded, scale.min), scale.max);
}

export function readNumericFieldValue(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const row = raw as Record<string, unknown>;
    if ('value' in row) return readNumericFieldValue(row.value);
    if ('score' in row) return readNumericFieldValue(row.score);
  }
  return null;
}

export function valueToPlotScore(value: number, scale: FieldAxisScale): number {
  const snapped = snapToAxisStep(value, scale);
  if (scale.stepType === 'twoPowers') {
    const exp = Math.log2(Math.max(snapped, Number.EPSILON));
    const ratio = (exp - scale.min) / (scale.max - scale.min || 1);
    return Math.max(0, Math.min(100, ratio * 100));
  }
  const ratio = (snapped - scale.min) / (scale.max - scale.min || 1);
  return Math.max(0, Math.min(100, ratio * 100));
}

export function plotScoreToValue(score: number, scale: FieldAxisScale): number {
  const clamped = Math.max(0, Math.min(100, score));
  if (scale.stepType === 'twoPowers') {
    const exp = scale.min + (clamped / 100) * (scale.max - scale.min);
    return snapToAxisStep(2 ** exp, scale);
  }
  const raw = scale.min + (clamped / 100) * (scale.max - scale.min);
  return snapToAxisStep(raw, scale);
}

/** Snap a continuous 0–100 plot score onto the field's discrete steps. */
export function snapPlotScore(score: number, scale: FieldAxisScale): number {
  return valueToPlotScore(plotScoreToValue(score, scale), scale);
}

export function formatAxisValue(value: number, scale: FieldAxisScale): string {
  if (scale.stepType === 'twoPowers') return String(value);
  const decimals = stepDecimalPlaces(scale.step);
  if (decimals > 0) return value.toFixed(decimals);
  return String(Math.round(value));
}

/** Axis tick labels: for twoPowers, min/max are exponents so show 2^n. */
export function formatAxisBound(bound: 'min' | 'max', scale: FieldAxisScale): string {
  if (scale.stepType === 'twoPowers') {
    return String(2 ** (bound === 'min' ? scale.min : scale.max));
  }
  return formatAxisValue(bound === 'min' ? scale.min : scale.max, scale);
}

function readEntityLabel(
  entity: Record<string, unknown>,
  schema: FormSchema,
  language: string,
  defaultLang: string,
): string {
  const titleByRole = getValueByRole(schema, entity, 'title').trim();
  if (titleByRole && !looksLikeOpaqueId(titleByRole)) return titleByRole;

  const candidates = ['title', 'name', 'label'] as const;
  for (const key of candidates) {
    const raw = entity[key];
    if (typeof raw === 'string' && raw.trim() && !looksLikeOpaqueId(raw)) return raw.trim();
    const resolved = resolveDisplayLabel(raw, language, defaultLang);
    if (resolved?.trim() && !looksLikeOpaqueId(resolved)) return resolved.trim();
  }
  return 'Item';
}

function resolveStatusBadge(
  schema: FormSchema,
  entity: Record<string, unknown>,
  language: string,
  defaultLang: string,
): QuadrantPointBadge | null {
  const hasStatusGroup = Array.isArray(schema.statusGroup) && schema.statusGroup.length > 0;
  const statusFieldDef = schema.fields?.find((field) => field.role === 'status' || field.name === 'status');
  if (!hasStatusGroup && !statusFieldDef) return null;

  const statusRoleValues = getArrayValuesByRole(schema, entity, 'status');
  const rawFromField = statusFieldDef ? entity[statusFieldDef.name] : undefined;
  const normalized =
    normalizeOptionArray(rawFromField)[0] ??
    normalizeOptionArray(statusRoleValues)[0] ??
    normalizeOptionArray(entity.status)[0];

  const fromRole = getSingleValueByRole(schema, entity, 'status', '');
  const labelRaw =
    normalized?.label ??
    (fromRole && String(fromRole).trim() !== '' ? fromRole : undefined) ??
    getPrimaryDisplayString(rawFromField) ??
    getPrimaryDisplayString(entity.status) ??
    (normalized?.id != null ? String(normalized.id) : undefined);

  const label =
    resolveDisplayLabel(labelRaw, language, defaultLang).trim() ||
    (typeof labelRaw === 'string' ? labelRaw.trim() : '');
  if (!label || looksLikeOpaqueId(label)) return null;

  return {
    kind: 'status',
    label,
    color: (typeof normalized?.color === 'string' && normalized.color.trim()) || 'outline',
  };
}

export function resolveQuadrantPointBadges(
  schema: FormSchema,
  entity: Record<string, unknown>,
  language: string,
  defaultLang: string,
): QuadrantPointBadge[] {
  const badges: QuadrantPointBadge[] = [];
  const status = resolveStatusBadge(schema, entity, language, defaultLang);
  if (status) badges.push(status);

  for (const kind of ['entityType', 'entityCategory'] as const) {
    const meta = resolveSystemGroupBadgeMetadata(schema, entity, kind, language, defaultLang);
    if (!meta?.label?.trim() || looksLikeOpaqueId(meta.label)) continue;
    badges.push({
      kind,
      label: meta.label.trim(),
      color: meta.color,
    });
  }
  return badges;
}

export function entitiesToQuadrantPoints(args: {
  entities: Array<Record<string, unknown>>;
  schema: FormSchema;
  xField: FormField;
  yField: FormField;
  language?: string;
  defaultLang?: string;
}): QuadrantPoint[] {
  const language = args.language ?? 'en';
  const defaultLang = args.defaultLang ?? getDefaultLanguage();
  const xBounds = resolveFieldAxisScale(args.xField);
  const yBounds = resolveFieldAxisScale(args.yField);
  const xKey = args.xField.name || args.xField.id;
  const yKey = args.yField.name || args.yField.id;

  const points: QuadrantPoint[] = [];
  for (const entity of args.entities) {
    if (!entity || entity.id == null) continue;
    const entityId = String(entity.id);
    const xRaw = readNumericFieldValue(entity[xKey] ?? entity[args.xField.id]);
    const yRaw = readNumericFieldValue(entity[yKey] ?? entity[args.yField.id]);
    if (xRaw == null || yRaw == null) continue;

    let detail: string | undefined;
    const subtitleField = args.schema.fields?.find((f) => f.role === 'subtitle');
    if (subtitleField?.name) {
      const sub = resolveDisplayLabel(entity[subtitleField.name], language, defaultLang);
      if (isUsableDetail(sub, entityId)) detail = sub.trim();
    }

    const badges = resolveQuadrantPointBadges(args.schema, entity, language, defaultLang);
    const entityTypeColor = badges.find((b) => b.kind === 'entityType')?.color;

    points.push({
      id: entityId,
      label: readEntityLabel(entity, args.schema, language, defaultLang),
      detail,
      badges,
      color: entityTypeColor,
      x: valueToPlotScore(xRaw, xBounds),
      y: valueToPlotScore(yRaw, yBounds),
      image:
        typeof entity.image === 'string'
          ? entity.image
          : typeof entity.avatar === 'string'
            ? entity.avatar
            : undefined,
    });
  }
  return points;
}

export function resolveFieldLabel(
  field: FormField,
  language: string,
  defaultLang: string,
  schema?: FormSchema | null,
): string {
  if (schema) {
    const named = resolveDisplayedFieldLabel(field, schema, language, defaultLang)?.trim();
    if (named) return named;
  }
  return (
    resolveSchemaFieldLabel(field, language, defaultLang)?.trim() ||
    field.name ||
    field.id ||
    'Field'
  );
}

export function findFieldByKey(
  schema: FormSchema | null | undefined,
  key: string | null | undefined,
): FormField | null {
  if (!schema || !key) return null;
  return (
    schema.fields?.find((f) => f.id === key || f.name === key) ?? null
  );
}

export type QuadrantAxisThresholdBand = {
  /** Plot score 0–100 for band start. */
  fromPlot: number;
  /** Plot score 0–100 for band end. */
  toPlot: number;
  label: string;
  color: string;
};

/** Resolve field validation thresholds into labeled plot bands for quadrant axes. */
export function resolveFieldAxisThresholdBands(
  field: FormField | null | undefined,
  language: string,
  defaultLang: string,
): QuadrantAxisThresholdBand[] {
  if (!field) return [];
  const scale = resolveFieldAxisScale(field);
  const thresholds = readFieldThresholds(field.validation as Record<string, unknown> | undefined);
  if (thresholds.length === 0) return [];

  const bands: QuadrantAxisThresholdBand[] = [];
  for (const th of thresholds) {
    const fromRaw = resolveThresholdBound(th.from);
    const toRaw = resolveThresholdBound(th.to);
    const fromValue = fromRaw ?? scale.min;
    const toValue = toRaw ?? scale.max;
    if (!(toValue > fromValue)) continue;
    const label =
      resolveDisplayLabel(th.caption, language, defaultLang).trim() ||
      (typeof th.caption === 'string' ? th.caption.trim() : '');
    if (!label) continue;
    bands.push({
      fromPlot: valueToPlotScore(fromValue, scale),
      toPlot: valueToPlotScore(toValue, scale),
      label,
      color: th.color,
    });
  }
  return bands;
}

/** Pick the band that contains a plot score (0–100). */
export function findAxisThresholdBandAtPlot(
  bands: QuadrantAxisThresholdBand[],
  plotScore: number,
): QuadrantAxisThresholdBand | null {
  if (!bands.length) return null;
  const score = Math.max(0, Math.min(100, plotScore));
  for (const band of bands) {
    const lo = Math.min(band.fromPlot, band.toPlot);
    const hi = Math.max(band.fromPlot, band.toPlot);
    if (score >= lo && score < hi) return band;
  }
  // Include the closed end of the last band.
  const last = bands[bands.length - 1];
  const lo = Math.min(last.fromPlot, last.toPlot);
  const hi = Math.max(last.fromPlot, last.toPlot);
  if (score >= lo && score <= hi) return last;
  return null;
}
