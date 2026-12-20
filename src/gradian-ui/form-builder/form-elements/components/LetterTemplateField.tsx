'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, FilePenLine, PenLine, Plus, TextCursorInput } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  LETTER_TEMPLATE_SCHEMA_ID,
  LetterTemplateDesignerDialog,
  LetterTemplateDesignerPanel,
  LetterTemplateFillDialog,
  type LetterTemplateDefinition,
  type LetterTemplateUsageValue,
  type LetterTemplateViewMode,
  filterLetterTemplateKeysUsedInTemplate,
  keyValuesToMap,
  mergeKeyValue,
  normalizeLetterTemplateDefinition,
  normalizeLetterTemplateUsageValue,
} from '@/gradian-ui/letter-template';
import { getUnfilledLetterTemplateKeys } from '@/gradian-ui/form-builder/form-elements/utils/letter-template-field-validation';
import {
  createLetterTemplate,
  fetchLetterTemplate,
  updateLetterTemplate,
} from '@/gradian-ui/letter-template/utils/letter-template-api';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import {
  DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA,
  isLetterTemplateFromEntityType,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { extractFirstId } from '../utils/option-normalizer';
import { isFieldImmutableAfterCreate } from '@/gradian-ui/schema-manager/utils/immutable-after-create.util';
import { errorTextClasses, getLabelClasses } from '../utils/field-styles';
import { PickerInput } from './PickerInput';
export interface LetterTemplateFieldProps {
  config: FormField;
  value?: unknown;
  onChange?: (value: unknown) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  readOnly?: boolean;
  /** Sibling form values — used to hydrate definition from template/keys. */
  formData?: Record<string, unknown>;
}

/** Short-lived cache of loaded library templates (keyed `${id}|${language}`). */
const TEMPLATE_CACHE_TTL_MS = 30_000;
const templateCache = new Map<
  string,
  { definition: LetterTemplateDefinition; name: string; at: number }
>();

function readCachedTemplate(
  key: string,
): { definition: LetterTemplateDefinition; name: string } | null {
  const hit = templateCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TEMPLATE_CACHE_TTL_MS) {
    templateCache.delete(key);
    return null;
  }
  return hit;
}

function writeCachedTemplate(
  key: string,
  entry: { definition: LetterTemplateDefinition; name: string },
): void {
  templateCache.set(key, { ...entry, at: Date.now() });
}

function readValidationFlag(config: FormField, key: string): unknown {
  const validation = (config as any)?.validation;
  if (validation && typeof validation === 'object' && key in validation) {
    return validation[key];
  }
  return (config as any)?.[key];
}

function resolveConfiguredReferenceEntityId(config: FormField): string {
  const raw =
    (config as any).referenceEntityId ??
    readValidationFlag(config, 'referenceEntityId') ??
    '';
  return String(raw ?? '').trim();
}

function resolveIsDefinitionMode(config: FormField, value: unknown): boolean {
  const explicit = String(
    (config as any).letterTemplateMode ??
      (config as any).letterTemplateKind ??
      (config as any).mode ??
      '',
  )
    .trim()
    .toLowerCase();
  if (explicit === 'definition' || explicit === 'design' || explicit === 'library') return true;
  if (explicit === 'usage' || explicit === 'reference' || explicit === 'fill') return false;

  // Schema-builder binding (targetSchema + referenceEntityId) → fill/usage mode.
  if (resolveConfiguredReferenceEntityId(config)) return false;

  const defaultViewMode = String(readValidationFlag(config, 'defaultViewMode') ?? '').toLowerCase();
  if (defaultViewMode === 'edit' || defaultViewMode === 'design') return true;

  // Heuristic: raw definition object without templateId → definition mode.
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (!obj.templateId && (typeof obj.template === 'string' || Array.isArray(obj.keys))) {
      return true;
    }
  }
  return false;
}

function resolveDefaultViewMode(
  config: FormField,
  isDefinitionMode: boolean,
): LetterTemplateViewMode {
  const raw = String(
    readValidationFlag(config, 'defaultViewMode') ?? (config as any).viewMode ?? '',
  ).toLowerCase();
  if (raw === 'view') return 'view';
  if (raw === 'data-entry' || raw === 'fill') return 'data-entry';
  if (raw === 'edit' || raw === 'design' || raw === 'free-mode') return 'edit';
  return isDefinitionMode ? 'edit' : 'data-entry';
}

