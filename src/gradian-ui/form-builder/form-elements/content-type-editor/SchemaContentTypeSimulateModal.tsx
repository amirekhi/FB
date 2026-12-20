'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Loader2 } from 'lucide-react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import { SchemaFormWrapper, useFormContext } from '@/gradian-ui/form-builder/components/FormLifecycleManager';
import type { FormData, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { loadBusinessRulesMapForSchema } from '@/gradian-ui/form-builder/utils/content-type-business-rules-api';
import type { BusinessRule } from '@/domains/business-rule-engine/types';
import { getDefaultLanguage, getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { BusinessRuleContentTypeSimulator } from './BusinessRuleContentTypeSimulator';
import { TextInput } from '@/gradian-ui/form-builder/form-elements/components/TextInput';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { buildMergedBusinessRuleContentTypePreview } from '@/gradian-ui/form-builder/utils/content-type-business-rule-merge-preview';

type Props = {
  open: boolean;
  onClose: () => void;
  schema: FormSchema;
};

function LiveFormValuesBridge({ onValues }: { onValues: (v: FormData) => void }) {
  const { actions, state } = useFormContext();
  const actionsRef = useRef(actions);
  const onValuesRef = useRef(onValues);
  const lastJson = useRef<string>('');

  useLayoutEffect(() => {
    actionsRef.current = actions;
    onValuesRef.current = onValues;
  });

  useEffect(() => {
    const v = (actionsRef.current.getValues?.() ?? state.values ?? {}) as FormData;
    const j = JSON.stringify(v);
    if (j === lastJson.current) return;
    lastJson.current = j;
    onValuesRef.current(v);
  }, [state.values]);

  return null;
}

function isValidUlid(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value.trim());
}

function SimulateContentTypesFetchToolbar({
  schemaId,
  instanceId,
  onInstanceIdChange,
  onFetchInstance,
  onOpenForm,
  isFetching,
  fetchError,
}: {
  schemaId?: string | null;
  instanceId: string;
  onInstanceIdChange: (value: string) => void;
  onFetchInstance: () => void;
  onOpenForm: () => void;
  isFetching: boolean;
  fetchError: string | null;
}) {
  const canFetch = Boolean(schemaId && instanceId.trim());
  const canOpenForm = Boolean(schemaId && isValidUlid(instanceId));

  return (
    <div className="sticky top-0 z-20 my-1 mb-4 border-b border-slate-200 bg-white/95 pb-3 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex items-start gap-2">
        <div className="w-full max-w-[420px]">
          <TextInput
            config={{ name: 'simulate-content-types-instance-id', label: '' }}
            value={instanceId}
            onChange={(next) => onInstanceIdChange(String(next || ''))}
            placeholder="Paste Instance ID (e.g. 01KBSW35VJHAB75VRTGXMRHK7Y)"
            disabled={isFetching}
          />
        </div>
        <Button
          type="button"
          variant="square"
          size="icon"
          disabled={isFetching || !canFetch}
          onClick={onFetchInstance}
          aria-label="Fetch instance by ULID"
          title="Fetch instance"
        >
          {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        </Button>
        <Button
          type="button"
          variant="square"
          size="icon"
          disabled={!canOpenForm}
          onClick={onOpenForm}
          aria-label="Open form page in new tab"
          title="Open form"
        >
          <ExternalLink className="h-4 w-4" />
        </Button>
      </div>
      {fetchError ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{fetchError}</p>
      ) : null}
    </div>
  );
}

export function SchemaContentTypeSimulateModal({ open, onClose, schema }: Props) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const title = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATE_TITLE, language, defaultLang);
  const desc = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_SIMULATE_DESC, language, defaultLang);
  const mergedProfilesTitle = getT(
    TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_MERGED_PREVIEW_ACTIVE_PROFILES,
    language,
    defaultLang,
  );

  const [rulesById, setRulesById] = useState<Map<string, BusinessRule>>(() => new Map());
  const [rulesListIds, setRulesListIds] = useState<string[]>([]);
  const [ruleLabels, setRuleLabels] = useState<Record<string, string>>({});
  const [rulesLoadState, setRulesLoadState] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [formSnapshot, setFormSnapshot] = useState<FormData>({});
  const [instanceId, setInstanceId] = useState('');
  const [isFetchingInstance, setIsFetchingInstance] = useState(false);
  const [fetchInstanceError, setFetchInstanceError] = useState<string | null>(null);
  const [simulationInitialValues, setSimulationInitialValues] = useState<FormData>({});
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    if (!open || !schema?.id) {
      setRulesById(new Map());
      setRulesListIds([]);
      setRuleLabels({});
      setRulesLoadState('idle');
      return;
    }
    let cancelled = false;
    setRulesLoadState('loading');
    void loadBusinessRulesMapForSchema(schema.id).then((m) => {
      if (cancelled) return;
      setRulesById(m);
      setRulesListIds([...m.keys()].sort());
      const lab: Record<string, string> = {};
      m.forEach((rule, id) => {
        lab[id] = typeof rule.name === 'string' && rule.name.trim() ? rule.name.trim() : id;
      });
      setRuleLabels(lab);
      setRulesLoadState('ready');
    });
    return () => {
      cancelled = true;
    };
  }, [open, schema?.id]);

  useEffect(() => {
    if (!open) return;
    setFormSnapshot({});
    setFetchInstanceError(null);
  }, [open]);

  const onValues = useCallback((v: FormData) => {
    setFormSnapshot({ ...v });
  }, []);

  const handleFetchInstance = useCallback(async () => {
    const schemaId = String(schema?.id || '').trim();
    const trimmedInstanceId = instanceId.trim();

    if (!schemaId || !trimmedInstanceId) {
      setFetchInstanceError('Schema and instance id are required.');
      return;
    }
    if (!isValidUlid(trimmedInstanceId)) {
      setFetchInstanceError('Instance ID must be a valid ULID (26 chars, Crockford Base32).');
      return;
    }

    setFetchInstanceError(null);
    setIsFetchingInstance(true);
    try {
      // Reset to pristine form first to clear stale list/checklist internals.
      setSimulationInitialValues({});
      setFormVersion((prev) => prev + 1);
      await new Promise((resolve) => setTimeout(resolve, 0));

      const response = await apiRequest<Record<string, any>>(
        `/api/data/${encodeURIComponent(schemaId)}/${encodeURIComponent(trimmedInstanceId)}`,
        { disableCache: true },
      );
      if (!response.success || !response.data || typeof response.data !== 'object') {
        throw new Error(response.error || 'Failed to fetch instance data');
      }

      const incoming = response.data as Record<string, any>;
      const nextValues: Record<string, any> = {};
      for (const field of schema.fields || []) {
        const component = String(field.component || '').toLowerCase();
        if (component === 'checklist' || component === 'list' || component === 'list-input') {
          nextValues[field.name] = [];
        } else {
          nextValues[field.name] = undefined;
        }
      }
      for (const [key, value] of Object.entries(incoming)) {
        if (key.startsWith('_')) continue;
        nextValues[key] = value;
      }

      setSimulationInitialValues(nextValues);
      setFormVersion((prev) => prev + 1);
      setFormSnapshot(nextValues as FormData);
    } catch (error) {
      setFetchInstanceError(error instanceof Error ? error.message : 'Failed to fetch instance data');
    } finally {
      setIsFetchingInstance(false);
    }
  }, [schema?.id, schema.fields, instanceId]);

  const handleOpenFormInNewTab = useCallback(() => {
    const schemaId = String(schema?.id || '').trim();
    const trimmedInstanceId = instanceId.trim();
    if (!schemaId || !isValidUlid(trimmedInstanceId)) return;
    const href = `/page/${encodeURIComponent(schemaId)}/${encodeURIComponent(trimmedInstanceId)}`;
    window.open(href, '_blank', 'noopener,noreferrer');
  }, [schema?.id, instanceId]);

  const previewSchema = useMemo(() => ({ ...schema, contentTypes: schema.contentTypes ?? [] }), [schema]);
  const formKey = useMemo(() => `simulate-${schema.id}-${open}-${formVersion}`, [schema.id, open, formVersion]);

  const hasProfiles = Array.isArray(schema.contentTypes) && schema.contentTypes.length > 0;

  const mergedPreview = useMemo(
    () => buildMergedBusinessRuleContentTypePreview(schema, formSnapshot as Record<string, unknown>, rulesById),
    [schema, formSnapshot, rulesById],
  );

  const effectiveSimulationInitialValues = useMemo(
    () =>
      (simulationInitialValues && typeof simulationInitialValues === 'object' ? simulationInitialValues : {}) as FormData,
    [simulationInitialValues],
  );

  const mergedPreviewMaps = useMemo(() => {
    if (!hasProfiles) return null;
    return {
      fieldUi: mergedPreview.fieldUi,
      sectionHidden: mergedPreview.sectionHidden,
      wizardHints: mergedPreview.wizardHints,
    };
  }, [hasProfiles, mergedPreview.fieldUi, mergedPreview.sectionHidden, mergedPreview.wizardHints]);

  return (
    <>
      <Modal
        isOpen={open}
        onClose={onClose}
        title={title}
        description={desc}
        size="xl"
        enableMaximize
        showCloseButton={false}
      >
        <SchemaFormWrapper
          key={formKey}
          schema={previewSchema}
          onSubmit={async () => {}}
          onReset={() => {}}
          initialValues={effectiveSimulationInitialValues}
          hideActions
          hideCollapseExpandButtons
          forceExpandedSections
          skipWizardStepValidation
          disabled={false}
          autoSwitchContentTypeByBusinessRules={false}
          contentTypeMergedPreviewMaps={mergedPreviewMaps}
          contentTypeDefaultProfileIdsOverride={
            hasProfiles && rulesLoadState === 'ready' ? mergedPreview.activeContentTypeIds : undefined
          }
          suppressContentTypeExplicitRuleChrome={hasProfiles}
          formLeadingToolbar={
            <>
              <LiveFormValuesBridge onValues={onValues} />
              <SimulateContentTypesFetchToolbar
                schemaId={String(schema?.id || '').trim() || null}
                instanceId={instanceId}
                onInstanceIdChange={setInstanceId}
                onFetchInstance={handleFetchInstance}
                onOpenForm={handleOpenFormInNewTab}
                isFetching={isFetchingInstance}
                fetchError={fetchInstanceError}
              />
              {hasProfiles && mergedPreview.activeContentTypeIds.length > 0 ? (
                <div className="mb-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/25">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-900 dark:text-emerald-100">
                    {mergedProfilesTitle}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {mergedPreview.activeContentTypeIds.map((id) => {
                      const ct = schema.contentTypes?.find((c) => c.id === id);
                      const lab =
                        (ct && resolveFromTranslationsArray(ct.label, language, defaultLang)) || id;
                      return (
                        <span
                          key={id}
                          className={cn(
                            'inline-flex max-w-[220px] items-center gap-1 rounded-full border border-emerald-300/80 bg-white/90 px-2 py-0.5 text-[11px] font-medium text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-50',
                          )}
                          title={id}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                          <span className="min-w-0 truncate">{lab}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              <BusinessRuleContentTypeSimulator
                schema={schema}
                formSnapshot={formSnapshot}
                rulesById={rulesById}
                rulesListIds={rulesListIds}
                ruleLabels={ruleLabels}
                rulesLoadState={rulesLoadState}
                mergedActiveContentTypeIds={mergedPreview.activeContentTypeIds}
              />
            </>
          }
        />
      </Modal>
    </>
  );
}
