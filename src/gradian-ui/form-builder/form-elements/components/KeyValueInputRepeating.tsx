'use client';

import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { getDefaultLanguage, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { cn } from '@/lib/utils';
import { getLabelClasses } from '../utils/field-styles';
import {
  createKeyValueNotApplicableValue,
  hasKeyValueFieldRecords,
  isKeyValueNotApplicableValue,
} from '../utils/key-value-not-applicable-utils';
import { extractPickerOrIdField } from '../utils/key-value-checklist-utils';
import { KeyValueNotApplicableSwitch } from './KeyValueNotApplicableSwitch';
import { ListInput, type ListInputItem } from './ListInput';
import { ListInputChecklistGroup, type ListInputChecklistGroupHandle } from './ListInputChecklistGroup';
import type { ListInputChecklistInstance } from '../utils/list-input-checklist-utils';
import { normalizeChecklistInstances } from '../utils/list-input-checklist-utils';
import type { FormElementRef } from '../types';
import type { KeyValueInputProps } from './KeyValueInput';

function resolveReferenceEntityIdValue(raw: unknown): string | undefined {
  if (raw == null) return undefined;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed || undefined;
  }
  const fromPicker = extractPickerOrIdField(raw);
  if (fromPicker) return fromPicker;
  if (Array.isArray(raw) && raw.length > 0) {
    const first = extractPickerOrIdField(raw[0]);
    if (first) return first;
  }
  return undefined;
}

/**
 * When `isRepeating` is true, KeyValueInput delegates to list-style UIs:
 * - With `referenceEntityId` → structured checklist instances ({@link ListInputChecklistGroup})
 * - Otherwise → simple annotation list ({@link ListInput})
 */
