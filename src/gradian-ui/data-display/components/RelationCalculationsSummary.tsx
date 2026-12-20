'use client';

import React, { useMemo } from 'react';
import type { FormSchema, FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import type { RelationCalculationSummary } from '@/gradian-ui/shared/types/relation-calculation-spec';
import {
  resolveSchemaFieldLabel,
  resolveFromTranslationsArray,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useAggregationTypes, type AggregationType } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import { cn } from '@/gradian-ui/shared/utils';
import {
  METRIC_CARD_GRADIENT_CLASSES,
  METRIC_CARD_ICON_COLOR_CLASSES,
  normalizeMetricCardColor,
  getMetricCardTextColorParts,
} from '@/gradian-ui/shared/utils/metric-card-style-maps';
import { AggregationSymbolIcon } from '@/gradian-ui/data-display/utils/aggregation-symbol-icon';

function findFieldOnSchema(schema: FormSchema | null | undefined, fieldKey: string): FormField | undefined {
  if (!schema?.fields?.length) return undefined;
  return schema.fields.find((f) => f.name === fieldKey || f.id === fieldKey);
}

/** Title for relation-only row count (`count` / `countdistinct` with no field): singular/plural target schema name. */
function resolveRelationTargetSchemaTitle(
  summary: RelationCalculationSummary,
  lang: string,
  defaultLang: string,
): string | null {
  const noField = !summary.fieldName || String(summary.fieldName).trim() === '';
  const sing = summary.relationTargetSingularLabel;
  const plur = summary.relationTargetPluralLabel;
  if (!noField || sing == null || plur == null) return null;
  const nRaw = summary.value;
  const n = nRaw != null && Number.isFinite(Number(nRaw)) ? Math.round(Number(nRaw)) : 0;
  const raw = n === 1 ? sing : plur;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (Array.isArray(raw) && raw.length > 0) {
    const resolved = resolveFromTranslationsArray(raw, lang, defaultLang);
    if (resolved) return resolved;
  }
  return null;
}

/** Prefer API `fieldLabel` (string or translation rows), then live schema field, then technical `fieldName`. */
function resolveMetricFieldLabel(
  summary: RelationCalculationSummary,
  field: FormField | undefined,
  lang: string,
  defaultLang: string,
): string {
  const relationTitle = resolveRelationTargetSchemaTitle(summary, lang, defaultLang);
  if (relationTitle) return relationTitle;
  const raw = summary.fieldLabel;
  if (raw != null) {
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (Array.isArray(raw) && raw.length > 0) {
      const resolved = resolveFromTranslationsArray(raw, lang, defaultLang);
      if (resolved) return resolved;
    }
  }
  if (field) {
    const fromSchema = resolveSchemaFieldLabel(field, lang, defaultLang);
    if (fromSchema.trim()) return fromSchema;
  }
  return summary.fieldName;
}

function formatSummaryDisplayValue(value: number | string | null | undefined, locale: string): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'string') {
    const t = value.trim();
    return t === '' ? '—' : value;
  }
  if (!Number.isFinite(value)) {
    return '—';
  }
  try {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: 6,
      minimumFractionDigits: 0,
      useGrouping: true,
    }).format(value);
  } catch {
    return String(value);
  }
}

function fieldUnitSuffix(field: FormField | undefined): string {
  if (!field) return '';
  const v = field.validation as Record<string, unknown> | undefined;
  const u = (v?.unit ?? (field as unknown as { unit?: string }).unit) as string | undefined;
  return typeof u === 'string' && u.trim() ? u.trim() : '';
}