const VIEW_MODE_ICONS: Record<LetterTemplateViewMode, React.ReactNode> = {
  edit: <PenLine className="h-3 w-3" aria-hidden />,
  'data-entry': <TextCursorInput className="h-3 w-3" aria-hidden />,
  view: <Eye className="h-3 w-3" aria-hidden />,
};

/** Modern segmented toggle for letter-template view modes (design / data entry / view). */
function ViewModeToggle({
  value,
  onChange,
  options,
}: {
  value: LetterTemplateViewMode;
  onChange: (next: LetterTemplateViewMode) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as LetterTemplateViewMode);
      }}
      className="w-full shrink-0 sm:w-auto"
    >
      <TabsList className="h-8 w-full gap-0.5 p-0.5 sm:w-auto">
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            className="h-7 flex-1 gap-1 rounded-full px-2.5 text-[11px] font-medium sm:flex-none"
          >
            {VIEW_MODE_ICONS[option.value as LetterTemplateViewMode]}
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function hydrateDefinition(
  value: unknown,
  formData?: Record<string, unknown>,
): LetterTemplateDefinition {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    if (typeof obj.template === 'string' || Array.isArray(obj.keys) || obj.definition) {
      return normalizeLetterTemplateDefinition(value);
    }
  }
  if (formData) {
    return normalizeLetterTemplateDefinition({
      template: formData.template,
      keys: formData.keys,
      definition: formData.definition,
    });
  }
  return { template: '', keys: [] };
}