export const KeyValueInputRepeating = forwardRef<FormElementRef, KeyValueInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      required = false,
      className,
      referenceEntityId,
      targetSchema,
      allowReorder = false,
    },
    ref,
  ) => {
    const formSchema = useDynamicFormContextStore((state) => state.formSchema);
    const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
    const dynamicContext = useMemo(() => ({ formSchema, formData }), [formSchema, formData]);
    const validationConfig =
      config?.validation && typeof config.validation === 'object' ? config.validation : {};
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const isRtl = isRTL(language);

    const resolvedReferenceEntityId = resolveReferenceEntityIdValue(
      referenceEntityId ?? validationConfig.referenceEntityId ?? config?.referenceEntityId,
    );
    const resolvedTargetSchema =
      targetSchema ?? validationConfig.targetSchema ?? config?.targetSchema ?? 'checklist-groups';

    const dynamicReferenceEntityId = useMemo(() => {
      if (!resolvedReferenceEntityId) return undefined;
      const resolved = replaceDynamicContext(resolvedReferenceEntityId, dynamicContext).trim();
      return resolved || undefined;
    }, [dynamicContext, resolvedReferenceEntityId]);

    const label = resolveDisplayLabel(config?.label, language, defaultLang);
    const placeholder =
      resolveDisplayLabel(config?.placeholder ?? config?.caption, language, defaultLang) ||
      (config as { placeholder?: string })?.placeholder;
    const addButtonText = (config as { addButtonText?: string })?.addButtonText;
    const fieldName = config?.name;
    const resolvedAllowReorder =
      allowReorder ??
      (validationConfig as { allowReorder?: boolean }).allowReorder ??
      (validationConfig as { enableReordering?: boolean }).enableReordering ??
      (config as { allowReorder?: boolean })?.allowReorder ??
      (config as { enableReordering?: boolean })?.enableReordering ??
      false;
    const showCheckbox =
      (validationConfig as { showCheckbox?: boolean }).showCheckbox ??
      (config as { showCheckbox?: boolean })?.showCheckbox ??
      false;
    const commitOnBlur =
      (validationConfig as { commitOnBlur?: boolean }).commitOnBlur ??
      (config as { commitOnBlur?: boolean })?.commitOnBlur ??
      false;
    const resolvedShowNotApplicable =
      validationConfig.showNotApplicable === true || config?.showNotApplicable === true;
    const isNotApplicable = isKeyValueNotApplicableValue(value);
    const interactionLocked = disabled || readOnly || isNotApplicable;
    const hasFieldContent = useMemo(
      () =>
        hasKeyValueFieldRecords(value, {
          isRepeating: true,
          referenceEntityId: dynamicReferenceEntityId,
        }),
      [dynamicReferenceEntityId, value],
    );

    const handleNAEnable = useCallback(() => {
      onChange?.(createKeyValueNotApplicableValue() as KeyValueInputProps['value']);
    }, [onChange]);

    const handleNADisable = useCallback(() => {
      onChange?.([]);
    }, [onChange]);

    const repeatingValue = isNotApplicable ? [] : ((Array.isArray(value) ? value : []) as ListInputItem[]);
    const repeatingChecklistValue = useMemo(
      () => (isNotApplicable ? [] : normalizeChecklistInstances(value)),
      [isNotApplicable, value],
    );
    const checklistGroupRef = useRef<ListInputChecklistGroupHandle>(null);
    const [checklistRefreshing, setChecklistRefreshing] = useState(false);

    const handleChecklistRefresh = useCallback(async () => {
      setChecklistRefreshing(true);
      try {
        const handle = checklistGroupRef.current;
        if (handle?.refreshAndSync) {
          await handle.refreshAndSync();
        }
      } finally {
        setChecklistRefreshing(false);
      }
    }, []);

    useImperativeHandle(ref, () => ({
      focus: () => undefined,
      blur: () => undefined,
      validate: () => {
        if (resolvedShowNotApplicable) {
          if (isKeyValueNotApplicableValue(value)) return true;
          return hasKeyValueFieldRecords(value, {
            isRepeating: true,
            referenceEntityId: dynamicReferenceEntityId,
          });
        }
        if (!required && !validationConfig.required) return true;
        if (Array.isArray(value)) return value.length > 0;
        return false;
      },
      reset: () => {
        if (resolvedShowNotApplicable && isNotApplicable) {
          onChange?.(createKeyValueNotApplicableValue() as KeyValueInputProps['value']);
          return;
        }
        onChange?.([]);
      },
      getValue: () => (isNotApplicable ? createKeyValueNotApplicableValue() : value),
      setValue: (newValue) => onChange?.(newValue as ListInputItem[] & ListInputChecklistInstance[]),
    }));

    const header = (label || resolvedShowNotApplicable || dynamicReferenceEntityId) ? (
      <div className="mb-1.5 flex flex-row flex-nowrap items-center justify-between gap-2">
        {label ? (
          <label className={getLabelClasses({ error: Boolean(error), required })}>{label}</label>
        ) : (
          <span />
        )}
        {(resolvedShowNotApplicable || dynamicReferenceEntityId) && (
          <div className="ms-auto flex shrink-0 flex-nowrap items-center gap-1">
            {resolvedShowNotApplicable ? (
              <KeyValueNotApplicableSwitch
                id={`na-switch-${fieldName ?? 'key-value-repeating'}`}
                checked={isNotApplicable}
                disabled={disabled}
                hasContent={hasFieldContent}
                onEnable={handleNAEnable}
                onDisable={handleNADisable}
              />
            ) : null}
            {dynamicReferenceEntityId ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => void handleChecklistRefresh()}
                disabled={interactionLocked || checklistRefreshing}
                title="Refresh checklist and sync items"
                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-slate-700 dark:hover:text-slate-200"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', checklistRefreshing && 'animate-spin')} />
              </Button>
            ) : null}
          </div>
        )}
      </div>
    ) : null;

    if (dynamicReferenceEntityId) {
      return (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className={cn('w-full min-w-0 max-w-full', className, isNotApplicable && 'opacity-50')}
          onBlur={onBlur}
          onFocus={onFocus}
        >
          {header}
          {placeholder ? (
            <p className="mb-2 text-xs text-muted-foreground" dir="auto">
              {placeholder}
            </p>
          ) : null}
          <ListInputChecklistGroup
            ref={checklistGroupRef}
            value={(repeatingChecklistValue ?? []) as unknown as ListInputChecklistInstance[]}
            onChange={(items) => onChange?.(items as unknown as KeyValueInputProps['value'])}
            placeholder={placeholder}
            addButtonText={addButtonText}
            label={resolvedShowNotApplicable || dynamicReferenceEntityId ? undefined : label}
            required={required}
            error={error}
            disabled={interactionLocked}
            readOnly={readOnly || isNotApplicable}
            config={config}
            name={fieldName}
            commitOnBlur={commitOnBlur}
            enableReordering={resolvedAllowReorder}
            allowReorder={resolvedAllowReorder}
            checklistGroupId={dynamicReferenceEntityId}
            targetSchema={resolvedTargetSchema}
            showTemplateRefresh={false}
            hiddenFieldKeys={
              Array.isArray((validationConfig as { hiddenFieldKeys?: unknown }).hiddenFieldKeys)
                ? ((validationConfig as { hiddenFieldKeys: string[] }).hiddenFieldKeys)
                : Array.isArray((config as { hiddenFieldKeys?: unknown })?.hiddenFieldKeys)
                  ? ((config as { hiddenFieldKeys: string[] }).hiddenFieldKeys)
                  : undefined
            }
            lockedFieldKeys={
              Array.isArray((validationConfig as { lockedFieldKeys?: unknown }).lockedFieldKeys)
                ? ((validationConfig as { lockedFieldKeys: string[] }).lockedFieldKeys)
                : Array.isArray((config as { lockedFieldKeys?: unknown })?.lockedFieldKeys)
                  ? ((config as { lockedFieldKeys: string[] }).lockedFieldKeys)
                  : undefined
            }
          />
        </div>
      );
    }

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className={cn('w-full min-w-0 max-w-full', className, isNotApplicable && 'opacity-50')}
        onBlur={onBlur}
        onFocus={onFocus}
      >
        {header}
        <ListInput
          value={repeatingValue}
          onChange={(items) => onChange?.(items as unknown as KeyValueInputProps['value'])}
          placeholder={placeholder}
          addButtonText={addButtonText}
          label={resolvedShowNotApplicable ? undefined : label}
          required={required}
          error={error}
          disabled={interactionLocked}
          readOnly={readOnly || isNotApplicable}
          config={config}
          name={fieldName}
          commitOnBlur={commitOnBlur}
          enableReordering={resolvedAllowReorder}
          allowReorder={resolvedAllowReorder}
          showCheckbox={showCheckbox}
        />
      </div>
    );
  },
);

KeyValueInputRepeating.displayName = 'KeyValueInputRepeating';
