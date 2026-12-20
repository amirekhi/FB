'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useIsCoveredByNestedDialog,
} from '@/components/ui/dialog';
import {
  Label,
  NumberInput,
  Select,
  Slider,
  Switch,
  Textarea,
  TextInput,
} from '@/gradian-ui/form-builder/form-elements';
import { cn } from '@/lib/utils';
import type { FormField } from '../types/form-schema';
import { ComponentConfigEditor } from './ComponentConfigEditor';
import { FieldConfigurationPanel } from './FieldConfigurationPanel';
import { FieldDefaultValueEditor } from './FieldDefaultValueEditor';
import { FieldRoleSelector } from './FieldRoleSelector';
import { FieldThresholdBuilder } from './FieldThresholdBuilder';
import { FormulaBuilderDialog } from './FormulaBuilderDialog';
import { FormulaFieldSummary } from './FormulaFieldSummary';
import {
  readFieldThresholdRange,
  readFieldThresholds,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { componentSupportsDataSource, withComponentTypeDefaults } from '../utils/field-data-source-utils';
import { withAllowTranslation, withDefaultDisplayLanguage } from '../utils/default-display-language';
import { DefaultDisplayLanguageControl } from './DefaultDisplayLanguageControl';
import { patchFieldDefaultValue } from '../utils/field-default-value-utils';
import { getDefaultLanguage, getT, resolveFromTranslationsArray, isTranslationArray, recordToTranslationArray, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';

export interface KeyValueFieldEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  field: Partial<FormField>;
  componentType: string;
  componentOptions?: Array<{ value: string; label: string; description?: string }>;
  componentsLoading?: boolean;
  componentsError?: string | null;
  title?: string;
  onSave: (field: Partial<FormField>) => void;
}

export function KeyValueFieldEditorDialog({
  open,
  onOpenChange,
  field,
  componentType,
  componentOptions = [],
  componentsLoading = false,
  componentsError = null,
  title,
  onSave,
}: KeyValueFieldEditorDialogProps) {
  const [tempField, setTempField] = useState<Partial<FormField>>(field);
  const [formulaBuilderOpen, setFormulaBuilderOpen] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const editFieldTitle = title ?? getT(TRANSLATION_KEYS.FIELD_EDIT_TITLE, language, defaultLang);
  const editFieldDesc = getT(TRANSLATION_KEYS.FIELD_DESCRIPTION_DIALOG, language, defaultLang);
  const labelFieldLabel = getT(TRANSLATION_KEYS.FIELD_LABEL_LABEL, language, defaultLang);
  const placeholderFieldLabel = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_LABEL, language, defaultLang);
  const labelComponent = getT(TRANSLATION_KEYS.FIELD_LABEL_COMPONENT, language, defaultLang);
  const labelPlaceholder = getT(TRANSLATION_KEYS.FIELD_LABEL_PLACEHOLDER, language, defaultLang);
  const placeholderEnterPlaceholder = getT(
    TRANSLATION_KEYS.FIELD_PLACEHOLDER_ENTER_PLACEHOLDER,
    language,
    defaultLang,
  );
  const labelOrder = getT(TRANSLATION_KEYS.FIELD_LABEL_ORDER, language, defaultLang);
  const placeholderOrder = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_ORDER, language, defaultLang);
  const labelDescription = getT(TRANSLATION_KEYS.FIELD_LABEL_DESCRIPTION, language, defaultLang);
  const placeholderDescription = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_DESCRIPTION, language, defaultLang);
  const labelRoleColor = getT(TRANSLATION_KEYS.FIELD_LABEL_ROLE_COLOR, language, defaultLang);
  const labelColumnSpan = getT(TRANSLATION_KEYS.DETAIL_LABEL_COLUMN_SPAN, language, defaultLang);
  const labelRequired = getT(TRANSLATION_KEYS.FIELD_LABEL_REQUIRED, language, defaultLang);
  const labelDisabled = getT(TRANSLATION_KEYS.FIELD_LABEL_DISABLED, language, defaultLang);
  const labelReadonly = getT(TRANSLATION_KEYS.FIELD_LABEL_READONLY, language, defaultLang);
  const labelCanCopy = getT(TRANSLATION_KEYS.FIELD_LABEL_CAN_COPY, language, defaultLang);
  const labelInactive = getT(TRANSLATION_KEYS.LABEL_INACTIVE, language, defaultLang);
  const labelAddToReferenceMetadata = getT(
    TRANSLATION_KEYS.FIELD_LABEL_ADD_TO_REFERENCE_METADATA,
    language,
    defaultLang,
  );
  const labelIsSensitive = getT(TRANSLATION_KEYS.FIELD_LABEL_IS_SENSITIVE, language, defaultLang);
  const labelIncludeInSearch = getT(TRANSLATION_KEYS.FIELD_LABEL_INCLUDE_IN_SEARCH, language, defaultLang);
  const labelAllowTranslation = getT(TRANSLATION_KEYS.FIELD_LABEL_ALLOW_TRANSLATION, language, defaultLang);
  const labelDefaultDisplayLanguage = getT(
    TRANSLATION_KEYS.FIELD_LABEL_DEFAULT_DISPLAY_LANGUAGE,
    language,
    defaultLang,
  );
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const buttonSaveChanges = getT(TRANSLATION_KEYS.FIELD_LABEL_SAVE_CHANGES, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const unsavedChangesTitle = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang);
  const unsavedChangesMessage = getT(TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE, language, defaultLang);
  const stayLabel = getT(TRANSLATION_KEYS.BUTTON_STAY, language, defaultLang);
  const discardLabel = getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang);
  const optionDefault = getT(TRANSLATION_KEYS.FIELD_OPTION_DEFAULT, language, defaultLang);
  const optionSecondary = getT(TRANSLATION_KEYS.FIELD_OPTION_SECONDARY, language, defaultLang);
  const optionOutline = getT(TRANSLATION_KEYS.FIELD_OPTION_OUTLINE, language, defaultLang);
  const optionDestructive = getT(TRANSLATION_KEYS.FIELD_OPTION_DESTRUCTIVE, language, defaultLang);
  const optionGradient = getT(TRANSLATION_KEYS.FIELD_OPTION_GRADIENT, language, defaultLang);
  const optionSuccess = getT(TRANSLATION_KEYS.FIELD_OPTION_SUCCESS, language, defaultLang);
  const optionWarning = getT(TRANSLATION_KEYS.FIELD_OPTION_WARNING, language, defaultLang);
  const optionInfo = getT(TRANSLATION_KEYS.FIELD_OPTION_INFO, language, defaultLang);
  const optionMuted = getT(TRANSLATION_KEYS.FIELD_OPTION_MUTED, language, defaultLang);
  const msgLoadingComponents = getT(TRANSLATION_KEYS.FIELD_MSG_LOADING_COMPONENTS, language, defaultLang);
  const msgErrorLoadingComponents = getT(
    TRANSLATION_KEYS.FIELD_MSG_ERROR_LOADING_COMPONENTS,
    language,
    defaultLang,
  );

  // Only re-hydrate when the dialog opens or the edited row identity changes.
  // `field` is a new object every parent render (keyValueRowToFormField), so depending
  // on it would wipe in-progress edits (e.g. targetSchema) when PopupPicker closes.
  useEffect(() => {
    if (!open) return;
    const normalized = { ...field };
    if (isTranslationArray(normalized.label)) {
      normalized.translations = normalized.label as Array<Record<string, string>>;
      normalized.label = resolveFromTranslationsArray(normalized.translations, defaultLang, defaultLang);
    } else if (normalized.translations?.length && !normalized.label) {
      normalized.label = resolveFromTranslationsArray(normalized.translations, defaultLang, defaultLang);
    }
    setTempField(normalized);
    setFormulaBuilderOpen(false);
     
  }, [open, field.id, defaultLang]);

  const resolvedComponentType = tempField.component ?? componentType;
  const isFormulaField =
    String(resolvedComponentType ?? '').toLowerCase().replace(/_/g, '-') === 'formula';
  const fieldSupportsAllowTranslation =
    resolvedComponentType === 'text' ||
    resolvedComponentType === 'textarea' ||
    resolvedComponentType === 'search-input' ||
    resolvedComponentType === 'picker' ||
    resolvedComponentType === 'name';

  const componentSelectOptions = useMemo(
    () => componentOptions.map((comp) => ({ value: comp.value, label: comp.label })),
    [componentOptions],
  );

  const handleSave = () => {
    onSave(tempField);
    onOpenChange(false);
    setShowDiscardConfirm(false);
  };

  const hasUnsavedFieldChanges = open && JSON.stringify(tempField) !== JSON.stringify(field);

  const hasDialogAbove = useIsCoveredByNestedDialog(open, formulaBuilderOpen);

  const dismissFieldEditor = () => {
    setShowDiscardConfirm(false);
    setFormulaBuilderOpen(false);
    setTempField(field);
    onOpenChange(false);
  };

  const requestDismissFieldEditor = (options?: { explicit?: boolean }) => {
    const explicit = options?.explicit === true;
    if (!explicit && formulaBuilderOpen) return;
    if (!explicit && hasDialogAbove && !showDiscardConfirm) return;
    if (hasUnsavedFieldChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    dismissFieldEditor();
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (nextOpen) return;
          requestDismissFieldEditor();
        }}
      >
        <DialogContent
          elevated
          elevatedStack={4}
          className="flex max-h-[90vh] w-[95vw] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl border border-slate-200/90 p-0 shadow-xl dark:border-slate-700 sm:w-full"
          onInteractOutside={(e) => {
            if (hasDialogAbove) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (hasDialogAbove) {
              e.preventDefault();
              return;
            }
            e.preventDefault();
            requestDismissFieldEditor();
          }}
        >
          <DialogHeader className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 dark:border-slate-800">
            <DialogTitle className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {editFieldTitle}
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-600 dark:text-slate-400">
              {editFieldDesc}
              {field.name ? (
                <span className="mt-1 block font-mono text-xs text-slate-500 dark:text-slate-400">
                  Key: {field.name}
                </span>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            <div className="space-y-4 py-3">
              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950/50',
                  'space-y-4',
                )}
              >
                <TextInput
                  config={{
                    name: 'label',
                    label: labelFieldLabel,
                    type: 'text',
                    placeholder: placeholderFieldLabel,
                  }}
                  value={
                    tempField.translations ??
                    (isTranslationArray(tempField.label)
                      ? (tempField.label as Array<Record<string, string>>)
                      : tempField.label
                        ? recordToTranslationArray({ [defaultLang]: tempField.label })
                        : [])
                  }
                  onChange={(value) => {
                    if (isTranslationArray(value)) {
                      setTempField({
                        ...tempField,
                        translations: value,
                        label:
                          resolveFromTranslationsArray(value, defaultLang, defaultLang) || tempField.label || '',
                      });
                    } else if (typeof value === 'string') {
                      setTempField({ ...tempField, label: value });
                    }
                  }}
                  className="h-9"
                  allowTranslation
                  language={language}
                  defaultLanguage={defaultLang}
                />
              </section>

              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-linear-to-br from-slate-50/90 to-white p-3 shadow-sm',
                  'dark:border-slate-700 dark:from-slate-950/80 dark:to-slate-900/60 space-y-4',
                )}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="mb-1.5 block text-xs font-medium text-slate-700">{labelComponent}</Label>
                    {componentsError ? (
                      <div className="space-y-1.5">
                        <Select
                          value={resolvedComponentType || ''}
                          onValueChange={(value) =>
                            setTempField(withComponentTypeDefaults(tempField, value))
                          }
                          options={componentSelectOptions}
                          sortType="ASC"
                          disabled
                        />
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {msgErrorLoadingComponents} {componentsError}
                        </p>
                      </div>
                    ) : (
                      <>
                        <Select
                          value={resolvedComponentType || ''}
                          onValueChange={(value) =>
                            setTempField(withComponentTypeDefaults(tempField, value))
                          }
                          options={componentSelectOptions}
                          sortType="ASC"
                          enableSearch
                          disabled={componentsLoading}
                          allowClear={false}
                        />
                        {!componentsLoading && componentSelectOptions.length > 0 && resolvedComponentType && (
                          <p className="mt-1.5 text-xs text-slate-500">
                            {componentOptions.find((c) => c.value === resolvedComponentType)?.description || ''}
                          </p>
                        )}
                        {componentsLoading && (
                          <p className="mt-1.5 text-xs text-slate-500">{msgLoadingComponents}</p>
                        )}
                      </>
                    )}
                  </div>
                  <NumberInput
                    config={{
                      name: 'order',
                      label: labelOrder,
                      type: 'number',
                      placeholder: placeholderOrder,
                    }}
                    value={tempField.order ?? undefined}
                    onChange={(value) =>
                      setTempField({
                        ...tempField,
                        order: value !== null && value !== undefined ? Number(value) : undefined,
                      })
                    }
                    className="h-9"
                  />
                </div>
                <TextInput
                  config={{
                    name: 'placeholder',
                    label: labelPlaceholder,
                    type: 'text',
                    placeholder: placeholderEnterPlaceholder,
                  }}
                  value={tempField.placeholder || ''}
                  onChange={(value) => setTempField({ ...tempField, placeholder: value })}
                  className="h-9"
                />
                <Textarea
                  config={{
                    name: 'description',
                    label: labelDescription,
                    placeholder: placeholderDescription,
                  }}
                  value={tempField.description || ''}
                  onChange={(value) => setTempField({ ...tempField, description: value })}
                  rows={3}
                />
              </section>

              {isFormulaField && (
                <section
                  className={cn(
                    'space-y-3 rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3 shadow-sm',
                    'dark:border-amber-900/50 dark:bg-amber-950/20',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2">
                      <div className="rounded-xl bg-white/90 p-2 shadow-sm ring-1 ring-amber-100 dark:bg-slate-950/80 dark:ring-amber-900/40">
                        <Calculator className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <Label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SECTION_TITLE, language, defaultLang)}
                        </Label>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SECTION_DESC, language, defaultLang)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      className="shrink-0 gap-1.5"
                      onClick={() => setFormulaBuilderOpen(true)}
                    >
                      <Calculator className="h-4 w-4" />
                      {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_OPEN_BUILDER, language, defaultLang)}
                    </Button>
                  </div>
                  <FormulaFieldSummary
                    formula={tempField.formula}
                    formulaConfig={tempField.formulaConfig}
                    fieldName={tempField.name}
                    allSchemaFields={[]}
                    onEdit={() => setFormulaBuilderOpen(true)}
                  />
                </section>
              )}

              {resolvedComponentType && componentSupportsDataSource(resolvedComponentType) && (
                <FieldConfigurationPanel
                  field={tempField}
                  componentType={resolvedComponentType}
                  onChange={(updates) => setTempField((prev) => ({ ...prev, ...updates }))}
                />
              )}
              {resolvedComponentType && !componentSupportsDataSource(resolvedComponentType) && (
                <>
                  <FieldThresholdBuilder
                    thresholds={readFieldThresholds(tempField.validation as Record<string, unknown> | undefined)}
                    overallMin={
                      readFieldThresholdRange(tempField.validation as Record<string, unknown> | undefined).min
                    }
                    overallMax={
                      readFieldThresholdRange(tempField.validation as Record<string, unknown> | undefined).max
                    }
                    onOverallRangeChange={(range) =>
                      setTempField((prev) => ({
                        ...prev,
                        validation: { ...prev.validation, thresholdRange: range },
                      }))
                    }
                    onChange={(next) =>
                      setTempField((prev) => ({
                        ...prev,
                        validation: {
                          ...prev.validation,
                          thresholds: next.length > 0 ? next : undefined,
                        },
                      }))
                    }
                  />
                  <ComponentConfigEditor
                    componentType={resolvedComponentType}
                    config={tempField.validation as Record<string, any> | undefined}
                    onChange={(newConfig) =>
                      setTempField((prev) => ({
                        ...prev,
                        validation: { ...prev.validation, ...newConfig },
                      }))
                    }
                  />
                </>
              )}

              <FieldDefaultValueEditor
                field={tempField}
                onChange={(value) => setTempField((prev) => patchFieldDefaultValue(prev, value))}
              />

              <section
                className={cn(
                  'space-y-4 rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950/50',
                )}
              >
                <div className="grid grid-cols-2 gap-4">
                  <FieldRoleSelector
                    value={tempField.role}
                    onChange={(role) => setTempField({ ...tempField, role })}
                    field={{ id: tempField.id ?? 'kv-field', name: tempField.name ?? 'field' }}
                  />
                  <div>
                    <Label className="mb-1.5 block text-xs font-medium text-slate-700">{labelRoleColor}</Label>
                    <Select
                      value={tempField.roleColor || ''}
                      onValueChange={(value) =>
                        setTempField({ ...tempField, roleColor: value ? (value as any) : undefined })
                      }
                      options={[
                        { value: '', label: optionDefault },
                        { value: 'default', label: optionDefault },
                        { value: 'secondary', label: optionSecondary },
                        { value: 'outline', label: optionOutline },
                        { value: 'destructive', label: optionDestructive },
                        { value: 'gradient', label: optionGradient },
                        { value: 'success', label: optionSuccess },
                        { value: 'warning', label: optionWarning },
                        { value: 'info', label: optionInfo },
                        { value: 'muted', label: optionMuted },
                      ]}
                    />
                  </div>
                </div>
                <Slider
                  config={{
                    name: 'colSpan',
                    label: labelColumnSpan,
                  }}
                  value={tempField.colSpan || 1}
                  onChange={(value) => setTempField({ ...tempField, colSpan: value })}
                  min={1}
                  max={4}
                  step={1}
                />
              </section>

              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/45',
                )}
              >
                <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Display and behavior
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3">
                  <Switch
                    config={{ name: `required-${tempField.id}`, label: labelRequired }}
                    checked={tempField.validation?.required || false}
                    onChange={(checked) =>
                      setTempField({
                        ...tempField,
                        validation: { ...tempField.validation, required: checked },
                      })
                    }
                  />
                  <Switch
                    config={{ name: `disabled-${tempField.id}`, label: labelDisabled }}
                    checked={tempField.disabled || false}
                    onChange={(checked) => setTempField({ ...tempField, disabled: checked })}
                  />
                  <Switch
                    config={{ name: `readonly-${tempField.id}`, label: labelReadonly }}
                    checked={tempField.readonly || false}
                    onChange={(checked) => setTempField({ ...tempField, readonly: checked })}
                  />
                  <Switch
                    config={{ name: `canCopy-${tempField.id}`, label: labelCanCopy }}
                    checked={tempField.canCopy || false}
                    onChange={(checked) => setTempField({ ...tempField, canCopy: checked })}
                  />
                  <Switch
                    config={{ name: `inactive-${tempField.id}`, label: labelInactive }}
                    checked={tempField.inactive || false}
                    onChange={(checked) => setTempField({ ...tempField, inactive: checked })}
                  />
                  <Switch
                    config={{ name: `addToReferenceMetadata-${tempField.id}`, label: labelAddToReferenceMetadata }}
                    checked={tempField.addToReferenceMetadata || false}
                    onChange={(checked) => setTempField({ ...tempField, addToReferenceMetadata: checked })}
                  />
                  <Switch
                    config={{ name: `allowKanbanView-${tempField.id}`, label: 'Allow Kanban View' }}
                    checked={tempField.allowKanbanView || false}
                    onChange={(checked) => setTempField({ ...tempField, allowKanbanView: checked })}
                  />
                  <Switch
                    config={{ name: `allowQuadrantView-${tempField.id}`, label: 'Allow Quadrant View' }}
                    checked={tempField.allowQuadrantView || false}
                    onChange={(checked) => setTempField({ ...tempField, allowQuadrantView: checked })}
                  />
                  <Switch
                    config={{ name: `hideInListView-${tempField.id}`, label: 'Hide In List View' }}
                    checked={tempField.hideInListView || false}
                    onChange={(checked) => setTempField({ ...tempField, hideInListView: checked })}
                  />
                  <Switch
                    config={{ name: `hideInAD-${tempField.id}`, label: 'Hide In AD' }}
                    checked={tempField.hideInAD || false}
                    onChange={(checked) => setTempField({ ...tempField, hideInAD: checked })}
                  />
                  <Switch
                    config={{ name: `isSensitive-${tempField.id}`, label: labelIsSensitive }}
                    checked={tempField.isSensitive || false}
                    onChange={(checked) => setTempField({ ...tempField, isSensitive: checked })}
                  />
                  <Switch
                    config={{ name: `includeInSearch-${tempField.id}`, label: labelIncludeInSearch }}
                    checked={tempField.includeInSearch || false}
                    onChange={(checked) => setTempField({ ...tempField, includeInSearch: checked })}
                  />
                  {fieldSupportsAllowTranslation && (
                    <Switch
                      config={{ name: `allowTranslation-${tempField.id}`, label: labelAllowTranslation }}
                      checked={tempField.allowTranslation || false}
                      onChange={(checked) =>
                        setTempField((prev) => withAllowTranslation(prev, checked))
                      }
                    />
                  )}
                  {fieldSupportsAllowTranslation && tempField.allowTranslation ? (
                    <DefaultDisplayLanguageControl
                      fieldId={String(tempField.id ?? 'key-value-field')}
                      label={labelDefaultDisplayLanguage}
                      value={
                        typeof tempField.validation?.defaultDisplayLanguage === 'string'
                          ? tempField.validation.defaultDisplayLanguage
                          : ''
                      }
                      onChange={(code) =>
                        setTempField((prev) => withDefaultDisplayLanguage(prev, code))
                      }
                    />
                  ) : null}
                </div>
              </section>
            </div>
          </div>

          <DialogFooter className="shrink-0 flex-col gap-2 border-t border-slate-100 px-4 pb-4 pt-3 dark:border-slate-800 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => requestDismissFieldEditor({ explicit: true })}
              className="w-full sm:w-auto"
            >
              {buttonCancel}
            </Button>
            <Button onClick={handleSave} className="w-full sm:w-auto">
              <span className="hidden md:inline">{buttonSaveChanges}</span>
              <span className="md:hidden">{buttonSave}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationMessage
        isOpen={showDiscardConfirm}
        onOpenChange={(openState) => {
          if (!openState) setShowDiscardConfirm(false);
        }}
        title={unsavedChangesTitle}
        message={unsavedChangesMessage}
        variant="warning"
        elevated
        elevatedStack={4}
        buttons={[
          {
            label: stayLabel,
            variant: 'outline',
            action: () => setShowDiscardConfirm(false),
          },
          {
            label: discardLabel,
            variant: 'destructive',
            action: dismissFieldEditor,
          },
        ]}
      />

      {open && formulaBuilderOpen && (
        <FormulaBuilderDialog
          isOpen
          onClose={() => setFormulaBuilderOpen(false)}
          formula={tempField.formula}
          formulaConfig={tempField.formulaConfig}
          validation={tempField.validation}
          fieldName={tempField.name}
          allSchemaFields={[]}
          currentFieldId={tempField.id}
          onSave={(patch) => {
            setTempField((prev) => ({ ...prev, ...patch }));
            setFormulaBuilderOpen(false);
          }}
        />
      )}
    </>
  );
}
