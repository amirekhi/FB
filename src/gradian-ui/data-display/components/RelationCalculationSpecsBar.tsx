'use client';

import React, { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import type { FormSchema, FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { isRelationRowCountAggregation } from '@/gradian-ui/shared/utils/relation-calculation-merge.util';
import { resolveSchemaFieldLabel, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useAggregationTypes, type AggregationType } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import {
  getSchemaTranslatedPluralName,
  getSchemaTranslatedSingularName,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { cn } from '@/gradian-ui/shared/utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  METRIC_CARD_GRADIENT_CLASSES,
  normalizeMetricCardColor,
} from '@/gradian-ui/shared/utils/metric-card-style-maps';
import { AggregationSymbolIcon } from '@/gradian-ui/data-display/utils/aggregation-symbol-icon';

function findFieldOnSchema(schema: FormSchema | null | undefined, fieldKey: string): FormField | undefined {
  if (!schema?.fields?.length) return undefined;
  return schema.fields.find((f) => f.name === fieldKey || f.id === fieldKey);
}

export interface RelationCalculationSpecsBarProps {
  specs: RelationCalculationSpec[];
  language: string;
  defaultLang: string;
  targetSchemasById?: Record<string, FormSchema | undefined>;
  className?: string;
}

/**
 * Table-only strip: lists active relation-calculation specs as chips (field · aggregation · target type),
 * MetricCard-inspired shell with per-chip aggregation icon + palette.
 */
export function RelationCalculationSpecsBar({
  specs,
  language,
  defaultLang,
  targetSchemasById = {},
  className,
}: RelationCalculationSpecsBarProps) {
  const { aggregationTypes } = useAggregationTypes();

  const aggByNameLower = useMemo(() => {
    const m = new Map<string, AggregationType>();
    for (const t of aggregationTypes) {
      if (t?.name) m.set(String(t.name).toLowerCase(), t);
    }
    return m;
  }, [aggregationTypes]);

  if (!specs?.length) return null;

  const sectionTitle = getT(TRANSLATION_KEYS.LABEL_LIST_RELATION_CALCULATIONS, language, defaultLang);
  const shellGradient = METRIC_CARD_GRADIENT_CLASSES.violet;

  return (
    <div
      className={cn(
        'relative mb-3 flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border bg-linear-to-br px-3 py-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3',
        shellGradient,
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.05] dark:opacity-[0.08]" aria-hidden>
        <div
          className="absolute inset-0 text-violet-900 dark:text-violet-200"
          style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
        />
      </div>

      <span className="relative shrink-0 text-[10px] font-semibold uppercase tracking-wide text-violet-900/85 dark:text-violet-100/90">
        {sectionTitle}
      </span>
      <div className="relative flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {specs.map((spec, idx) => {
          const target = targetSchemasById[spec.otherSchemaId];
          const field = findFieldOnSchema(target, spec.fieldName);
          const rowCountNoField =
            (!spec.fieldName || String(spec.fieldName).trim() === '') &&
            isRelationRowCountAggregation(spec.aggregationType);
          const fieldTitle = rowCountNoField && target
            ? getSchemaTranslatedPluralName(
                target,
                language,
                target.title || target.name || spec.otherSchemaId,
              )
            : field
              ? resolveSchemaFieldLabel(field, language, defaultLang).trim() || spec.fieldName
              : spec.fieldName;
          const aggType = aggByNameLower.get(String(spec.aggregationType || '').toLowerCase());
          const agg = aggType?.title || aggType?.name || spec.aggregationType;
          const targetTitle = target
            ? getSchemaTranslatedSingularName(target, language, target.title || target.name || spec.otherSchemaId)
            : spec.otherSchemaId;
          const colorKey = normalizeMetricCardColor(aggType?.color);

          return (
            <Badge
              key={`${spec.otherSchemaId}-${spec.relationTypeId}-${spec.fieldName}-${spec.aggregationType}-${idx}`}
              variant="secondary"
              className={cn(
                'group max-w-full border bg-white/90 py-0.5 pl-1 pr-1.5 text-[11px] font-normal shadow-none dark:bg-slate-900/70',
                colorKey === 'violet' && 'border-violet-200/90 dark:border-violet-800/60',
                colorKey === 'blue' && 'border-blue-200/90 dark:border-blue-800/60',
                colorKey === 'orange' && 'border-orange-200/90 dark:border-orange-800/60',
                colorKey === 'green' && 'border-green-200/90 dark:border-green-800/60',
                colorKey === 'teal' && 'border-teal-200/90 dark:border-teal-800/60',
                colorKey === 'stone' && 'border-stone-200/90 dark:border-stone-700/60',
                !['violet', 'blue', 'orange', 'green', 'teal', 'stone'].includes(colorKey) &&
                  'border-slate-200/80 dark:border-slate-700/60',
              )}
            >
              <span className="inline-flex max-w-full items-center gap-1">
                <span
                  className={cn(
                    'inline-flex shrink-0 rounded p-0.5',
                    // compact icon well (no hover dependency)
                    colorKey === 'slate' && 'bg-slate-100 text-slate-600 dark:bg-slate-900/50 dark:text-slate-400',
                    colorKey === 'gray' && 'bg-slate-100 text-slate-600 dark:bg-slate-900/50 dark:text-slate-400',
                    colorKey === 'zinc' && 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900/50 dark:text-zinc-400',
                    colorKey === 'neutral' && 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900/50 dark:text-neutral-400',
                    colorKey === 'stone' && 'bg-stone-100 text-stone-600 dark:bg-stone-900/50 dark:text-stone-400',
                    colorKey === 'red' && 'bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400',
                    colorKey === 'rose' && 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-400',
                    colorKey === 'orange' && 'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-400',
                    colorKey === 'amber' && 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400',
                    colorKey === 'yellow' && 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/50 dark:text-yellow-400',
                    colorKey === 'lime' && 'bg-lime-100 text-lime-600 dark:bg-lime-900/50 dark:text-lime-400',
                    colorKey === 'green' && 'bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-400',
                    colorKey === 'emerald' && 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400',
                    colorKey === 'teal' && 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400',
                    colorKey === 'cyan' && 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/50 dark:text-cyan-400',
                    colorKey === 'sky' && 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-400',
                    colorKey === 'blue' && 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400',
                    colorKey === 'indigo' && 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400',
                    colorKey === 'violet' && 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-400',
                    colorKey === 'purple' && 'bg-purple-100 text-purple-600 dark:bg-purple-900/50 dark:text-purple-400',
                    colorKey === 'fuchsia' && 'bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-900/50 dark:text-fuchsia-400',
                    colorKey === 'pink' && 'bg-pink-100 text-pink-600 dark:bg-pink-900/50 dark:text-pink-400',
                  )}
                >
                  <AggregationSymbolIcon symbol={aggType?.symbol} className="h-3 w-3" />
                </span>
                <span className="min-w-0 truncate font-medium text-foreground" title={fieldTitle}>
                  {fieldTitle}
                </span>
              </span>
              <span className="mx-0.5 shrink-0 text-muted-foreground">·</span>
              <span className="shrink-0 text-muted-foreground">{agg}</span>
              <span className="mx-0.5 shrink-0 text-muted-foreground">→</span>
              <span className="truncate text-muted-foreground" title={targetTitle}>
                {targetTitle}
              </span>
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