export function LetterTemplateField({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  disabled = false,
  required = false,
  className,
  readOnly = false,
  formData,
}: LetterTemplateFieldProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const locked = Boolean(disabled || readOnly || config.readonly || config.disabled);

  const isDefinitionMode = useMemo(
    () => resolveIsDefinitionMode(config, value),
    [config, value],
  );

  const boundTemplateId = useMemo(() => {
    // Entity-type mode follows the selected entity type, never a fixed schema-level template.
    if (isDefinitionMode || isLetterTemplateFromEntityType(config)) return '';
    const configured = resolveConfiguredReferenceEntityId(config);
    if (!configured) return '';
    const resolved = replaceDynamicContext(configured);
    return String(resolved ?? '').trim();
  }, [config, isDefinitionMode, formData]);

  const targetSchemaId = useMemo(() => {
    const raw =
      String((config as any).targetSchema ?? readValidationFlag(config, 'targetSchema') ?? '').trim() ||
      DEFAULT_LETTER_TEMPLATE_TARGET_SCHEMA;
    return String(replaceDynamicContext(raw) ?? raw).trim() || LETTER_TEMPLATE_SCHEMA_ID;
  }, [config, formData]);

  const enableChangeMode = Boolean(
    readValidationFlag(config, 'enableChangeMode') ?? (config as any).enableChangeMode ?? false,
  );
  const showViewModeSelect = Boolean(
    readValidationFlag(config, 'showViewModeSelect') ??
      (config as any).showViewModeSelect ??
      enableChangeMode,
  );
  const allowChangeBoundTemplate = Boolean(
    readValidationFlag(config, 'allowChangeTemplate') ??
      (config as any).allowChangeTemplate ??
      false,
  );

  // `getFromEntityType`: the template is the record's selected entity type (an instance of the
  // schema's `entityTypeTargetSchema`, i.e. letter-templates) — no template picker here.
  const fromEntityType = !isDefinitionMode && isLetterTemplateFromEntityType(config);
  const entityTypeId = fromEntityType ? (extractFirstId(formData?.entityType) ?? '') : '';
  const previousEntityTypeIdRef = useRef(entityTypeId);

  const [currentViewMode, setCurrentViewMode] = useState<LetterTemplateViewMode>(() =>
    resolveDefaultViewMode(config, isDefinitionMode),
  );

  useEffect(() => {
    setCurrentViewMode(resolveDefaultViewMode(config, isDefinitionMode));
  }, [config, isDefinitionMode]);

  // ── Definition mode (library page / checklist-groups style) ──────────────
  const definitionValue = useMemo(
    () => hydrateDefinition(value, formData),
    [value, formData],
  );

  const [draftKeyValues, setDraftKeyValues] = useState<Array<{ key: string; value: string }>>([]);
  const [fillKey, setFillKey] = useState<string | null>(null);

  const emitDefinition = useCallback(
    (next: LetterTemplateDefinition) => {
      // Library form stores { template, keys, document } on the definition field.
      const normalized = normalizeLetterTemplateDefinition(next);
      const current = normalizeLetterTemplateDefinition(value);
      if (
        normalized.template === current.template &&
        JSON.stringify(normalized.keys) === JSON.stringify(current.keys) &&
        JSON.stringify(normalized.document ?? null) ===
          JSON.stringify(current.document ?? null) &&
        JSON.stringify(normalized.signatures ?? null) ===
          JSON.stringify(current.signatures ?? null)
      ) {
        return;
      }
      onChange?.(normalized);
    },
    [onChange, value],
  );

  // ── Usage mode (pick / bound library template + fill) ────────────────────
  const usage = useMemo(() => {
    if (isDefinitionMode) return null;
    const normalized = normalizeLetterTemplateUsageValue(value);
    if (boundTemplateId) {
      return {
        templateId: boundTemplateId,
        keyValues: normalized?.keyValues ?? [],
        keys: normalized?.keys,
      };
    }
    return normalized;
  }, [isDefinitionMode, value, boundTemplateId]);

  const demoDefinition = useMemo(() => {
    const raw =
      (config as any).letterTemplateDefinition ??
      (config as any).letterTemplate ??
      (config as any).extraProps?.letterTemplateDefinition;
    return raw ? normalizeLetterTemplateDefinition(raw) : null;
  }, [config]);

  // Seed from the in-memory cache so a remount (e.g. after a value is set) does not flash "loading".
  const [initialCached] = useState(() =>
    usage?.templateId ? readCachedTemplate(`${usage.templateId}|${language}`) : null,
  );
  const [usageDefinition, setUsageDefinition] = useState<LetterTemplateDefinition | null>(
    initialCached?.definition ?? demoDefinition,
  );
  const [templateName, setTemplateName] = useState(initialCached?.name ?? '');
  const [loading, setLoading] = useState(false);
  /** `${templateId}|${language}` of the definition currently held in `usageDefinition`. */
  const loadedTemplateKeyRef = useRef<string | null>(
    initialCached && usage?.templateId ? `${usage.templateId}|${language}` : null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [designerOpen, setDesignerOpen] = useState(false);

  // `immutableAfterCreate` on a letter-template field locks the chosen TEMPLATE once the record was
  // saved with one (values stay editable). Snapshot per record so picking a template on a record
  // that had none does not lock the picker mid-edit.
  const immutableTemplate = !isDefinitionMode && isFieldImmutableAfterCreate(config);
  const recordId = formData?.id ?? formData?._id;
  const recordKey = recordId ? String(recordId) : null;
  const currentTemplateId = usage?.templateId ?? '';
  const [templateSnapshot, setTemplateSnapshot] = useState<{
    recordKey: string;
    hadTemplate: boolean;
  } | null>(null);
  if (immutableTemplate && recordKey && templateSnapshot?.recordKey !== recordKey) {
    setTemplateSnapshot({ recordKey, hadTemplate: Boolean(currentTemplateId) });
  }
  const templateLocked =
    immutableTemplate &&
    recordKey !== null &&
    (templateSnapshot?.recordKey === recordKey
      ? templateSnapshot.hadTemplate
      : Boolean(currentTemplateId));

  // Keep saved value.templateId aligned with schema referenceEntityId binding.
  // Only write when templateId actually differs — avoid onChange loops from new object identities.
  useEffect(() => {
    if (isDefinitionMode || !boundTemplateId || locked) return;
    const normalized = normalizeLetterTemplateUsageValue(value);
    if (normalized?.templateId === boundTemplateId) return;
    onChange?.({
      templateId: boundTemplateId,
      keyValues: normalized?.keyValues ?? [],
      ...(normalized?.keys?.length
        ? { keys: normalized.keys }
        : usageDefinition?.keys?.length
          ? {
              keys: filterLetterTemplateKeysUsedInTemplate(
                usageDefinition.keys,
                usageDefinition.template,
              ),
            }
          : {}),
    });
  }, [boundTemplateId, isDefinitionMode, locked, onChange, value, usageDefinition]);

  // Follow the selected entity type: switching it swaps the template (old parameter values are
  // dropped, they belong to the previous template); clearing it clears the template. A record that
  // already has a template but no entity type yet (legacy data) is left untouched.
  useEffect(() => {
    const previous = previousEntityTypeIdRef.current;
    previousEntityTypeIdRef.current = entityTypeId;
    if (!fromEntityType || locked) return;
    const normalized = normalizeLetterTemplateUsageValue(value);
    const currentId = normalized?.templateId ?? '';
    if (!entityTypeId) {
      if (previous && currentId) onChange?.(null);
      return;
    }
    if (currentId === entityTypeId) return;
    onChange?.({
      templateId: entityTypeId,
      keyValues: currentId ? [] : (normalized?.keyValues ?? []),
    });
  }, [fromEntityType, entityTypeId, locked, onChange, value]);

  useEffect(() => {
    if (isDefinitionMode) return;
    let cancelled = false;
    async function load() {
      const id = usage?.templateId;
      if (demoDefinition && (!id || String(id).startsWith('demo-'))) {
        setUsageDefinition((prev) =>
          prev &&
          prev.template === demoDefinition.template &&
          JSON.stringify(prev.keys) === JSON.stringify(demoDefinition.keys)
            ? prev
            : demoDefinition,
        );
        setTemplateName(String((config as any).letterTemplateName ?? ''));
        setLoadError(null);
        setLoading(false);
        return;
      }
      if (!id) {
        setUsageDefinition((prev) => {
          if (!demoDefinition) return prev === null ? prev : null;
          if (
            prev &&
            prev.template === demoDefinition.template &&
            JSON.stringify(prev.keys) === JSON.stringify(demoDefinition.keys)
          ) {
            return prev;
          }
          return demoDefinition;
        });
        setTemplateName('');
        return;
      }
      // Already loaded for this template/language: re-running because `config`/form data changed
      // must not flash the loading state or refetch.
      const loadKey = `${id}|${language}`;
      if (loadedTemplateKeyRef.current === loadKey) return;
      const cached = readCachedTemplate(loadKey);
      if (cached) {
        loadedTemplateKeyRef.current = loadKey;
        setUsageDefinition(cached.definition);
        setTemplateName(cached.name);
        setLoadError(null);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const record = await fetchLetterTemplate(id, { language });
        if (cancelled) return;
        if (!record) {
          if (demoDefinition) {
            setUsageDefinition(demoDefinition);
            setLoadError(null);
          } else {
            setLoadError(getT(TRANSLATION_KEYS.LETTER_TEMPLATE_LOAD_FAILED, language, defaultLang));
            setUsageDefinition(null);
          }
          return;
        }
        loadedTemplateKeyRef.current = loadKey;
        const resolvedName =
          resolveDisplayLabel(record.name, language, defaultLang) || record.name;
        writeCachedTemplate(loadKey, { definition: record.definition, name: resolvedName });
        setUsageDefinition(record.definition);
        setTemplateName(resolvedName);
      } catch {
        if (!cancelled) {
          if (demoDefinition) {
            setUsageDefinition(demoDefinition);
            setLoadError(null);
          } else {
            setLoadError(getT(TRANSLATION_KEYS.LETTER_TEMPLATE_LOAD_FAILED, language, defaultLang));
            setUsageDefinition(null);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [isDefinitionMode, usage?.templateId, demoDefinition, language, defaultLang, config]);

  const emitUsage = useCallback(
    (next: LetterTemplateUsageValue | null, definitionKeys?: LetterTemplateDefinition['keys']) => {
      if (!next) {
        onChange?.(null);
        return;
      }
      // Snapshot only parameters used in the body so sync validation matches the fill UI.
      const keys =
        definitionKeys ??
        (usageDefinition
          ? filterLetterTemplateKeysUsedInTemplate(usageDefinition.keys, usageDefinition.template)
          : next.keys);
      onChange?.({
        ...next,
        ...(keys && keys.length > 0 ? { keys } : {}),
      });
    },
    [onChange, usageDefinition],
  );

  const handlePickerChange = useCallback(
    (pickerValue: unknown) => {
      const next = normalizeLetterTemplateUsageValue(pickerValue);
      if (!next?.templateId) {
        emitUsage(null);
        return;
      }
      if (next.templateId === usage?.templateId) {
        emitUsage({ templateId: next.templateId, keyValues: usage?.keyValues ?? [] });
        return;
      }
      // Different template: drop old values and the old template's parameter snapshot
      // (refreshed by the sync effect once the new template loads).
      emitUsage({ templateId: next.templateId, keyValues: [] }, []);
    },
    [emitUsage, usage?.keyValues, usage?.templateId],
  );

  // Keep the saved parameter snapshot aligned with the loaded template (picked, not bound).
  useEffect(() => {
    if (isDefinitionMode || locked || boundTemplateId) return;
    const id = usage?.templateId;
    if (!id || !usageDefinition) return;
    if (loadedTemplateKeyRef.current !== `${id}|${language}`) return;
    const normalized = normalizeLetterTemplateUsageValue(value);
    if (!normalized) return;
    const used = filterLetterTemplateKeysUsedInTemplate(
      usageDefinition.keys,
      usageDefinition.template,
    );
    if (JSON.stringify(normalized.keys ?? []) === JSON.stringify(used)) return;
    const { keys: _staleKeys, ...rest } = normalized;
    onChange?.({ ...rest, ...(used.length > 0 ? { keys: used } : {}) });
  }, [
    isDefinitionMode,
    locked,
    boundTemplateId,
    usage?.templateId,
    usageDefinition,
    language,
    value,
    onChange,
  ]);

  const handleFillSave = useCallback(
    (key: string, val: string) => {
      if (isDefinitionMode) {
        setDraftKeyValues((prev) => mergeKeyValue(prev, key, val));
        return;
      }
      if (!usage?.templateId) return;
      emitUsage({
        templateId: usage.templateId,
        keyValues: mergeKeyValue(usage.keyValues, key, val),
        ...(usage.document ? { document: usage.document } : {}),
      });
    },
    [isDefinitionMode, emitUsage, usage],
  );

  const handleDesignerSave = useCallback(
    async (payload: { name: string; definition: LetterTemplateDefinition }) => {
      const existingId = usage?.templateId ?? '';
      const usedKeys = filterLetterTemplateKeysUsedInTemplate(
        payload.definition.keys,
        payload.definition.template,
      );
      if (demoDefinition && (!existingId || existingId.startsWith('demo-'))) {
        setUsageDefinition(payload.definition);
        setTemplateName(payload.name);
        emitUsage(
          {
            templateId: existingId || 'demo-local-letter',
            keyValues: usage?.keyValues ?? [],
          },
          usedKeys,
        );
        return;
      }
      if (existingId) {
        await updateLetterTemplate(existingId, payload);
        setUsageDefinition(payload.definition);
        setTemplateName(payload.name);
        emitUsage(
          {
            templateId: existingId,
            keyValues: usage?.keyValues ?? [],
          },
          usedKeys,
        );
        return;
      }
      const created = await createLetterTemplate(payload);
      setUsageDefinition(payload.definition);
      setTemplateName(payload.name);
      emitUsage(
        { templateId: created.id, keyValues: usage?.keyValues ?? [] },
        usedKeys,
      );
    },
    [usage, emitUsage, demoDefinition],
  );

  // FormElementFactory already renders the field label (and clears config.label for children).
  // Only show an inner label when the caller explicitly passed one (e.g. gallery demos).
  const label = useMemo(() => {
    const raw = config.label;
    if (raw == null || raw === '') return '';
    if (typeof raw === 'string') return raw.trim();
    return resolveDisplayLabel(raw as any, language, defaultLang).trim();
  }, [config.label, language, defaultLang]);
  const valueMap = keyValuesToMap(
    isDefinitionMode ? draftKeyValues : usage?.keyValues,
  );

  // Only parameters used in the body can be filled (and therefore required).
  const paramKeys = useMemo(
    () =>
      usageDefinition
        ? filterLetterTemplateKeysUsedInTemplate(usageDefinition.keys, usageDefinition.template)
        : (usage?.keys ?? []),
    [usageDefinition, usage?.keys],
  );
  const unfilledKeys = useMemo(
    () => getUnfilledLetterTemplateKeys(paramKeys, usage?.keyValues),
    [paramKeys, usage?.keyValues],
  );
  const highlightUnfilled =
    !isDefinitionMode && Boolean(required) && Boolean(error);

  const modeOptions = enableChangeMode
    ? [
        { value: 'edit', label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_DESIGN, language, defaultLang) },
        {
          value: 'data-entry',
          label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_DATA_ENTRY, language, defaultLang),
        },
        { value: 'view', label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_VIEW, language, defaultLang) },
      ]
    : [
        {
          value: 'data-entry',
          label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_DATA_ENTRY, language, defaultLang),
        },
        { value: 'view', label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_VIEW, language, defaultLang) },
      ];

  const header = (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.035]">
      <FilePenLine className="h-4 w-4 shrink-0 text-slate-500" />
      <div className="min-w-0 flex-1 text-sm font-medium text-slate-700 dark:text-slate-200">
        {isDefinitionMode
          ? getT(TRANSLATION_KEYS.LETTER_TEMPLATE_DEFINITION_LABEL, language, defaultLang)
          : getT(TRANSLATION_KEYS.LETTER_TEMPLATE_PICK, language, defaultLang)}
      </div>
      {showViewModeSelect && !locked && modeOptions.length > 1 ? (
        <ViewModeToggle
          value={currentViewMode}
          onChange={(next) => setCurrentViewMode(next)}
          options={modeOptions}
        />
      ) : null}
    </div>
  );

  if (isDefinitionMode) {
    return (
      <div className={cn('w-full space-y-2', className)} onBlur={onBlur} onFocus={onFocus}>
        {label ? (
          <label className={getLabelClasses({ required, error: Boolean(error) })}>
            {label}
            {required ? <span className="ms-0.5 text-red-500">*</span> : null}
          </label>
        ) : null}

        <div
          className={cn(
            // overflow-clip (not hidden): keeps rounded corners without becoming a scroll
            // container, so the designer's sticky toolbar can pin to the form scroll area.
            'overflow-clip rounded-[1.75rem] border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#1a1a1d]',
            error && 'border-red-400 dark:border-red-700',
          )}
        >
          {header}
          <div className="px-3 py-3">
            <LetterTemplateDesignerPanel
              definition={definitionValue}
              onChange={locked ? undefined : emitDefinition}
              viewMode={locked ? 'view' : currentViewMode}
              keyValues={draftKeyValues}
              onKeyClick={(key) => setFillKey(key)}
              disabled={locked}
            />
          </div>
        </div>

        {error ? <p className={errorTextClasses}>{error}</p> : null}

        {fillKey ? (
          <LetterTemplateFillDialog
            isOpen={Boolean(fillKey)}
            onClose={() => setFillKey(null)}
            paramKey={fillKey}
            keys={definitionValue.keys}
            initialValue={valueMap[fillKey] ?? ''}
            onSave={(val) => handleFillSave(fillKey, val)}
          />
        ) : null}
      </div>
    );
  }

  // Usage mode
  return (
    <div className={cn('w-full space-y-2', className)} onBlur={onBlur} onFocus={onFocus}>
      {label ? (
        <label className={getLabelClasses({ required, error: Boolean(error) })}>
          {label}
          {required ? <span className="ms-0.5 text-red-500">*</span> : null}
        </label>
      ) : null}

      <div
        className={cn(
          'overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-[#1a1a1d]',
          error && 'border-red-400 dark:border-red-700',
        )}
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.035]">
          <FilePenLine className="h-4 w-4 text-slate-500" />
          <div className="min-w-0 flex-1">
            {fromEntityType && !currentTemplateId ? (
              <div className="text-sm text-slate-500 dark:text-slate-400">
                {getT(TRANSLATION_KEYS.LETTER_TEMPLATE_FROM_ENTITY_TYPE, language, defaultLang)}
              </div>
            ) : fromEntityType ||
              (boundTemplateId && !allowChangeBoundTemplate) ||
              templateLocked ? (
              <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                {templateName || boundTemplateId || currentTemplateId}
              </div>
            ) : (
              <PickerInput
                config={{
                  name: `${config.name || 'letterTemplate'}_picker`,
                  label: '',
                  component: 'picker',
                  targetSchema: targetSchemaId || LETTER_TEMPLATE_SCHEMA_ID,
                }}
                value={usage?.templateId ? [{ id: usage.templateId }] : []}
                onChange={handlePickerChange}
                disabled={locked}
              />
            )}
          </div>
          {showViewModeSelect && !locked ? (
            <ViewModeToggle
              value={currentViewMode === 'edit' ? 'data-entry' : currentViewMode}
              onChange={(next) => setCurrentViewMode(next)}
              options={[
                {
                  value: 'data-entry',
                  label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_DATA_ENTRY, language, defaultLang),
                },
                {
                  value: 'view',
                  label: getT(TRANSLATION_KEYS.LETTER_TEMPLATE_MODE_VIEW, language, defaultLang),
                },
              ]}
            />
          ) : null}
          {/* Fill mode never edits the shared template; only offer "create" when none is chosen. */}
          {!locked && !fromEntityType && !boundTemplateId && !usage?.templateId ? (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1"
                onClick={() => setDesignerOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                {getT(TRANSLATION_KEYS.LETTER_TEMPLATE_CREATE, language, defaultLang)}
              </Button>
            </div>
          ) : null}
        </div>

        <div className="px-4 py-3">
          {loading ? (
            <p className="text-sm text-slate-500">
              {getT(TRANSLATION_KEYS.LETTER_TEMPLATE_LOADING, language, defaultLang)}
            </p>
          ) : loadError ? (
            <p className="text-sm text-red-600 dark:text-red-300">{loadError}</p>
          ) : usageDefinition && (usage?.templateId || demoDefinition) ? (
            <LetterTemplateDesignerPanel
              definition={{
                ...usageDefinition,
                ...(usage?.document ? { document: usage.document } : {}),
              }}
              name={templateName}
              showName={Boolean(templateName)}
              viewMode={locked || currentViewMode === 'view' ? 'view' : 'data-entry'}
              keyValues={usage?.keyValues}
              onKeyClick={(key) => setFillKey(key)}
              disabled={locked || currentViewMode === 'view'}
              hideLivePreview
              highlightUnfilled={highlightUnfilled}
              invalidKeys={unfilledKeys}
              onDocumentChange={
                locked || currentViewMode === 'view' || !usage?.templateId
                  ? undefined
                  : (nextDocument) => {
                      emitUsage({
                        templateId: usage.templateId,
                        keyValues: usage.keyValues ?? [],
                        document: nextDocument,
                        ...(usage.keys?.length ? { keys: usage.keys } : {}),
                      });
                    }
              }
            />
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {getT(TRANSLATION_KEYS.LETTER_TEMPLATE_EMPTY, language, defaultLang)}
            </p>
          )}
        </div>
      </div>

      {error ? <p className={errorTextClasses}>{error}</p> : null}

      <LetterTemplateDesignerDialog
        isOpen={designerOpen}
        onClose={() => setDesignerOpen(false)}
        initialName={templateName}
        initialDefinition={usageDefinition ?? { template: '', keys: [] }}
        showName
        onSave={handleDesignerSave}
      />

      {fillKey ? (
        <LetterTemplateFillDialog
          isOpen={Boolean(fillKey)}
          onClose={() => setFillKey(null)}
          paramKey={fillKey}
          keys={usageDefinition?.keys}
          initialValue={valueMap[fillKey] ?? ''}
          onSave={(val) => handleFillSave(fillKey, val)}
        />
      ) : null}
    </div>
  );
}

export default LetterTemplateField;