export interface RelationCalculationsSummaryBodyProps {
  summaries: RelationCalculationSummary[] | null | undefined;
  /** Preloaded aggregation metadata (avoids `useQuery` per table cell). */
  aggregationTypes: AggregationType[];
  language: string;
  defaultLang: string;
  targetSchemasById?: Record<string, FormSchema | undefined>;
  compact?: boolean;
  showRelatedCount?: boolean;
  className?: string;
  /** Lay out multiple summary cards in a row (wraps). Default: vertical stack. */
  wrapDirection?: 'column' | 'row';
  /**
   * When true, first line reads `Proposed amount | Sum` (field label, pipe, aggregation in accent color);
   * unit (e.g. USD) is shown before the formatted number on the next line.
   */
  aggregationInTitle?: boolean;
}

/**
 * Pure presentation: use via `RelationCalculationsSummary` or pass preloaded `aggregationTypes` from a parent
 * that already called `useAggregationTypes` (e.g. table view with many rows).
 */
export function RelationCalculationsSummaryBody({
  summaries,
  aggregationTypes,
  language,
  defaultLang,
  targetSchemasById = {},
  compact = false,
  showRelatedCount = false,
  className,
  wrapDirection = 'column',
  aggregationInTitle = false,
}: RelationCalculationsSummaryBodyProps) {
  const aggByNameLower = useMemo(() => {
    const m = new Map<string, AggregationType>();
    for (const t of aggregationTypes) {
      if (t?.name) m.set(String(t.name).toLowerCase(), t);
    }
    return m;
  }, [aggregationTypes]);

  const list = Array.isArray(summaries) ? summaries : [];
  if (list.length === 0) {
    return null;
  }

  const locale = language || defaultLang || 'en';
  const gapOuter = wrapDirection === 'row' ? 'gap-2' : compact ? 'gap-2' : 'gap-2.5';

  return (
    <div
      className={cn(
        'flex min-w-0',
        wrapDirection === 'row' ? 'flex-row flex-wrap items-stretch' : 'flex-col',
        gapOuter,
        className,
      )}
    >
      {list.map((s, idx) => {
        const targetSchema = targetSchemasById[s.otherSchemaId];
        const field = findFieldOnSchema(targetSchema, s.fieldName);
        const title = resolveMetricFieldLabel(s, field, language, defaultLang);
        const aggType = aggByNameLower.get(String(s.aggregationType || '').toLowerCase());
        const aggShort = aggType?.title || aggType?.name || s.aggregationType;
        const colorKey = normalizeMetricCardColor(aggType?.color);
        const gradientClass = METRIC_CARD_GRADIENT_CLASSES[colorKey] ?? METRIC_CARD_GRADIENT_CLASSES.violet;
        const iconBgClass = METRIC_CARD_ICON_COLOR_CLASSES[colorKey] ?? METRIC_CARD_ICON_COLOR_CLASSES.violet;
        const { label: labelColor, value: valueColor, unit: unitColor } = getMetricCardTextColorParts(colorKey);
        const num = formatSummaryDisplayValue(s.value, locale);
        const unit = typeof s.value === 'string' ? '' : fieldUnitSuffix(field);
        const iconBox = compact ? 'rounded-md p-1' : 'rounded-lg p-1.5';
        const iconGlyph = compact ? 'h-3 w-3' : 'h-3.5 w-3.5';
        const rowKey = s.key || `${s.otherSchemaId}-${s.fieldName}-${s.aggregationType}-${idx}`;

        return (
          <div
            key={rowKey}
            className={cn(
              'group relative min-w-0 overflow-hidden rounded-xl border bg-linear-to-br shadow-sm',
              wrapDirection === 'row'
                ? 'min-w-38 max-w-60 flex-1 basis-42 px-2 py-1.5'
                : compact
                  ? 'px-2 py-2'
                  : 'px-2.5 py-2.5',
              gradientClass,
            )}
          >
            <div
              className="pointer-events-none absolute inset-0 text-slate-500 opacity-[0.11] dark:text-slate-400 dark:opacity-[0.14]"
              aria-hidden
            >
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
                  backgroundSize: compact ? '18px 18px' : '20px 20px',
                }}
              />
            </div>

            <div className={cn('relative flex gap-2', compact ? 'items-start' : 'items-center gap-2.5')}>
              <div className={cn('shrink-0 transition-colors', iconBox, iconBgClass)}>
                <AggregationSymbolIcon symbol={aggType?.symbol} className={iconGlyph} />
              </div>
              <div className="min-w-0 flex-1">
                {aggregationInTitle ? (
                  <div
                    className={cn(
                      'truncate leading-snug',
                      compact ? 'text-[9px]' : 'text-[10px]',
                    )}
                    title={`${title} | ${aggShort}${unit ? ` — ${unit}` : ''}`}
                    dir="auto"
                  >
                    <span className={cn('font-semibold tracking-tight', labelColor)}>{title}</span>
                    <span className="mx-0.5 shrink-0 text-muted-foreground font-normal">|</span>
                    <span className={cn('font-semibold normal-case tracking-tight', valueColor)}>{aggShort}</span>
                  </div>
                ) : (
                  <>
                    <div
                      className={cn(
                        'truncate font-semibold uppercase tracking-wide',
                        compact ? 'text-[9px] leading-snug' : 'text-[10px] leading-snug',
                        labelColor,
                      )}
                      title={title}
                      dir="auto"
                    >
                      {title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-1">
                      <span
                        className={cn(
                          'font-bold tracking-tight',
                          typeof s.value === 'string' ? 'whitespace-pre-wrap break-words text-start font-semibold' : 'tabular-nums',
                          compact ? 'text-sm' : 'text-base',
                          valueColor,
                        )}
                        dir={typeof s.value === 'string' ? 'auto' : 'ltr'}
                      >
                        {num}
                      </span>
                      {unit ? <span className={cn('text-[10px] font-medium', unitColor)}>{unit}</span> : null}
                    </div>
                    <div
                      className={cn(
                        'mt-0.5 font-semibold uppercase tracking-wider',
                        compact ? 'text-[8px]' : 'text-[9px]',
                        unitColor,
                      )}
                    >
                      {aggShort}
                    </div>
                  </>
                )}
                {aggregationInTitle ? (
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-1">
                    {unit ? (
                      <span className={cn('text-xs font-semibold tabular-nums', unitColor)} dir="ltr">
                        {unit}{' '}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        'font-bold tracking-tight',
                        typeof s.value === 'string' ? 'whitespace-pre-wrap break-words text-start font-semibold' : 'tabular-nums',
                        compact ? 'text-sm' : 'text-base',
                        valueColor,
                      )}
                      dir={typeof s.value === 'string' ? 'auto' : 'ltr'}
                    >
                      {num}
                    </span>
                  </div>
                ) : null}
                {showRelatedCount &&
                s.relatedCount != null &&
                s.relatedCount > 0 &&
                !(s.relationTargetSingularLabel != null && s.relationTargetPluralLabel != null) ? (
                  <span className="mt-0.5 block text-[9px] text-muted-foreground tabular-nums">
                    {s.relatedCount}{' '}
                    {s.relatedCount === 1
                      ? getT(TRANSLATION_KEYS.LABEL_ITEM, language, defaultLang)
                      : getT(TRANSLATION_KEYS.LABEL_ITEMS, language, defaultLang)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export type RelationCalculationsSummaryProps = Omit<RelationCalculationsSummaryBodyProps, 'aggregationTypes'> & {
  /** When omitted, loads from `useAggregationTypes` (cards, hierarchy). */
  aggregationTypes?: AggregationType[];
};

export function RelationCalculationsSummary({
  aggregationTypes: aggregationTypesProp,
  ...rest
}: RelationCalculationsSummaryProps) {
  const { aggregationTypes: fromHook } = useAggregationTypes();
  const aggregationTypes =
    aggregationTypesProp && aggregationTypesProp.length > 0 ? aggregationTypesProp : fromHook;
  return <RelationCalculationsSummaryBody {...rest} aggregationTypes={aggregationTypes} />;
}
