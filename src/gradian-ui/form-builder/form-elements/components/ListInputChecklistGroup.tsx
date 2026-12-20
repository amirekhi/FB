'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Copy, GripVertical, RefreshCw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { FormContext } from '@/gradian-ui/schema-manager/context/FormContext';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { getDefaultLanguage, getT, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { getLabelClasses, readOnlyControlVisualClasses } from '../utils/field-styles';
import { AddButtonFull } from './AddButtonFull';
import { ConfirmationMessage } from './ConfirmationMessage';
import { FormElementFactory } from './FormElementFactory';
import { buildKeyValueRowElementValidation } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import type { KeyValueInputItem } from './KeyValueInput';
import { KeyValueChecklistEmptyState } from './KeyValueChecklistEmptyState';
import { KeyValueInputChecklistLoadingSkeleton } from './KeyValueInputChecklistLoadingSkeleton';
import type { ListInputItem, ListInputProps } from './ListInput';
import { useChecklistGroupDefinitions } from '../hooks/use-checklist-group-definitions';
import {
  applyValuesToDefinitionRows,
  canAddChecklistInstance,
  collectUsedUniqueValuesForField,
  createEmptyChecklistInstance,
  duplicateChecklistInstance,
  hasInstanceIncompleteRequired,
  hasPersistedChecklistInstances,
  isChecklistInstanceEffectivelyEmpty,
  isChecklistValueEmpty,
  isDefinitionRowRequired,
  isDefinitionRowUnique,
  isDefinitionRowVisible,
  isUniqueChecklistValueTaken,
  normalizeChecklistInstances,
  type ListInputChecklistInstance,
} from '../utils/list-input-checklist-utils';
import { minimizeChecklistInstancesForStorage } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import {
  getKeyValueRepeatingFieldColSpanClass,
  KEY_VALUE_REPEATING_EMPTY_STATE_CLASS,
  KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS,
  KEY_VALUE_REPEATING_FIELDS_GRID_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_DRAGGING_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_HEADER_CLASS,
  KEY_VALUE_REPEATING_INDEX_BADGE_CLASS,
  KEY_VALUE_REPEATING_LIST_SHELL_CLASS,
  KEY_VALUE_REPEATING_LIST_SHELL_ERROR_CLASS,
  KEY_VALUE_INPUT_ADD_BUTTON_CLASS,
} from '../utils/key-value-repeating-layout';
import {
  buildMustCopyInstances,
  getLockedFieldKeys,
  instancesEquivalent,
} from '../utils/must-copy-data-first-utils';

