'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CircleDashed, PanelRightOpen, SquarePen, Workflow } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/gradian-ui/shared/utils';
import { mergeInitialValuesWithDefaults, SchemaFormWrapper } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { FormData, FormSchema, SchemaContentType, ContentTypeRuleType } from '@/gradian-ui/schema-manager/types/form-schema';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { evaluateRule, evaluateRuleWithTrace } from '@/domains/business-rule-engine/utils/rule-evaluator';
import { buildBusinessRuleGraph } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import type { BusinessRuleGraphData } from '@/domains/business-rule-engine/utils/business-rule-graph-utils';
import { BusinessRuleValidationGraphDialog } from '@/domains/business-rule-engine/components/BusinessRuleValidationGraphDialog';
import { BusinessRuleModal } from '@/domains/business-rule-engine/components/BusinessRuleModal';
import { RulesInsightDialog } from './RulesInsightDialog';
import { buildContentTypeRulesInsightRows } from './build-content-type-rules-insight-rows';
import { buildMergedBusinessRuleContentTypePreview } from '@/gradian-ui/form-builder/utils/content-type-business-rule-merge-preview';
import { ContentTypePreviewApplyBar } from './ContentTypePreviewApplyBar';
import { getDefaultLanguage, getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { RelatedBusinessRulesBadgeRow } from './related-business-rules-badge-row';

const SIMULATE_LIST_SKELETON_ROWS = 5;

/** Slightly bolder strokes so small action icons read clearly on tinted chips. */
const SIM_ICON_STROKE = 2.35;

/** Single dashed ring + icon (no second filled “layer”). */
function simulateRuleStatusRing(ok: boolean, title?: string) {
  return (
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed',
        ok
          ? 'border-emerald-500/75 text-emerald-600 dark:border-emerald-400/65 dark:text-emerald-400'
          : 'border-slate-400/65 text-slate-400 dark:border-slate-500 dark:text-slate-500',
      )}
      title={title}
    >
      {ok ? (
        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.75} aria-hidden />
      ) : (
        <CircleDashed className="h-3.5 w-3.5 shrink-0 opacity-85" strokeWidth={2.35} aria-hidden />
      )}
    </span>
  );
}

function SimulateSidebarRowSkeleton({ index }: { index: number }) {
  const labelWidths = ['w-[88%]', 'w-[72%]', 'w-[94%]', 'w-[65%]', 'w-[80%]'];
  const w = labelWidths[index % labelWidths.length];
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-lg border px-2 py-1.5',
        'border-slate-200/70 bg-white/70 dark:border-slate-700/50 dark:bg-slate-900/50',
      )}
    >
      <Skeleton className="h-8 w-8 shrink-0 rounded-md" />
      <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
      <Skeleton className={cn('h-3.5 min-w-0 flex-1 rounded', w)} />
    </div>
  );
}

function SimulateSidebarListSkeleton() {
  return (
    <ul
      className="mt-3 max-h-[min(42vh,360px)] space-y-1.5 overflow-y-auto overscroll-contain pr-0.5"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: SIMULATE_LIST_SKELETON_ROWS }).map((_, i) => (
        <li key={i}>
          <SimulateSidebarRowSkeleton index={i} />
        </li>
      ))}
    </ul>
  );
}

type BusinessRuleContentTypeSimulatorProps = {
  schema: FormSchema;
  formSnapshot: FormData;
  rulesById: Map<string, BusinessRule>;
  rulesListIds: string[];
  ruleLabels: Record<string, string>;
  rulesLoadState: 'idle' | 'loading' | 'ready';
  /** Profiles merged into the main form preview (all linked rules satisfied + baseline). */
  mergedActiveContentTypeIds?: string[];
  /**
   * Hides rule editing, Apply in the content-type preview, and uses a read-only nested form preview.
   * Used from the runtime entity form ⋯ menu.
   */
  readonly?: boolean;
};

export function BusinessRuleContentTypeSimulator({
  schema,
  formSnapshot,
  rulesById,
  rulesListIds,
  ruleLabels,
  rulesLoadState,
  mergedActiveContentTypeIds,
  readonly = false,
}: BusinessRuleContentTypeSimulatorProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const rulesHeading = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATION_RULES, language, defaultLang);
  const ctHeading = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATION_CONTENT_TYPES, language, defaultLang);
  const graphBtn = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_GRAPH, language, defaultLang);
  const previewFormLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_FORM, language, defaultLang);
  const businessRulesBadgeHeading = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_BUSINESS_RULES, language, defaultLang);
  const applyLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_APPLY, language, defaultLang);
  const activeLabel = getT(TRANSLATION_KEYS.LABEL_ACTIVE, language, defaultLang);
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);
  const ruleTypeLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_TYPE, language, defaultLang);
  const requiredLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED, language, defaultLang);
  const requiredInheritLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_INHERIT, language, defaultLang);
  const requiredYesLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_YES, language, defaultLang);
  const requiredNoLabel = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_NO, language, defaultLang);
  const requiredSendOnlyLabel = getT(
    TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_SEND_ONLY,
    language,
    defaultLang,
  );

  const humanRuleTypeById: Record<ContentTypeRuleType, string> = {
    editable: 'Editable',
    'read-only': 'Read-only',
    hidden: 'Hidden',
  };

  const contentTypes = Array.isArray(schema.contentTypes) ? schema.contentTypes : [];
  const resolvedActiveContentTypeId = useMemo(() => {
    const preview = buildMergedBusinessRuleContentTypePreview(
      schema,
      formSnapshot as Record<string, unknown>,
      rulesById,
    );
    return preview.activeContentTypeIds[0] ?? null;
  }, [schema, formSnapshot, rulesById]);
  /** Rule passes against current form values (do not gate on “any input”; empty values still evaluate correctly). */
  const ruleMeta = useMemo(() => {
    return rulesListIds.map((id) => {
      const rule = rulesById.get(id);
      const ok = Boolean(rule && evaluateRule(rule, formSnapshot as Record<string, any>));
      return { id, label: ruleLabels[id] || id, ok };
    });
  }, [rulesListIds, rulesById, formSnapshot, ruleLabels]);

  /** User-selected row in the simulator; rules list filters to this CT's linked business rules. */
  const [selectedSimulatorCtId, setSelectedSimulatorCtId] = useState<string | null>(null);

  useEffect(() => {
    if (contentTypes.length === 0) {
      setSelectedSimulatorCtId(null);
      return;
    }
    setSelectedSimulatorCtId((prev) => {
      if (prev && contentTypes.some((c) => c.id === prev)) return prev;
      return (
        resolvedActiveContentTypeId ??
        contentTypes.find((c) => c.isDefault)?.id ??
        contentTypes[0]?.id ??
        null
      );
    });
  }, [contentTypes, resolvedActiveContentTypeId]);

  const selectedSimulatorContentType = useMemo(
    () => contentTypes.find((c) => c.id === selectedSimulatorCtId) ?? null,
    [contentTypes, selectedSimulatorCtId],
  );

  const linkedRuleIdsForSimulatorSelection = useMemo(() => {
    const ids = selectedSimulatorContentType?.businessRuleIds?.filter(Boolean).map((id) => String(id).trim()) ?? [];
    return new Set(ids);
  }, [selectedSimulatorContentType]);

  const filteredRuleMeta = useMemo(() => {
    if (linkedRuleIdsForSimulatorSelection.size === 0) return [];
    return ruleMeta.filter((r) => linkedRuleIdsForSimulatorSelection.has(r.id));
  }, [ruleMeta, linkedRuleIdsForSimulatorSelection]);

  const mergedActiveSet = useMemo(() => {
    return new Set((mergedActiveContentTypeIds ?? []).map((id) => String(id || '').trim()).filter(Boolean));
  }, [mergedActiveContentTypeIds]);

  const [graphOpen, setGraphOpen] = useState(false);
  const [graphData, setGraphData] = useState<BusinessRuleGraphData | null>(null);
  const [graphValid, setGraphValid] = useState<boolean | null>(null);
  const [graphRuleId, setGraphRuleId] = useState('');
  const [insightModalCt, setInsightModalCt] = useState<SchemaContentType | null>(null);
  const [previewModalCtId, setPreviewModalCtId] = useState<string | null>(null);
  const [ruleEditorRuleId, setRuleEditorRuleId] = useState<string | null>(null);

  const previewModalContentType = useMemo(
    () => contentTypes.find((c) => c.id === previewModalCtId) ?? null,
    [contentTypes, previewModalCtId],
  );

  const previewModalDescription = useMemo(() => {
    if (!previewModalContentType) return '';
    return resolveFromTranslationsArray(previewModalContentType.label, language, defaultLang) || previewModalContentType.id;
  }, [previewModalContentType, language, defaultLang]);

  /** Same merge as the parent simulate form: all business-rule–satisfied profiles combined (final visibility). */
  const mergedBusinessRulePreview = useMemo(
    () => buildMergedBusinessRuleContentTypePreview(schema, formSnapshot as Record<string, unknown>, rulesById),
    [schema, formSnapshot, rulesById],
  );

  const previewModalMergedMaps = useMemo(() => {
    return {
      fieldUi: mergedBusinessRulePreview.fieldUi,
      sectionHidden: mergedBusinessRulePreview.sectionHidden,
      wizardHints: mergedBusinessRulePreview.wizardHints,
    };
  }, [mergedBusinessRulePreview.fieldUi, mergedBusinessRulePreview.sectionHidden, mergedBusinessRulePreview.wizardHints]);

  const previewModalInitialValues = useMemo(() => {
    const snap = (formSnapshot && typeof formSnapshot === 'object' ? formSnapshot : {}) as FormData;
    return mergeInitialValuesWithDefaults(snap, schema, undefined, []);
  }, [schema, formSnapshot]);

  const previewModalAccessibilityDescription = useMemo(() => {
    const base = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_PREVIEW_MODAL_ARIA_DESC, language, defaultLang);
    const name = previewModalDescription.trim();
    return name ? `${base} — ${name}` : base;
  }, [previewModalDescription, language, defaultLang]);

  const previewModalTitle = useMemo(() => {
    return previewModalDescription.trim()
      ? `Content Type: ${previewModalDescription}`
      : 'Content Type';
  }, [previewModalDescription]);

  const previewContentTypeEditorChrome = useMemo(() => {
    if (readonly) return undefined;
    return {
      onOpenRuleEditor: () => {
        const ct = previewModalContentType;
        if (ct) setInsightModalCt(ct);
      },
    };
  }, [readonly, previewModalContentType]);

  const insightRows = useMemo(() => {
    if (!insightModalCt) return [];
    return buildContentTypeRulesInsightRows({
      schema,
      contentType: insightModalCt,
      language,
      defaultLang,
      requiredInheritLabel,
      requiredYesLabel,
      requiredNoLabel,
      requiredSendOnlyLabel,
    });
  }, [
    insightModalCt,
    schema,
    language,
    defaultLang,
    requiredInheritLabel,
    requiredYesLabel,
    requiredNoLabel,
    requiredSendOnlyLabel,
  ]);

  const insightTitle = useMemo(() => {
    if (!insightModalCt) return '';
    return resolveFromTranslationsArray(insightModalCt.label, language, defaultLang) || insightModalCt.id;
  }, [insightModalCt, language, defaultLang]);

  const handleOpenGraphForRule = useCallback(
    (ruleId: string) => {
      const id = ruleId.trim();
      if (!id) return;
      const rule = rulesById.get(id);
      if (!rule) return;
      setGraphRuleId(id);
      try {
        const trace = evaluateRuleWithTrace(rule, formSnapshot as Record<string, any>);
        setGraphData(
          buildBusinessRuleGraph(rule, {
            groups: trace.groups,
            conditions: trace.conditions,
          }),
        );
        setGraphValid(trace.isValid);
      } catch {
        setGraphData(buildBusinessRuleGraph(rule));
        setGraphValid(null);
      }
      setGraphOpen(true);
    },
    [formSnapshot, rulesById],
  );

  useEffect(() => {
    if (!graphOpen || !graphRuleId.trim()) return;
    const rule = rulesById.get(graphRuleId.trim());
    if (!rule) return;
    try {
      const trace = evaluateRuleWithTrace(rule, formSnapshot as Record<string, any>);
      setGraphData(
        buildBusinessRuleGraph(rule, {
          groups: trace.groups,
          conditions: trace.conditions,
        }),
      );
      setGraphValid(trace.isValid);
    } catch {
      setGraphData(buildBusinessRuleGraph(rule));
      setGraphValid(null);
    }
  }, [graphOpen, graphRuleId, formSnapshot, rulesById]);

  const shellClass =
    'relative overflow-hidden rounded-xl border border-slate-200/70 bg-linear-to-br from-slate-50 via-white to-emerald-50/40 shadow-sm dark:border-slate-700/60 dark:from-slate-950/50 dark:via-slate-900/40 dark:to-emerald-950/25';

  return (
    <>
      <div className={cn('w-full', shellClass)}>
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.12]">
          <div
            className="absolute inset-0 text-slate-900 dark:text-slate-100"
            style={{
              backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        <div className="relative p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-0 md:divide-x md:divide-slate-200/80 dark:md:divide-slate-700/80">
            <div className="min-w-0 md:pr-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{ctHeading}</p>
              {rulesLoadState === 'loading' ? (
                <SimulateSidebarListSkeleton />
              ) : (
                <ul className="mt-3 max-h-[min(42vh,360px)] space-y-1.5 overflow-y-auto overscroll-contain pr-0.5">
                  {contentTypes.length === 0 ? (
                    <li className="rounded-lg border border-dashed border-slate-200/90 bg-white/40 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                      —
                    </li>
                  ) : (
                    contentTypes.map((ct) => {
                      const isSelected = ct.id === selectedSimulatorCtId;
                      const ctLabel = resolveFromTranslationsArray(ct.label, language, defaultLang) || ct.id;
                      const linkedBrCount = (ct.businessRuleIds ?? []).filter(Boolean).length;
                      const ctIncludedInMerge = mergedActiveSet.has(ct.id);
                      return (
                        <li key={ct.id}>
                          <div
                            className={cn(
                              'flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors duration-150',
                              'border-slate-200/80 bg-white/70 dark:border-slate-700/50 dark:bg-slate-900/50',
                              isSelected &&
                                'border-s-2 border-s-violet-500/90 border-slate-200/80 bg-linear-to-r from-violet-50/95 to-white/90 ps-1.5 dark:border-s-violet-400/85 dark:border-slate-700/50 dark:from-violet-950/55 dark:to-slate-900/55',
                            )}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className={cn(
                                'h-8 w-8 shrink-0 rounded-lg p-0 shadow-sm ring-1 transition-[color,background-color,box-shadow,transform] duration-150',
                                'bg-emerald-500/9 text-emerald-700 ring-emerald-500/18',
                                'hover:bg-emerald-500/16 hover:text-emerald-900 hover:ring-emerald-500/28 hover:shadow',
                                'active:scale-[0.97] active:bg-emerald-500/22',
                                'focus-visible:ring-2 focus-visible:ring-emerald-400/85 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900',
                                'dark:bg-emerald-400/12 dark:text-emerald-200 dark:ring-emerald-400/25',
                                'dark:hover:bg-emerald-400/18 dark:hover:text-emerald-50 dark:hover:ring-emerald-300/35',
                                'dark:active:bg-emerald-400/22',
                              )}
                              aria-label={`${previewFormLabel}: ${ctLabel}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewModalCtId(ct.id);
                              }}
                            >
                              <PanelRightOpen
                                className="h-4 w-4 shrink-0"
                                strokeWidth={SIM_ICON_STROKE}
                                aria-hidden
                              />
                            </Button>
                            <button
                              type="button"
                              className="min-w-0 flex-1 rounded-md px-1 py-0.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900"
                              onClick={() => setSelectedSimulatorCtId(ct.id)}
                              aria-pressed={isSelected}
                              aria-label={`Select content type: ${ctLabel}`}
                            >
                              <span
                                className={cn(
                                  'block min-w-0 truncate text-xs font-medium text-slate-800 dark:text-slate-100',
                                  isSelected && 'font-semibold text-violet-900 dark:text-violet-50',
                                )}
                                title={ct.id}
                              >
                                {ctLabel}
                              </span>
                            </button>
                            <span
                              className={cn(
                                'inline-flex shrink-0 select-none items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] tabular-nums',
                                'border-slate-300/80 bg-white/80 text-slate-600 dark:border-slate-600/80 dark:bg-slate-900/40 dark:text-slate-300',
                                isSelected &&
                                  'border-violet-400/75 bg-violet-50/95 text-violet-900 shadow-sm dark:border-violet-500/55 dark:bg-violet-950/55 dark:text-violet-100',
                              )}
                              title={
                                isSelected
                                  ? `${activeLabel} · ${linkedBrCount} linked business rule${linkedBrCount !== 1 ? 's' : ''}`
                                  : `Linked business rules: ${linkedBrCount}`
                              }
                            >
                              <span>
                                Rules: {linkedBrCount}
                              </span>
                              {isSelected ? (
                                <>
                                  <span className="text-slate-400 dark:text-violet-300/70" aria-hidden>
                                    ·
                                  </span>
                                  <span className="text-[9px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-200">
                                    {activeLabel}
                                  </span>
                                </>
                              ) : null}
                            </span>
                            {simulateRuleStatusRing(
                              ctIncludedInMerge,
                              ctIncludedInMerge
                                ? 'All linked rules pass — included in merged form preview'
                                : 'Not all linked rules pass — excluded from merged preview',
                            )}
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              )}
            </div>

            <div className="min-w-0 md:pl-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{rulesHeading}</p>
              {rulesLoadState === 'loading' ? (
                <SimulateSidebarListSkeleton />
              ) : (
                <ul className="mt-3 max-h-[min(42vh,360px)] space-y-1.5 overflow-y-auto overscroll-contain pr-0.5">
                  {linkedRuleIdsForSimulatorSelection.size === 0 ? (
                    <li className="rounded-lg border border-dashed border-slate-200/90 bg-white/40 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                      No linked business rules for this content type.
                    </li>
                  ) : filteredRuleMeta.length === 0 ? (
                    <li className="rounded-lg border border-dashed border-slate-200/90 bg-white/40 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                      Linked rules are not available in the loaded rule set yet.
                    </li>
                  ) : (
                    filteredRuleMeta.map((r) => (
                      <li key={r.id}>
                        <div
                          className={cn(
                            'flex items-center gap-2 rounded-lg border px-2 py-1.5',
                            'border-slate-200/80 bg-white/70 dark:border-slate-700/50 dark:bg-slate-900/50',
                          )}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className={cn(
                              'h-8 w-8 shrink-0 rounded-lg p-0 shadow-sm ring-1 transition-[color,background-color,box-shadow,transform] duration-150',
                              'bg-violet-500/9 text-violet-700 ring-violet-500/18',
                              'hover:bg-violet-500/16 hover:text-violet-900 hover:ring-violet-500/28 hover:shadow',
                              'active:scale-[0.97] active:bg-violet-500/22',
                              'focus-visible:ring-2 focus-visible:ring-violet-400/85 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900',
                              'dark:bg-violet-400/12 dark:text-violet-200 dark:ring-violet-400/25',
                              'dark:hover:bg-violet-400/18 dark:hover:text-violet-50 dark:hover:ring-violet-300/35',
                              'dark:active:bg-violet-400/22',
                            )}
                            aria-label={`${graphBtn}: ${r.label}`}
                            disabled={rulesLoadState !== 'ready'}
                            onClick={() => handleOpenGraphForRule(r.id)}
                          >
                            <Workflow
                              className="h-4 w-4 shrink-0"
                              strokeWidth={SIM_ICON_STROKE}
                              aria-hidden
                            />
                          </Button>
                          {!readonly ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className={cn(
                                'h-8 w-8 shrink-0 rounded-lg p-0 shadow-sm ring-1 transition-[color,background-color,box-shadow,transform] duration-150',
                                'bg-indigo-500/9 text-indigo-700 ring-indigo-500/18',
                                'hover:bg-indigo-500/16 hover:text-indigo-900 hover:ring-indigo-500/28 hover:shadow',
                                'active:scale-[0.97] active:bg-indigo-500/22',
                                'focus-visible:ring-2 focus-visible:ring-indigo-400/85 focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900',
                                'dark:bg-indigo-400/12 dark:text-indigo-200 dark:ring-indigo-400/25',
                                'dark:hover:bg-indigo-400/18 dark:hover:text-indigo-50 dark:hover:ring-indigo-300/35',
                                'dark:active:bg-indigo-400/22',
                              )}
                              aria-label={`Edit rule: ${r.label}`}
                              disabled={rulesLoadState !== 'ready'}
                              onClick={() => setRuleEditorRuleId(r.id)}
                            >
                              <SquarePen
                                className="h-4 w-4 shrink-0"
                                strokeWidth={SIM_ICON_STROKE}
                                aria-hidden
                              />
                            </Button>
                          ) : null}
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800 dark:text-slate-100" title={r.id}>
                            {r.label}
                          </span>
                          {simulateRuleStatusRing(r.ok)}
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          </div>

        </div>
      </div>

      <BusinessRuleValidationGraphDialog
        open={graphOpen}
        onOpenChange={setGraphOpen}
        graphData={graphData}
        isValid={graphValid}
      />

      <RulesInsightDialog
        contentType={insightModalCt}
        title={insightTitle}
        rows={insightRows}
        closeLabel={closeLabel}
        ruleTypeLabel={ruleTypeLabel}
        requiredLabel={requiredLabel}
        humanRuleTypeById={humanRuleTypeById}
        onClose={() => setInsightModalCt(null)}
      />

      <Modal
        isOpen={Boolean(previewModalCtId)}
        onClose={() => setPreviewModalCtId(null)}
        title={previewModalTitle}
        description={previewModalAccessibilityDescription}
        size="xl"
        showCloseButton={false}
        enableMaximize
      >
        {previewModalCtId ? (
          <SchemaFormWrapper
            key={`sim-merged-ct-preview-${previewModalCtId}-${mergedBusinessRulePreview.activeContentTypeIds.join(',')}`}
            schema={schema}
            onSubmit={async () => {}}
            onReset={() => {}}
            initialValues={previewModalInitialValues}
            hideActions
            hideCollapseExpandButtons
            forceExpandedSections
            hideGoToTopButton
            activeContentTypeId={null}
            autoSwitchContentTypeByBusinessRules={false}
            contentTypeMergedPreviewMaps={previewModalMergedMaps}
            contentTypeMergedPreviewRulesForChrome={mergedBusinessRulePreview.mergedRules}
            contentTypeDefaultProfileIdsOverride={
              rulesLoadState === 'ready' ? mergedBusinessRulePreview.activeContentTypeIds : undefined
            }
            suppressContentTypeExplicitRuleChrome={false}
            contentTypeEditorChrome={previewContentTypeEditorChrome}
            disabled={readonly}
            skipWizardStepValidation
            formLeadingToolbar={
              <>
                <ContentTypePreviewApplyBar
                  applyDisabled
                  hideApplyButton={readonly}
                  rulesInsightDisabled={false}
                  applyLabel={applyLabel}
                  rulesInsightLabel="Rules insight"
                  onApply={() => {}}
                  onOpenRulesInsight={() => {
                    if (!previewModalCtId) return;
                    const ct = contentTypes.find((item) => item.id === previewModalCtId);
                    if (ct) setInsightModalCt(ct);
                  }}
                />
                <RelatedBusinessRulesBadgeRow
                  heading={businessRulesBadgeHeading}
                  ruleIds={previewModalContentType?.businessRuleIds}
                  ruleLabels={ruleLabels}
                  graphOpenLabel={graphBtn}
                  onOpenGraph={handleOpenGraphForRule}
                  disabled={rulesLoadState !== 'ready'}
                  containerClassName="mt-2 border-t border-slate-200 pt-3 dark:border-slate-700"
                />
              </>
            }
          />
        ) : null}
      </Modal>

      {!readonly ? (
        <BusinessRuleModal
          isOpen={Boolean(ruleEditorRuleId)}
          onClose={() => setRuleEditorRuleId(null)}
          businessRuleId={ruleEditorRuleId}
          processSchemaId={String(schema.id || '') || null}
          readOnly={false}
        />
      ) : null}
    </>
  );
}