function stableStringifyQueryParams(value: unknown): string {
  if (value == null) return '';
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

type ChecklistInstanceFieldCellProps = {
  row: KeyValueInputItem;
  instanceId: string;
  fieldName?: string;
  allInstances: ListInputChecklistInstance[];
  language: string;
  defaultLang: string;
  interactionLocked: boolean;
  lockedFieldKeys: Set<string>;
  showValidationHints: boolean;
  uniqueConflicts: Record<string, string>;
  requiredFieldError: string;
  /** Parent field `queryParams` (e.g. job-descriptions entityType filter). */
  defaultQueryParams?: Record<string, string | number | boolean | null | undefined>;
  onUpdateField: (rowId: string, nextValue: unknown) => void;
};

/**
 * Memoized so sibling field edits (userRoles / applyToHierarchy) do not rebuild
 * a new Select config / queryParams object when excludeIds content is unchanged.
 */
const ChecklistInstanceFieldCell = React.memo(function ChecklistInstanceFieldCell({
  row,
  instanceId,
  fieldName,
  allInstances,
  language,
  defaultLang,
  interactionLocked,
  lockedFieldKeys,
  showValidationHints,
  uniqueConflicts,
  requiredFieldError,
  defaultQueryParams,
  onUpdateField,
}: ChecklistInstanceFieldCellProps) {
  const rowKey = row.key.trim();
  const mustCopyLocked = lockedFieldKeys.has(rowKey);
  const isFieldReadOnly = interactionLocked || mustCopyLocked;
  const isFieldDisabled = interactionLocked;
  const rowRequired = isDefinitionRowRequired(row);
  const rowUnique = isDefinitionRowUnique(row);
  const label =
    resolveDisplayLabel(row.label ?? row.key, language, defaultLang) || row.key || 'Field';
  const colSpanClass = getKeyValueRepeatingFieldColSpanClass(row);
  const rowEmpty = isChecklistValueEmpty(row.value);
  const uniqueError = uniqueConflicts[rowKey];
  const rowError =
    uniqueError ||
    (showValidationHints && rowRequired && rowEmpty ? requiredFieldError : undefined);

  const fieldConfigSignature = stableStringifyQueryParams(row.fieldConfig);
  const usedUniqueIds = useMemo(
    () =>
      rowUnique ? collectUsedUniqueValuesForField(allInstances, rowKey, instanceId) : [],
    [rowUnique, allInstances, rowKey, instanceId],
  );
  const usedUniqueSignature = usedUniqueIds.join(',');

  const elementConfig = useMemo(() => {
    const fieldConfig = (row.fieldConfig ?? {}) as {
      validation?: Parameters<typeof buildKeyValueRowElementValidation>[1];
      excludeIds?: unknown;
      queryParams?: Record<string, unknown>;
      [key: string]: unknown;
    };
    const {
      validation: fieldConfigValidation,
      excludeIds: existingExcludeIds,
      queryParams: existingQueryParams,
      ...fieldConfigRest
    } = fieldConfig;
    const fromConfig = Array.isArray(existingExcludeIds)
      ? existingExcludeIds.map((id) => String(id).trim()).filter(Boolean)
      : [];
    const used = usedUniqueSignature
      ? usedUniqueSignature.split(',').filter(Boolean)
      : [];
    const mergedExcludeIds = Array.from(new Set([...fromConfig, ...used]));
    const mergedQueryParams = {
      ...(defaultQueryParams && typeof defaultQueryParams === 'object' ? defaultQueryParams : {}),
      ...(existingQueryParams && typeof existingQueryParams === 'object' ? existingQueryParams : {}),
      ...(mergedExcludeIds.length > 0 ? { excludeIds: mergedExcludeIds.join(',') } : {}),
    };
    return {
      name: `${fieldName ?? 'list'}.${instanceId}.${row.key || row.id}`,
      component: row.componentType || 'text',
      type: row.componentType || 'text',
      label: '',
      ...fieldConfigRest,
      ...(mergedExcludeIds.length > 0 ? { excludeIds: mergedExcludeIds } : {}),
      ...(Object.keys(mergedQueryParams).length > 0 ? { queryParams: mergedQueryParams } : {}),
      ...(mustCopyLocked && !interactionLocked ? { readOnly: true, readonly: true } : {}),
      validation: buildKeyValueRowElementValidation(rowRequired, fieldConfigValidation),
    };
  }, [
    fieldConfigSignature,
    usedUniqueSignature,
    fieldName,
    instanceId,
    row.key,
    row.id,
    row.componentType,
    row.fieldConfig,
    defaultQueryParams,
    mustCopyLocked,
    interactionLocked,
    rowRequired,
  ]);

  return (
    <div className={cn('min-w-0 w-full space-y-1.5', colSpanClass)}>
      <label
        dir="auto"
        className={getLabelClasses({
          required: rowRequired,
          error: Boolean(rowError),
          disabled: isFieldDisabled,
          muted: mustCopyLocked && !interactionLocked,
        })}
      >
        {label}
      </label>
      <FormElementFactory
        config={elementConfig}
        value={row.value}
        checked={typeof row.value === 'boolean' ? row.value : undefined}
        onChange={isFieldReadOnly ? undefined : (nextValue) => onUpdateField(row.id, nextValue)}
        disabled={isFieldDisabled}
        readOnly={isFieldReadOnly}
        required={rowRequired}
        error={rowError}
      />
    </div>
  );
});

type ListInputChecklistGroupProps = Omit<ListInputProps, 'value' | 'onChange'> & {
  value: ListInputChecklistInstance[] | unknown;
  onChange: (items: ListInputChecklistInstance[]) => void;
  checklistGroupId: string;
  targetSchema?: string;
  /** When false, hides the template refresh control (e.g. when parent renders its own). */
  showTemplateRefresh?: boolean;
  /** Definition keys to omit from the UI (values still persist on the instance). */
  hiddenFieldKeys?: string[];
  /** Definition keys rendered read-only (merged with must-copy locks). */
  lockedFieldKeys?: string[];
};

export type ListInputChecklistGroupHandle = {
  refreshAndSync: () => Promise<void>;
};

function SortableChecklistInstanceRow({
  instance,
  index,
  definitions,
  definitionsLoading = false,
  fieldName,
  interactionLocked,
  isSortable,
  onValuesChange,
  onRequestDelete,
  showValidationHints,
  lockedFieldKeys,
  hiddenFieldKeys,
  allowDelete,
  copyEnabled,
  onCopyInstance,
  isDragSessionActive,
  allInstances,
  defaultQueryParams,
}: {
  instance: ListInputChecklistInstance;
  index: number;
  definitions: KeyValueInputItem[];
  definitionsLoading?: boolean;
  fieldName?: string;
  interactionLocked: boolean;
  isSortable: boolean;
  isDragSessionActive: boolean;
  showValidationHints: boolean;
  onValuesChange: (id: string, values: Record<string, unknown>) => void;
  onRequestDelete: (id: string) => void;
  lockedFieldKeys: Set<string>;
  hiddenFieldKeys: Set<string>;
  allowDelete: boolean;
  copyEnabled: boolean;
  onCopyInstance: (id: string) => void;
  allInstances: ListInputChecklistInstance[];
  defaultQueryParams?: Record<string, string | number | boolean | null | undefined>;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: instance.id,
    disabled: !isSortable || interactionLocked,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: isDragSessionActive ? transition : undefined,
    opacity: isDragging ? 0.55 : 1,
  };

  const rows = useMemo(
    () => applyValuesToDefinitionRows(definitions, instance.values),
    [definitions, instance.values]
  );

  const visibleRows = rows.filter(
    (row) => isDefinitionRowVisible(row) && !hiddenFieldKeys.has(row.key.trim()),
  );
  const instanceInvalid = hasInstanceIncompleteRequired(
    definitions.filter((row) => !hiddenFieldKeys.has(String(row.key ?? '').trim())),
    instance,
  );
  const requiredFieldError = getT(TRANSLATION_KEYS.MESSAGE_FIELD_REQUIRED, language, defaultLang);
  const uniqueFieldError = [
    { en: 'This value is already used in another item.' },
    { fa: 'این مقدار در مورد دیگری استفاده شده است.' },
  ];
  const uniqueConflictMessage = resolveDisplayLabel(uniqueFieldError, language, defaultLang);

  const [uniqueConflicts, setUniqueConflicts] = useState<Record<string, string>>({});

  const updateField = useCallback(
    (rowId: string, nextValue: unknown) => {
      const row = rows.find((r) => r.id === rowId);
      if (!row) return;
      const key = row.key.trim();
      if (!key) return;
      if (lockedFieldKeys.has(key) || hiddenFieldKeys.has(key)) return;

      if (
        isDefinitionRowUnique(row) &&
        isUniqueChecklistValueTaken(allInstances, key, nextValue, instance.id)
      ) {
        setUniqueConflicts((prev) => ({
          ...prev,
          [key]: uniqueConflictMessage || 'Value must be unique.',
        }));
        return;
      }

      setUniqueConflicts((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });

      onValuesChange(instance.id, {
        ...instance.values,
        [key]: nextValue,
      });
    },
    [
      rows,
      allInstances,
      instance.id,
      instance.values,
      onValuesChange,
      uniqueConflictMessage,
      lockedFieldKeys,
      hiddenFieldKeys,
    ],
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        KEY_VALUE_REPEATING_INSTANCE_CARD_CLASS,
        instanceInvalid && showValidationHints
          ? KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS
          : undefined,
        isDragging && KEY_VALUE_REPEATING_INSTANCE_CARD_DRAGGING_CLASS,
      )}
    >
      <div className={KEY_VALUE_REPEATING_INSTANCE_HEADER_CLASS}>
        {isSortable && !interactionLocked ? (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="touch-none cursor-grab rounded-md p-1 text-muted-foreground/60 hover:bg-slate-100/80 hover:text-foreground active:cursor-grabbing dark:hover:bg-slate-800/80 dark:hover:text-slate-200"
            aria-label="Drag to reorder"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="w-6" aria-hidden />
        )}
        <span className={KEY_VALUE_REPEATING_INDEX_BADGE_CLASS}>{index + 1}</span>
        <span className="flex-1" />
        {!interactionLocked && copyEnabled ? (
          <button
            type="button"
            onClick={() => onCopyInstance(instance.id)}
            className="rounded-xl p-1 text-muted-foreground/70 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Copy item"
            title="Copy item"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        ) : null}
        {!interactionLocked && allowDelete ? (
          <button
            type="button"
            onClick={() => onRequestDelete(instance.id)}
            className="rounded-xl p-1 text-muted-foreground/70 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            aria-label="Remove item"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      <div className={KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS}>
        {visibleRows.length === 0 ? (
          definitionsLoading ? (
            <KeyValueInputChecklistLoadingSkeleton className="py-0" />
          ) : (
            <p className="text-xs text-muted-foreground py-1">No checklist fields configured.</p>
          )
        ) : (
          <div className={KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS}>
            <div className={KEY_VALUE_REPEATING_FIELDS_GRID_CLASS}>
              {visibleRows.map((row) => (
                <ChecklistInstanceFieldCell
                  key={row.id}
                  row={row}
                  instanceId={instance.id}
                  fieldName={fieldName}
                  allInstances={allInstances}
                  language={language}
                  defaultLang={defaultLang}
                  interactionLocked={interactionLocked}
                  lockedFieldKeys={lockedFieldKeys}
                  showValidationHints={showValidationHints}
                  uniqueConflicts={uniqueConflicts}
                  requiredFieldError={requiredFieldError}
                  defaultQueryParams={defaultQueryParams}
                  onUpdateField={updateField}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const ListInputChecklistGroup = React.forwardRef<
  ListInputChecklistGroupHandle,
  ListInputChecklistGroupProps
>(function ListInputChecklistGroup(
  {
  value,
  onChange,
  className,
  enableReordering = true,
  allowReorder,
  commitOnBlur = false,
  name: fieldName,
  transformForSubmit,
  disabled = false,
  readOnly = false,
  label,
  required = false,
  error,
  config,
  checklistGroupId,
  targetSchema = 'checklist-groups',
  addButtonText,
  showTemplateRefresh = true,
  hiddenFieldKeys: hiddenFieldKeysProp,
  lockedFieldKeys: lockedFieldKeysProp,
},
  ref,
) {
  const formContext = React.useContext(FormContext);
  const formSchema = useDynamicFormContextStore((state) => state.formSchema);
  const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
  const dynamicContext = useMemo(() => ({ formSchema, formData }), [formSchema, formData]);
  const resolvedGroupId = useMemo(() => {
    const raw = String(checklistGroupId ?? '').trim();
    if (!raw) return '';
    return replaceDynamicContext(raw, dynamicContext).trim();
  }, [checklistGroupId, dynamicContext]);

  const reorderingEnabled = allowReorder !== undefined ? allowReorder : enableReordering;
  const isLocked = disabled || readOnly;
  const validationConfig =
    config?.validation && typeof config.validation === 'object'
      ? (config.validation as Record<string, unknown>)
      : {};
  const defaultQueryParams = useMemo(() => {
    const fromField =
      config?.queryParams && typeof config.queryParams === 'object' ? config.queryParams : undefined;
    const fromValidation =
      validationConfig.queryParams && typeof validationConfig.queryParams === 'object'
        ? (validationConfig.queryParams as Record<string, string | number | boolean | null | undefined>)
        : undefined;
    if (!fromField && !fromValidation) return undefined;
    return { ...(fromValidation || {}), ...(fromField || {}) };
  }, [config?.queryParams, validationConfig.queryParams]);
  const { definitions, mustCopyDataFirst, allowCopy, loading, error: loadError, refresh } = useChecklistGroupDefinitions(
    resolvedGroupId,
    targetSchema
  );

  const copyEnabled = allowCopy && !mustCopyDataFirst && !isLocked;

  const hiddenFieldKeys = useMemo(() => {
    const fromProp = Array.isArray(hiddenFieldKeysProp)
      ? hiddenFieldKeysProp
      : Array.isArray((validationConfig as { hiddenFieldKeys?: unknown }).hiddenFieldKeys)
        ? ((validationConfig as { hiddenFieldKeys: string[] }).hiddenFieldKeys)
        : [];
    return new Set(
      fromProp.map((key) => String(key ?? '').trim()).filter(Boolean),
    );
  }, [hiddenFieldKeysProp, validationConfig]);

  const visibleDefinitions = useMemo(
    () =>
      definitions.filter((row) => !hiddenFieldKeys.has(String(row.key ?? '').trim())),
    [definitions, hiddenFieldKeys],
  );

  const lockedFieldKeys = useMemo(() => {
    const keys = mustCopyDataFirst ? getLockedFieldKeys(definitions) : new Set<string>();
    const fromProp = Array.isArray(lockedFieldKeysProp)
      ? lockedFieldKeysProp
      : Array.isArray((validationConfig as { lockedFieldKeys?: unknown }).lockedFieldKeys)
        ? ((validationConfig as { lockedFieldKeys: string[] }).lockedFieldKeys)
        : [];
    for (const key of fromProp) {
      const trimmed = String(key ?? '').trim();
      if (trimmed) keys.add(trimmed);
    }
    return keys;
  }, [definitions, lockedFieldKeysProp, mustCopyDataFirst, validationConfig]);

  const normalizedValue = useMemo(() => normalizeChecklistInstances(value), [value]);
  const hasPersistedInstances = normalizedValue.length > 0;
  const normalizedValueRef = React.useRef(normalizedValue);
  const valueRef = React.useRef(normalizedValue);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const previousDirtyRef = React.useRef<boolean | undefined>(formContext?.state?.dirty);
  const lastSyncedJsonRef = React.useRef<string>(JSON.stringify(normalizedValue));

  const [localValue, setLocalValue] = useState<ListInputChecklistInstance[]>(normalizedValue);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showValidationHints, setShowValidationHints] = useState(false);
  const [seedingOptions, setSeedingOptions] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const seedingRef = React.useRef(false);
  const lastSeedKeyRef = React.useRef<string>('');
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const resolvedAddButtonText =
    addButtonText ?? getT(TRANSLATION_KEYS.LABEL_ADD_ITEM, language, defaultLang);
  const isRtl = isRTL(language);
  const displayValue = commitOnBlur ? localValue : normalizedValue;

  React.useEffect(() => {
    normalizedValueRef.current = normalizedValue;
  }, [normalizedValue]);

  React.useEffect(() => {
    if (!commitOnBlur) return;
    const nextJson = JSON.stringify(normalizedValue);
    if (nextJson !== lastSyncedJsonRef.current) {
      lastSyncedJsonRef.current = nextJson;
      setLocalValue(normalizedValue);
    }
  }, [commitOnBlur, normalizedValue]);

  React.useEffect(() => {
    if (!commitOnBlur) return;
    const currentDirty = formContext?.state?.dirty;
    const didReset = previousDirtyRef.current === true && currentDirty === false;
    previousDirtyRef.current = currentDirty;
    if (!didReset) return;
    const nextJson = JSON.stringify(normalizedValue);
    lastSyncedJsonRef.current = nextJson;
    setLocalValue(normalizedValue);
  }, [commitOnBlur, formContext?.state?.dirty, normalizedValue]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const schemaId = formContext?.schema?.id;
    const handleFormReset = (event: Event) => {
      const detail = (event as CustomEvent<{ schemaId?: string }>).detail;
      if (schemaId && detail?.schemaId && detail.schemaId !== schemaId) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!commitOnBlur) return;
          const next = normalizedValueRef.current;
          lastSyncedJsonRef.current = JSON.stringify(next);
          setLocalValue(next);
        });
      });
    };
    window.addEventListener('form-reset', handleFormReset as EventListener);
    return () => window.removeEventListener('form-reset', handleFormReset as EventListener);
  }, [commitOnBlur, formContext?.schema?.id]);

  React.useEffect(() => {
    valueRef.current = displayValue;
  }, [displayValue]);

  React.useEffect(() => {
    if (!commitOnBlur || !fieldName || !formContext?.registerDeferredField) return;
    formContext.registerDeferredField(fieldName, () =>
      transformForSubmit
        ? transformForSubmit(valueRef.current as unknown as ListInputItem[])
        : valueRef.current
    );
    return () => formContext.unregisterDeferredField?.(fieldName);
  }, [commitOnBlur, fieldName, formContext, transformForSubmit]);

  const emitChange = useCallback(
    (next: ListInputChecklistInstance[]) => {
      const minimized = minimizeChecklistInstancesForStorage(next, definitions);
      if (commitOnBlur) {
        setLocalValue(minimized);
        // Values stay local until submit; still enable Update/Save.
        formContext?.markDirty?.();
      } else {
        onChange(minimized);
      }
    },
    [commitOnBlur, definitions, formContext, onChange]
  );

  const buildSeedKey = useCallback(
    (definitionRows: KeyValueInputItem[]) =>
      JSON.stringify({
        groupId: resolvedGroupId,
        definitions: definitionRows.map((d) => ({
          key: d.key,
          autoFillInCopy: d.autoFillInCopy !== false,
          fieldConfig: d.fieldConfig,
        })),
        formSchemaId: formSchema?.id,
      }),
    [formSchema?.id, resolvedGroupId],
  );

  const runMustCopySync = useCallback(
    async (
      definitionRows: KeyValueInputItem[],
      options?: { force?: boolean; updateSeedKey?: boolean },
    ) => {
      if (!mustCopyDataFirst || isLocked || definitionRows.length === 0) return;

      const seedKey = buildSeedKey(definitionRows);
      if (seedingRef.current) return;
      if (!options?.force && lastSeedKeyRef.current === seedKey) return;

      seedingRef.current = true;
      setSeedingOptions(true);
      setSeedError(null);
      try {
        const current = commitOnBlur ? valueRef.current : normalizedValueRef.current;
        const { instances: merged, resolved } = await buildMustCopyInstances(
          definitionRows,
          current,
          formSchema,
          formData as Record<string, unknown> | undefined,
        );
        if (options?.updateSeedKey !== false && resolved) {
          lastSeedKeyRef.current = seedKey;
        }
        if (!instancesEquivalent(merged, current)) {
          emitChange(merged);
        }
      } catch (err) {
        setSeedError(err instanceof Error ? err.message : 'Failed to load options');
      } finally {
        setSeedingOptions(false);
        seedingRef.current = false;
      }
    },
    [buildSeedKey, commitOnBlur, emitChange, formData, formSchema, isLocked, mustCopyDataFirst],
  );

  const handleRefresh = useCallback(async () => {
    lastSeedKeyRef.current = '';
    const result = await refresh();
    if (result?.mustCopyDataFirst && result.definitions.length > 0) {
      await runMustCopySync(result.definitions, { force: true, updateSeedKey: true });
    }
  }, [refresh, runMustCopySync]);

  const handleCopyFromOptions = useCallback(async () => {
    if (definitions.length === 0) return;
    await runMustCopySync(definitions, { force: true, updateSeedKey: true });
  }, [definitions, runMustCopySync]);

  React.useImperativeHandle(ref, () => ({
    refreshAndSync: handleRefresh,
  }));

  React.useEffect(() => {
    if (!mustCopyDataFirst || loading || isLocked || definitions.length === 0) return;
    if (hasPersistedChecklistInstances(value)) return;

    const seedKey = buildSeedKey(definitions);
    if (seedingRef.current || lastSeedKeyRef.current === seedKey) return;

    let cancelled = false;
    const runSeed = async () => {
      await runMustCopySync(definitions);
      if (cancelled) return;
    };

    void runSeed();
    return () => {
      cancelled = true;
    };
  }, [
    buildSeedKey,
    definitions,
    isLocked,
    loading,
    mustCopyDataFirst,
    runMustCopySync,
    value,
  ]);

  const sensors = useSensors(
    useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [isDraggingInstance, setIsDraggingInstance] = useState(false);

  const handleDragStart = useCallback(() => {
    setIsDraggingInstance(true);
  }, []);

  const handleDragCancel = useCallback(() => {
    setIsDraggingInstance(false);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setIsDraggingInstance(false);
      if (isLocked) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const current = commitOnBlur ? valueRef.current : displayValue;
      const oldIndex = current.findIndex((item) => item.id === active.id);
      const newIndex = current.findIndex((item) => item.id === over.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        emitChange(arrayMove([...current], oldIndex, newIndex));
      }
    },
    [commitOnBlur, displayValue, emitChange, isLocked]
  );

  const handleAdd = useCallback(() => {
    if (isLocked || mustCopyDataFirst) return;
    const current = commitOnBlur ? valueRef.current : displayValue;
    if (!canAddChecklistInstance(visibleDefinitions, current)) {
      setShowValidationHints(true);
      return;
    }
    setShowValidationHints(false);
    emitChange([...current, createEmptyChecklistInstance()]);
  }, [commitOnBlur, displayValue, emitChange, isLocked, mustCopyDataFirst, visibleDefinitions]);

  const handleCopyInstance = useCallback(
    (id: string) => {
      if (!copyEnabled) return;
      const current = commitOnBlur ? valueRef.current : displayValue;
      const sourceIndex = current.findIndex((item) => item.id === id);
      if (sourceIndex === -1) return;
      const source = current[sourceIndex];
      const duplicate = duplicateChecklistInstance(definitions, source);
      const next = [...current];
      next.splice(sourceIndex + 1, 0, duplicate);
      emitChange(next);
    },
    [commitOnBlur, copyEnabled, definitions, displayValue, emitChange],
  );

  const handleDelete = useCallback(
    (id: string) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      emitChange(current.filter((item) => item.id !== id));
      setPendingDeleteId(null);
    },
    [commitOnBlur, displayValue, emitChange]
  );

  const handleRequestDelete = useCallback(
    (id: string) => {
      if (mustCopyDataFirst) return;
      const current = commitOnBlur ? valueRef.current : displayValue;
      const instance = current.find((item) => item.id === id);
      if (!instance) return;
      if (isChecklistInstanceEffectivelyEmpty(definitions, instance)) {
        handleDelete(id);
        return;
      }
      setPendingDeleteId(id);
    },
    [commitOnBlur, definitions, displayValue, handleDelete, mustCopyDataFirst]
  );

  const handleValuesChange = useCallback(
    (id: string, values: Record<string, unknown>) => {
      const current = commitOnBlur ? valueRef.current : displayValue;
      emitChange(current.map((item) => (item.id === id ? { ...item, values } : item)));
    },
    [commitOnBlur, displayValue, emitChange]
  );

  const hasIncompleteRequired = useMemo(() => {
    if (!required) return false;
    if (displayValue.length === 0) return true;
    return displayValue.some((instance) =>
      hasInstanceIncompleteRequired(visibleDefinitions, instance),
    );
  }, [displayValue, required, visibleDefinitions]);

  const canAddAnother = useMemo(
    () => canAddChecklistInstance(visibleDefinitions, displayValue),
    [displayValue, visibleDefinitions],
  );

  React.useEffect(() => {
    if (showValidationHints && canAddAnother) {
      setShowValidationHints(false);
    }
  }, [showValidationHints, canAddAnother]);

  const pendingDeleteIndex = useMemo(
    () => (pendingDeleteId ? displayValue.findIndex((item) => item.id === pendingDeleteId) : -1),
    [displayValue, pendingDeleteId],
  );

  const deleteItemTitle = getT(TRANSLATION_KEYS.TITLE_DELETE_ITEM, language, defaultLang);
  const deleteButtonLabel = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
  const cancelButtonLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const loadingOptionsLabel = getT(
    TRANSLATION_KEYS.MESSAGE_LOADING_OPTIONS,
    language,
    defaultLang,
  );
  const copyMissingItemsLabel = getT(
    TRANSLATION_KEYS.KEY_VALUE_COPY_MISSING_ITEMS,
    language,
    defaultLang,
  );
  const copyingItemsLabel = getT(
    TRANSLATION_KEYS.KEY_VALUE_COPYING_ITEMS,
    language,
    defaultLang,
  );
  const copyMissingItemsTitle = getT(
    TRANSLATION_KEYS.KEY_VALUE_COPY_MISSING_ITEMS_TITLE,
    language,
    defaultLang,
  );
  const completeRequiredHint = [
    { en: 'Complete all required fields in existing items before adding another.' },
    { fa: 'قبل از افزودن مورد جدید، همه فیلدهای الزامی موارد موجود را تکمیل کنید.' },
  ];

  const itemIds = useMemo(() => displayValue.map((item) => item.id), [displayValue]);

  const listBody = (
    <div className="space-y-3">
      {displayValue.map((instance, index) => (
        <SortableChecklistInstanceRow
          key={instance.id}
          instance={instance}
          index={index}
          definitions={definitions}
          definitionsLoading={loading || seedingOptions}
          fieldName={fieldName}
          interactionLocked={isLocked}
          isSortable={reorderingEnabled && displayValue.length > 1}
          isDragSessionActive={isDraggingInstance}
          showValidationHints={showValidationHints}
          onValuesChange={handleValuesChange}
          onRequestDelete={handleRequestDelete}
          lockedFieldKeys={lockedFieldKeys}
          hiddenFieldKeys={hiddenFieldKeys}
          allowDelete={!mustCopyDataFirst}
          copyEnabled={copyEnabled}
          onCopyInstance={handleCopyInstance}
          allInstances={displayValue}
          defaultQueryParams={defaultQueryParams}
        />
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      dir={isRtl ? 'rtl' : 'ltr'}
      className={cn('w-full min-w-0 max-w-full space-y-2', className, isDraggingInstance && 'overflow-x-clip')}
    >
      <ConfirmationMessage
        isOpen={pendingDeleteId != null}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteId(null);
        }}
        title={deleteItemTitle}
        message={[
          {
            en: `Remove item ${pendingDeleteIndex >= 0 ? pendingDeleteIndex + 1 : ''}? This cannot be undone.`,
          },
          {
            fa: `حذف مورد ${pendingDeleteIndex >= 0 ? pendingDeleteIndex + 1 : ''}؟ این عمل قابل بازگشت نیست.`,
          },
        ]}
        variant="destructive"
        size="sm"
        buttons={[
          {
            label: cancelButtonLabel,
            variant: 'outline',
            action: () => setPendingDeleteId(null),
          },
          {
            label: deleteButtonLabel,
            variant: 'destructive',
            icon: 'Trash2',
            action: () => {
              if (pendingDeleteId) handleDelete(pendingDeleteId);
            },
          },
        ]}
      />
      {(label || resolvedGroupId) && (
        <div className="flex items-start justify-between gap-2">
          {label ? (
            <label
              htmlFor={fieldName}
              dir="auto"
              className={getLabelClasses({ error: Boolean(error), required, disabled: isLocked })}
            >
              {label}
            </label>
          ) : (
            <span />
          )}
          {resolvedGroupId && showTemplateRefresh ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2"
              onClick={() => void handleRefresh()}
              disabled={loading || seedingOptions}
              title="Refresh checklist and sync items"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', (loading || seedingOptions) && 'animate-spin')} />
            </Button>
          ) : null}
        </div>
      )}

      <div
        className={cn(
          KEY_VALUE_REPEATING_LIST_SHELL_CLASS,
          error || hasIncompleteRequired || (showValidationHints && !canAddAnother)
            ? KEY_VALUE_REPEATING_LIST_SHELL_ERROR_CLASS
            : undefined,
          disabled && 'opacity-90',
          isDraggingInstance && 'overflow-x-clip',
        )}
      >
        {(loading || seedingOptions) && definitions.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: Math.max(1, displayValue.length) }).map((_, index) => (
              <KeyValueInputChecklistLoadingSkeleton key={index} className="py-1" />
            ))}
          </div>
        ) : displayValue.length > 0 ? (
          reorderingEnabled ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragCancel={handleDragCancel}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
                {listBody}
              </SortableContext>
            </DndContext>
          ) : (
            listBody
          )
        ) : mustCopyDataFirst && seedingOptions ? (
          <p className={KEY_VALUE_REPEATING_EMPTY_STATE_CLASS}>{loadingOptionsLabel}</p>
        ) : (
          <KeyValueChecklistEmptyState
            variant={mustCopyDataFirst ? 'unavailable' : 'empty'}
          />
        )}

        {!isLocked && mustCopyDataFirst && hasPersistedInstances ? (
          <div className="space-y-1.5 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn('h-9 w-full gap-2', KEY_VALUE_INPUT_ADD_BUTTON_CLASS)}
              onClick={() => void handleCopyFromOptions()}
              disabled={seedingOptions || loading || definitions.length === 0}
              title={copyMissingItemsTitle}
            >
              <Copy className={cn('h-4 w-4 shrink-0', seedingOptions && 'animate-pulse')} />
              {seedingOptions ? copyingItemsLabel : copyMissingItemsLabel}
            </Button>
          </div>
        ) : null}

        {!mustCopyDataFirst ? (
          <div className="space-y-1.5 pt-1">
            <AddButtonFull
              label={resolvedAddButtonText}
              onClick={handleAdd}
              disabled={isLocked || !canAddAnother}
              className={cn(
                KEY_VALUE_INPUT_ADD_BUTTON_CLASS,
                (isLocked || !canAddAnother) && 'opacity-60',
              )}
            />
            {showValidationHints && !isLocked && !canAddAnother ? (
              <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                {resolveDisplayLabel(completeRequiredHint, language, defaultLang)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {seedError ? (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {seedError}
        </p>
      ) : null}
      {loadError ? (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {loadError}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});

ListInputChecklistGroup.displayName = 'ListInputChecklistGroup';
