'use client';

import { useState, useEffect, useMemo } from 'react';
import { TextInput, NumberInput, Label, Badge, Switch, ButtonMinimal, Select, Slider, NameInput, Textarea } from '@/gradian-ui/form-builder/form-elements';
import { Button } from '@/components/ui/button';
import { Trash2, Edit, EyeOff, Calculator, ShieldAlert } from 'lucide-react';
import { resolveActionPriorityConfig } from '@/gradian-ui/form-builder/form-elements/utils/calculate-action-priority';
import { FormulaFieldSummary } from './FormulaFieldSummary';
import { FormulaBuilderDialog } from './FormulaBuilderDialog';
import { FieldEditorProps } from '../types/builder';
import type { FormField, FormSchema } from '../types/form-schema';
import {
  ENTITY_CODE_FIELD_ROLE,
  isEntityCodeFieldName,
  normalizeEntityCodeField,
} from '../utils/builder-utils';
import { DefaultDisplayLanguageControl } from './DefaultDisplayLanguageControl';
import { FieldRoleSelector } from './FieldRoleSelector';
import { useFormComponents } from '../hooks/use-form-components';
import { cn } from '@/gradian-ui/shared/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  useIsCoveredByNestedDialog,
} from '@/components/ui/dialog';
import { FieldConfigurationPanel } from './FieldConfigurationPanel';
import { ComponentConfigEditor } from './ComponentConfigEditor';
import { FieldDefaultValueEditor } from './FieldDefaultValueEditor';
import { FieldThresholdBuilder } from './FieldThresholdBuilder';
import {
  readFieldThresholdRange,
  readFieldThresholds,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { componentSupportsDataSource, withComponentTypeDefaults } from '../utils/field-data-source-utils';
import { withAllowTranslation, withDefaultDisplayLanguage } from '../utils/default-display-language';
import { patchFieldDefaultValue, fieldHasDefaultValue, formatFieldDefaultValueForTooltip, mergeFieldUpdate, hasFieldEditorUnsavedChanges } from '../utils/field-default-value-utils';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { labelToFieldName } from '@/gradian-ui/shared/utils/text-utils';
import {
  getT,
  getDefaultLanguage,
  resolveFromTranslationsArray,
  resolveExactLocaleFromTranslationsArray,
  resolveSchemaFieldLabel,
  isTranslationArray,
  mergeTranslationSources,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { deriveSectionIdFromTitle } from '@/gradian-ui/schema-manager/utils/builder-utils';

/** Registry / API may omit key-value; treat these as already present so we do not duplicate. */
const KEY_VALUE_COMPONENT_IDS = new Set<string>([
  'key-value',
  'key-value-input',
  'keyValue',
  'keyvalueinput',
]);

const FALLBACK_KEY_VALUE_COMPONENT: {
  value: FormField['component'];
  label: string;
  description?: string;
} = {
  value: 'keyvalueinput',
  label: 'Key value input',
  description:
    'Editable key/value rows (params, headers, metadata). Uses the KeyValueInput control; config follows the key-value registry entry.',
};

export function FieldEditor({
  field,
  onUpdate,
  onDelete,
  sections,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  isIncomplete = false,
  allSchemaFields = [],
  currentSchemaId,
  listRelationCalculations,
  allowDataEntityCode = false,
  sectionColumnCount,
  viewOnly = false,
  embedded = false,
}: FieldEditorProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [formulaBuilderOpen, setFormulaBuilderOpen] = useState(false);
  const [tempField, setTempField] = useState<Partial<FormField>>(field);
  const [isNameCustom, setIsNameCustom] = useState(false);
  const { availableComponents, componentsLoading, componentsError } = useFormComponents();
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const unnamedField = getT(TRANSLATION_KEYS.FIELD_UNNAMED, language, defaultLang);
  const labelIncomplete = getT(TRANSLATION_KEYS.FIELD_LABEL_INCOMPLETE, language, defaultLang);
  const labelRequired = getT(TRANSLATION_KEYS.FIELD_LABEL_REQUIRED, language, defaultLang);
  const labelAllowNotApplicable = getT(
    TRANSLATION_KEYS.FIELD_LABEL_ALLOW_NOT_APPLICABLE,
    language,
    defaultLang,
  );
  const tooltipEdit = getT(TRANSLATION_KEYS.FIELD_TOOLTIP_EDIT, language, defaultLang);
  const tooltipDelete = getT(TRANSLATION_KEYS.FIELD_TOOLTIP_DELETE, language, defaultLang);
  const editFieldTitle = getT(TRANSLATION_KEYS.FIELD_EDIT_TITLE, language, defaultLang);
  const editFieldDesc = getT(TRANSLATION_KEYS.FIELD_DESCRIPTION_DIALOG, language, defaultLang);
  const labelFieldLabel = getT(TRANSLATION_KEYS.FIELD_LABEL_LABEL, language, defaultLang);
  const placeholderFieldLabel = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_LABEL, language, defaultLang);
  const labelFieldName = getT(TRANSLATION_KEYS.FIELD_LABEL_NAME, language, defaultLang);
  const placeholderAutoName = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_AUTO_NAME, language, defaultLang);
  const helperAutoName = getT(TRANSLATION_KEYS.FIELD_HELPER_AUTO_NAME, language, defaultLang);
  const msgValidLabelRequired = getT(TRANSLATION_KEYS.FIELD_MSG_VALID_LABEL_REQUIRED, language, defaultLang);
  const labelNewField = getT(TRANSLATION_KEYS.FIELD_LABEL_NEW_FIELD, language, defaultLang);
  const labelComponent = getT(TRANSLATION_KEYS.FIELD_LABEL_COMPONENT, language, defaultLang);
  const labelSection = getT(TRANSLATION_KEYS.FIELD_LABEL_SECTION, language, defaultLang);
  const labelPlaceholder = getT(TRANSLATION_KEYS.FIELD_LABEL_PLACEHOLDER, language, defaultLang);
  const placeholderEnterPlaceholder = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_ENTER_PLACEHOLDER, language, defaultLang);
  const labelOrder = getT(TRANSLATION_KEYS.FIELD_LABEL_ORDER, language, defaultLang);
  const placeholderOrder = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_ORDER, language, defaultLang);
  const labelDescription = getT(TRANSLATION_KEYS.FIELD_LABEL_DESCRIPTION, language, defaultLang);
  const placeholderDescription = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_DESCRIPTION, language, defaultLang);
  const labelColumnSpan = getT(TRANSLATION_KEYS.DETAIL_LABEL_COLUMN_SPAN, language, defaultLang);
  const labelDisabled = getT(TRANSLATION_KEYS.FIELD_LABEL_DISABLED, language, defaultLang);
  const labelReadonly = getT(TRANSLATION_KEYS.FIELD_LABEL_READONLY, language, defaultLang);
  const labelCanCopy = getT(TRANSLATION_KEYS.FIELD_LABEL_CAN_COPY, language, defaultLang);
  const labelInactive = getT(TRANSLATION_KEYS.LABEL_INACTIVE, language, defaultLang);
  const labelAddToReferenceMetadata = getT(TRANSLATION_KEYS.FIELD_LABEL_ADD_TO_REFERENCE_METADATA, language, defaultLang);
  const labelIsSensitive = getT(TRANSLATION_KEYS.FIELD_LABEL_IS_SENSITIVE, language, defaultLang);
  const labelIncludeInSearch = getT(TRANSLATION_KEYS.FIELD_LABEL_INCLUDE_IN_SEARCH, language, defaultLang);
  const labelAllowTranslation = getT(TRANSLATION_KEYS.FIELD_LABEL_ALLOW_TRANSLATION, language, defaultLang);
  const labelDefaultDisplayLanguage = getT(
    TRANSLATION_KEYS.FIELD_LABEL_DEFAULT_DISPLAY_LANGUAGE,
    language,
    defaultLang,
  );
  const labelAllowKanbanView = 'Allow Kanban View';
  const labelAllowQuadrantView = 'Allow Quadrant View';
  const labelHideInListView = 'Hide In List View';
  const labelHideInAD = 'Hide In AD';
  const msgLoadingComponents = getT(TRANSLATION_KEYS.FIELD_MSG_LOADING_COMPONENTS, language, defaultLang);
  const msgErrorLoadingComponents = getT(TRANSLATION_KEYS.FIELD_MSG_ERROR_LOADING_COMPONENTS, language, defaultLang);
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const buttonSaveChanges = getT(TRANSLATION_KEYS.FIELD_LABEL_SAVE_CHANGES, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const unsavedChangesTitle = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang);
  const unsavedChangesMessage = getT(TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE, language, defaultLang);
  const stayLabel = getT(TRANSLATION_KEYS.BUTTON_STAY, language, defaultLang);
  const discardLabel = getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang);

  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  useEffect(() => {
    if (!showDialog) return;
    const normalized = normalizeEntityCodeField(field, {
      allowDataEntityCode,
      fields: allSchemaFields.length > 0 ? allSchemaFields : [field],
    });
    const mergedLabel = mergeTranslationSources(normalized.translations, normalized.label);
    if (mergedLabel.length > 0) {
      normalized.translations = mergedLabel;
      normalized.label =
        resolveFromTranslationsArray(mergedLabel, 'en', defaultLang) ||
        resolveFromTranslationsArray(mergedLabel, defaultLang, 'en');
    }
    const mergedPlaceholder = mergeTranslationSources(
      normalized.placeholderTranslations,
      normalized.placeholder,
    );
    if (mergedPlaceholder.length > 0) {
      normalized.placeholderTranslations = mergedPlaceholder;
      normalized.placeholder =
        resolveFromTranslationsArray(mergedPlaceholder, 'en', defaultLang) ||
        resolveFromTranslationsArray(mergedPlaceholder, defaultLang, 'en');
    }
    setTempField(normalized);
    const englishLabel =
      resolveExactLocaleFromTranslationsArray(normalized.translations, 'en') ||
      (typeof normalized.label === 'string' ? normalized.label : '');
    const generatedName = labelToFieldName(englishLabel, 'camel');
    const nameMatchesAuto = !normalized.name || normalized.name === generatedName;
    setIsNameCustom(!nameMatchesAuto);
    // Only re-hydrate when the dialog opens or the field identity changes. Parent often
    // passes a new `field` object reference each render; depending on it would wipe edits
    // (e.g. targetSchema) when nested pickers close.
     
  }, [showDialog, field.id, allowDataEntityCode, defaultLang]);

  const roleSchemaContext = useMemo(
    () => ({
      allowDataEntityCode,
      fields: allSchemaFields.length > 0 ? allSchemaFields : [field],
    }),
    [allowDataEntityCode, allSchemaFields, field],
  );

  const componentSelectOptions = useMemo(() => {
    const list = availableComponents;
    const hasKeyValue = list.some((c) => KEY_VALUE_COMPONENT_IDS.has(c.value));
    if (hasKeyValue) return list;
    return [...list, FALLBACK_KEY_VALUE_COMPONENT].sort((a, b) => a.label.localeCompare(b.label));
  }, [availableComponents]);

  const resolvedTempLabel = useMemo(
    () => resolveSchemaFieldLabel(tempField, language, defaultLang),
    [tempField, language, defaultLang],
  );

  const resolvedFieldLabel = useMemo(
    () => resolveSchemaFieldLabel(field, language, defaultLang),
    [field, language, defaultLang],
  );

  // Check if the label is invalid (empty, whitespace only, or default "New Field" in any language)
  const isLabelInvalid =
    !resolvedTempLabel ||
    resolvedTempLabel.trim() === '' ||
    resolvedTempLabel.trim() === labelNewField;
  
  // Disable "Save" if label is invalid
  const canSave = !isLabelInvalid;

  const handleSave = () => {
    if (viewOnly || isLabelInvalid) {
      // Prevent save if label is invalid
      return;
    }
    const next: Partial<FormField> = normalizeEntityCodeField(
      mergeFieldUpdate(field, tempField),
      roleSchemaContext,
    );
    if (next.component === 'graph' && next.targetSchema) {
      delete (next as any).graphSourceSchema;
      delete (next as any).graph_source_schema;
    }
    if (next.component === 'opc-designer' && next.targetSchema) {
      delete (next as any).opcDesignerSidebarSchema;
    }
    onUpdate(next);
    setShowDialog(false);
  };

  const handleLabelChange = (value: string | Array<Record<string, string>>) => {
    if (isTranslationArray(value)) {
      const label =
        resolveFromTranslationsArray(value, defaultLang, defaultLang) || '';
      const english =
        resolveExactLocaleFromTranslationsArray(value, 'en') ||
        (label && /[A-Za-z]/.test(label) ? label : '');
      setTempField((prev) => {
        const next: Partial<FormField> = {
          ...prev,
          translations: value,
          label: label || prev.label || '',
        };
        // Keep name in sync in the same update as translations. Relying only on
        // NameInput's effect can miss Ctrl+Enter saves (dialog closes before effect runs).
        if (!isNameCustom && english) {
          next.name = labelToFieldName(english, 'camel');
        }
        return next;
      });
    } else if (typeof value === 'string') {
      setTempField((prev) => {
        const next: Partial<FormField> = { ...prev, label: value };
        if (!isNameCustom && value.trim() && /[A-Za-z]/.test(value)) {
          next.name = labelToFieldName(value, 'camel');
        }
        return next;
      });
    }
  };

  const handleNameChange = (value: string) => {
    setTempField((prev) => {
      const next = { ...prev, name: value };
      if (isEntityCodeFieldName(value)) {
        next.role = ENTITY_CODE_FIELD_ROLE;
      } else if (prev.role === ENTITY_CODE_FIELD_ROLE && isEntityCodeFieldName(prev.name)) {
        delete next.role;
      }
      return next;
    });
  };

  const labelTranslationValue = useMemo(
    () => mergeTranslationSources(tempField.translations, tempField.label),
    [tempField.translations, tempField.label],
  );

  const placeholderTranslationValue = useMemo(
    () => mergeTranslationSources(tempField.placeholderTranslations, tempField.placeholder),
    [tempField.placeholderTranslations, tempField.placeholder],
  );

  const fieldEditorFormData = useMemo(
    () => ({
      label: resolveExactLocaleFromTranslationsArray(labelTranslationValue, 'en') || resolvedTempLabel,
      translations: labelTranslationValue,
    }),
    [labelTranslationValue, resolvedTempLabel],
  );

  const fieldSupportsAllowTranslation =
    tempField.component === 'text' ||
    tempField.component === 'textarea' ||
    tempField.component === 'search-input' ||
    tempField.component === 'picker' ||
    tempField.component === 'name';

  const selectedSection = sections.find((section) => section.id === (tempField.sectionId || field.sectionId));
  const maxFieldColSpan = Math.max(
    1,
    Number(sectionColumnCount ?? selectedSection?.columns ?? 4),
  );
  const fieldColSpan = field.colSpan || 1;

  /** Select drops empty ids — derive a stable slug so newly added FA-titled sections still appear. */
  const sectionSelectOptions = useMemo(
    () =>
      [...sections]
        .map((section, index) => {
          const value =
            String(section.id ?? '').trim() ||
            deriveSectionIdFromTitle(section) ||
            `section-${index}`;
          return {
            value,
            label: getSectionTranslatedTitle(section, language, section.title || value),
            section,
          };
        })
        .sort((a, b) => (a.section.order ?? 0) - (b.section.order ?? 0))
        .map(({ value, label }) => ({ value, label })),
    [sections, language],
  );

  const resolveSectionBySelectValue = (value: string) => {
    const exact = sections.find((section) => section.id === value);
    if (exact) return exact;
    return sections.find((section) => {
      const derived =
        String(section.id ?? '').trim() ||
        deriveSectionIdFromTitle(section);
      return derived === value;
    });
  };

  const isFormulaField =
    String(tempField.component ?? '').toLowerCase().replace(/_/g, '-') === 'formula';
  const isActionPriorityField =
    String(tempField.component ?? '').toLowerCase().replace(/_/g, '-') ===
    'risk-action-priority';
  const actionPriorityMapping = useMemo(
    () => resolveActionPriorityConfig(tempField as FormField),
    [tempField],
  );
  const siblingFieldOptions = useMemo(() => {
    const options = (allSchemaFields || [])
      .filter((f) => f.name && f.name !== tempField.name)
      .map((f) => ({
        value: f.name,
        label:
          resolveSchemaFieldLabel(f, language, defaultLang) ||
          f.name,
      }));
    const ensure = (name: string) => {
      if (!name || options.some((o) => o.value === name)) return;
      options.unshift({ value: name, label: name });
    };
    ensure(actionPriorityMapping.severityField);
    ensure(actionPriorityMapping.occurrenceField);
    ensure(actionPriorityMapping.detectabilityField);
    return options;
  }, [
    allSchemaFields,
    tempField.name,
    actionPriorityMapping.severityField,
    actionPriorityMapping.occurrenceField,
    actionPriorityMapping.detectabilityField,
    language,
    defaultLang,
  ]);
  const patchActionPriorityConfig = (
    patch: Partial<NonNullable<FormField['actionPriorityConfig']>>,
  ) => {
    setTempField((prev) => ({
      ...prev,
      actionPriorityConfig: {
        ...resolveActionPriorityConfig(prev as FormField),
        ...prev.actionPriorityConfig,
        ...patch,
      },
    }));
  };

  const formulaHint = useMemo(() => {
    if (field.component !== 'formula' || !field.formula?.trim()) return null;
    const trimmed = field.formula.trim();
    return trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed;
  }, [field.component, field.formula]);

  const fieldLayoutSchema = useMemo(
    () => ({
      fields: allSchemaFields.length > 0 ? allSchemaFields : [field],
      sections,
      wizards: [] as FormSchema['wizards'],
    }),
    [allSchemaFields, field, sections],
  );

  const hasUnsavedFieldChanges = useMemo(
    () =>
      showDialog && hasFieldEditorUnsavedChanges(field, tempField, roleSchemaContext),
    [showDialog, field, tempField, roleSchemaContext],
  );

  // Nested under SchemaBuilder / SectionEditor → stack already ≥ 2. Only treat growth
  // above our settled baseline (includes this dialog) as a child covering us.
  const hasDialogAbove = useIsCoveredByNestedDialog(showDialog, formulaBuilderOpen);

  const dismissFieldEditor = () => {
    setShowDialog(false);
    setFormulaBuilderOpen(false);
    setShowDiscardConfirm(false);
  };

  /**
   * @param explicit - Cancel / Save-adjacent user actions must always run; stack guards only
   *   apply to incidental dismiss (X/overlay/escape while a child dialog is open).
   */
  const requestDismissFieldEditor = (options?: { explicit?: boolean }) => {
    const explicit = options?.explicit === true;
    if (!explicit && formulaBuilderOpen) return;
    if (!explicit && hasDialogAbove && !showDiscardConfirm) return;
    if (!viewOnly && hasUnsavedFieldChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    dismissFieldEditor();
  };

  return (
    <>
      <div
        className={cn(
          'group flex w-full items-center justify-between gap-2',
          embedded
            ? 'px-0.5 py-0.5'
            : 'rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-sm transition-colors hover:border-violet-200/80 hover:shadow-md dark:border-slate-700 dark:bg-slate-900/45 dark:hover:border-violet-800/60',
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`text-sm font-medium truncate ${isIncomplete ? 'text-amber-700' : 'text-slate-800 dark:text-slate-200'}`}>
              {resolvedFieldLabel || unnamedField}
            </span>
            {isIncomplete && (
              <Badge variant="warning" size="sm" className="text-[10px] px-1.5 py-0">
                {labelIncomplete}
              </Badge>
            )}
            <Badge variant="outline" size="sm" className="text-[10px] px-1.5 py-0">{field.component}</Badge>
            <Badge
              variant="secondary"
              size="sm"
              className="text-[10px] px-1.5 py-0 bg-cyan-50 text-cyan-800 border border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-200 dark:border-cyan-800"
              tooltip={`${labelColumnSpan}: ${fieldColSpan} / ${maxFieldColSpan}`}
            >
              {fieldColSpan}/{maxFieldColSpan} col
            </Badge>
            {fieldHasDefaultValue(field) && (
              <Badge
                variant="outline"
                size="sm"
                className="text-[10px] px-1.5 py-0 bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-200 dark:border-emerald-800"
                tooltip={formatFieldDefaultValueForTooltip(field, field.defaultValue)}
              >
                Default Value
              </Badge>
            )}
            {formulaHint && (
              <span
                className="hidden sm:inline text-[10px] text-amber-700 dark:text-amber-300 truncate max-w-[140px]"
                title={field.formula}
              >
                {formulaHint}
              </span>
            )}
            {field.role && (
              <Badge variant="default" size="sm" className="text-[10px] px-1.5 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-200">
                {field.role}
              </Badge>
            )}
            {(field.targetSchema ||
              (field.component === 'graph' && ((field as any).graphSourceSchema || (field as any).graph_source_schema)) ||
              field.component === 'opc-designer') && (
              <Badge variant="outline" size="sm" className="text-[10px] px-1.5 py-0 bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-700">
                {field.targetSchema ||
                  (field.component === 'graph'
                    ? (field as any).graphSourceSchema || (field as any).graph_source_schema
                    : '')}
              </Badge>
            )}
            {field.hideInListView && (
              <span
                className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200"
                title="Hidden in list view"
              >
                <EyeOff className="h-3 w-3" />
                <span className="hidden sm:inline">List hidden</span>
              </span>
            )}
            {field.hideInAD && (
              <span
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0 text-[10px] text-slate-700 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-200"
                title="Hidden when AD mode is on"
              >
                <EyeOff className="h-3 w-3" />
                <span className="hidden sm:inline">AD hidden</span>
              </span>
            )}
            {field.validation?.required && <Badge variant="danger" size="sm" className="text-[10px] px-1.5 py-0">{labelRequired}</Badge>}
          </div>
          <span className={`text-[10px] truncate block mt-0.5 ${isIncomplete ? 'text-amber-600' : 'text-slate-400 dark:text-slate-300'}`}>
            {field.name}
          </span>
        </div>
        <div className="flex gap-0.5 ms-2 shrink-0">
          <ButtonMinimal
            icon={Edit}
            title={tooltipEdit}
            color="violet"
            size="md"
            onClick={() => setShowDialog(true)}
          />
          {viewOnly ? null : (
          <ButtonMinimal
            icon={Trash2}
            title={tooltipDelete}
            color="red"
            size="md"
            onClick={onDelete}
          />
          )}
        </div>
      </div>

      {showDialog && (
        <Dialog
          open={showDialog}
          onOpenChange={(open) => {
            if (open) return;
            requestDismissFieldEditor();
          }}
        >
          <DialogContent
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
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4">
              <div className="space-y-4 py-3">
              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950/50',
                  'space-y-4'
                )}
              >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <TextInput
                    config={{
                      name: 'label',
                      label: labelFieldLabel,
                      type: 'text',
                      placeholder: placeholderFieldLabel
                    }}
                    value={labelTranslationValue}
                    onChange={handleLabelChange}
                    className="h-9"
                    allowTranslation
                    language={language}
                    defaultLanguage={defaultLang}
                  />
                  {isLabelInvalid && (
                    <p className="text-xs text-amber-600 mt-1.5">
                      {msgValidLabelRequired}
                    </p>
                  )}
                </div>
                <NameInput
                  config={{ 
                    name: 'field-name', 
                    label: labelFieldName,
                    placeholder: placeholderAutoName,
                  }}
                  value={tempField.name || ''}
                  onChange={handleNameChange}
                  isCustomizable
                  customMode={isNameCustom}
                  defaultCase="camel"
                  sourceValue="{{formData.label}}"
                  formData={fieldEditorFormData}
                  onCustomModeChange={setIsNameCustom}
                  customizeDisabled={false}
                  helperText={!isNameCustom ? helperAutoName : undefined}
                  className="h-9"
                />
              </div>
              </section>

              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-linear-to-br from-slate-50/90 to-white p-3 shadow-sm',
                  'dark:border-slate-700 dark:from-slate-950/80 dark:to-slate-900/60 space-y-4'
                )}
              >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-xs font-medium text-slate-700 mb-1.5 block">{labelComponent}</Label>
                  {componentsError ? (
                    <div className="space-y-1.5">
                      <Select
                        value={tempField.component || ''}
                        onValueChange={(value) => {
                          setTempField({ 
                            ...tempField, 
                            component: value as any
                          });
                        }}
                        options={componentSelectOptions.map((comp) => ({ value: comp.value, label: comp.label }))}
                        sortType="ASC"
                        disabled={true}
                      />
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {msgErrorLoadingComponents} {componentsError}
                      </p>
                    </div>
                  ) : (
                    <>
                      <Select
                        value={tempField.component || ''}
                        onValueChange={(value) => {
                          setTempField(withComponentTypeDefaults(tempField, value));
                        }}
                        options={componentSelectOptions.map((comp) => ({ value: comp.value, label: comp.label }))}
                        sortType="ASC"
                        disabled={componentsLoading}
                      />
                      {!componentsLoading && componentSelectOptions.length > 0 && tempField.component && (
                        <p className="text-xs text-slate-500 mt-1.5">
                          {componentSelectOptions.find(c => c.value === tempField.component)?.description || ''}
                        </p>
                      )}
                      {componentsLoading && (
                        <p className="text-xs text-slate-500 mt-1.5">{msgLoadingComponents}</p>
                      )}
                    </>
                  )}
                </div>
                <div>
                  <Label className="text-xs font-medium text-slate-700 mb-1.5 block">{labelSection}</Label>
                  <Select
                    value={
                      String(tempField.sectionId || field.sectionId || '').trim() ||
                      (selectedSection
                        ? deriveSectionIdFromTitle(selectedSection) || selectedSection.id
                        : '')
                    }
                    onValueChange={(value) => {
                      const nextSection = resolveSectionBySelectValue(value);
                      const nextMaxColSpan = Math.max(1, Number(nextSection?.columns || 4));
                      setTempField({
                        ...tempField,
                        sectionId: nextSection?.id?.trim() ? nextSection.id : value,
                        colSpan: Math.min(tempField.colSpan || 1, nextMaxColSpan),
                      });
                    }}
                    options={sectionSelectOptions}
                    sortAtoZ={false}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <TextInput
                    config={{
                      name: 'placeholder',
                      label: labelPlaceholder,
                      type: 'text',
                      placeholder: placeholderEnterPlaceholder
                    }}
                    value={placeholderTranslationValue}
                    onChange={(value) => {
                      if (isTranslationArray(value)) {
                        setTempField({
                          ...tempField,
                          placeholderTranslations: value,
                          placeholder:
                            resolveFromTranslationsArray(value, 'en', defaultLang) ||
                            resolveFromTranslationsArray(value, defaultLang, 'en') ||
                            '',
                        });
                      } else if (typeof value === 'string') {
                        setTempField({ ...tempField, placeholder: value });
                      }
                    }}
                    className="h-9"
                    allowTranslation
                    language={language}
                    defaultLanguage={defaultLang}
                  />
                </div>
                <div>
                  <NumberInput
                    config={{
                      name: 'order',
                      label: labelOrder,
                      type: 'number',
                      placeholder: placeholderOrder
                    }}
                    value={tempField.order ?? undefined}
                    onChange={(value) => setTempField({ ...tempField, order: value !== null && value !== undefined ? Number(value) : undefined })}
                    className="h-9"
                  />
                </div>
              </div>
              <div>
                <Textarea
                  config={{
                    name: 'description',
                    label: labelDescription,
                    placeholder: placeholderDescription
                  }}
                  value={tempField.description || ''}
                  onChange={(value) => setTempField({ ...tempField, description: value })}
                  rows={3}
                />
              </div>
              </section>

              {isFormulaField && (
                <section
                  className={cn(
                    'rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3 shadow-sm',
                    'dark:border-amber-900/50 dark:bg-amber-950/20 space-y-3',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="rounded-xl bg-white/90 p-2 shadow-sm ring-1 ring-amber-100 dark:bg-slate-950/80 dark:ring-amber-900/40">
                        <Calculator className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <Label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SECTION_TITLE, language, defaultLang)}
                        </Label>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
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
                    allSchemaFields={allSchemaFields}
                    onEdit={() => setFormulaBuilderOpen(true)}
                  />
                </section>
              )}

              {isActionPriorityField && (
                <section
                  className={cn(
                    'rounded-2xl border border-rose-200/70 bg-rose-50/40 p-3 shadow-sm',
                    'dark:border-rose-900/50 dark:bg-rose-950/20 space-y-3',
                  )}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="rounded-xl bg-white/90 p-2 shadow-sm ring-1 ring-rose-100 dark:bg-slate-950/80 dark:ring-rose-900/40">
                      <ShieldAlert className="h-4 w-4 text-rose-700 dark:text-rose-300" />
                    </div>
                    <div className="min-w-0">
                      <Label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_SECTION_TITLE,
                          language,
                          defaultLang,
                        )}
                      </Label>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_SECTION_DESC,
                          language,
                          defaultLang,
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_SEVERITY_FIELD,
                          language,
                          defaultLang,
                        )}
                      </Label>
                      <Select
                        value={actionPriorityMapping.severityField}
                        onValueChange={(value) =>
                          patchActionPriorityConfig({ severityField: value || 'severity' })
                        }
                        options={siblingFieldOptions}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_OCCURRENCE_FIELD,
                          language,
                          defaultLang,
                        )}
                      </Label>
                      <Select
                        value={actionPriorityMapping.occurrenceField}
                        onValueChange={(value) =>
                          patchActionPriorityConfig({ occurrenceField: value || 'occurrence' })
                        }
                        options={siblingFieldOptions}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_DETECTABILITY_FIELD,
                          language,
                          defaultLang,
                        )}
                      </Label>
                      <Select
                        value={actionPriorityMapping.detectabilityField}
                        onValueChange={(value) =>
                          patchActionPriorityConfig({
                            detectabilityField: value || 'detectability',
                          })
                        }
                        options={siblingFieldOptions}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {getT(
                          TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_VALUE_PROPERTY,
                          language,
                          defaultLang,
                        )}
                      </Label>
                      <TextInput
                        config={{
                          name: 'actionPriorityValueProperty',
                          label: '',
                          placeholder: 'calculationValue',
                        }}
                        value={actionPriorityMapping.valueProperty}
                        onChange={(value) =>
                          patchActionPriorityConfig({
                            valueProperty: value?.trim() || 'calculationValue',
                          })
                        }
                        className="h-9"
                      />
                    </div>
                  </div>
                </section>
              )}

              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-white/95 p-3 shadow-sm dark:border-slate-700 dark:bg-slate-950/50',
                  'space-y-4'
                )}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldRoleSelector
                    value={tempField.role}
                    onChange={(role) =>
                      setTempField((prev) => {
                        const next = { ...prev };
                        if (role === undefined) delete next.role;
                        else next.role = role;
                        return next;
                      })
                    }
                    field={{ id: tempField.id ?? field.id, name: tempField.name ?? field.name }}
                    schemaContext={roleSchemaContext}
                  />
                  <Slider
                    config={{
                      name: 'colSpan',
                      label: labelColumnSpan,
                    }}
                    value={Math.min(tempField.colSpan || 1, maxFieldColSpan)}
                    onChange={(value) => setTempField({ ...tempField, colSpan: Math.min(value, maxFieldColSpan) })}
                    min={1}
                    max={maxFieldColSpan}
                    step={1}
                  />
                </div>
              </section>

              {tempField.component && (
                <FieldConfigurationPanel
                  field={tempField}
                  componentType={tempField.component}
                  onChange={(updates) => setTempField((prev) => ({ ...prev, ...updates }))}
                />
              )}
              {tempField.component && !componentSupportsDataSource(tempField.component) && (
                <>
                  <FieldThresholdBuilder
                    thresholds={readFieldThresholds(tempField.validation as Record<string, unknown> | undefined)}
                    overallMin={readFieldThresholdRange(tempField.validation as Record<string, unknown> | undefined).min}
                    overallMax={readFieldThresholdRange(tempField.validation as Record<string, unknown> | undefined).max}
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
                  {!isActionPriorityField && (
                    <ComponentConfigEditor
                      componentType={tempField.component}
                      config={tempField.validation as Record<string, any> | undefined}
                      onChange={(newConfig) =>
                        setTempField((prev) => ({
                          ...prev,
                          validation: { ...prev.validation, ...newConfig },
                        }))
                      }
                    />
                  )}
                </>
              )}
              <FieldDefaultValueEditor
                field={tempField}
                onChange={(value) =>
                  setTempField((prev) => patchFieldDefaultValue(prev, value))
                }
              />
              <section
                className={cn(
                  'rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-900/45'
                )}
              >
                <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Display and behavior
                </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3">
                <Switch
                  config={{ name: `required-${field.id}`, label: labelRequired }}
                  checked={tempField.validation?.required || false}
                  onChange={(checked) => setTempField({ 
                    ...tempField, 
                    validation: { 
                      ...tempField.validation, 
                      required: checked 
                    } 
                  })}
                />
                {(
                  tempField.component === 'select' ||
                  tempField.component === 'picker' ||
                  tempField.component === 'popup-picker' ||
                  tempField.component === 'multi-select'
                ) && (
                  <Switch
                    config={{ name: `allowNotApplicable-${field.id}`, label: labelAllowNotApplicable }}
                    checked={
                      (tempField as { allowNotApplicable?: boolean }).allowNotApplicable === true ||
                      (tempField.validation as { allowNotApplicable?: boolean } | undefined)
                        ?.allowNotApplicable === true
                    }
                    onChange={(checked) =>
                      setTempField({
                        ...tempField,
                        allowNotApplicable: checked,
                        validation: {
                          ...tempField.validation,
                          allowNotApplicable: checked,
                        },
                      } as typeof tempField)
                    }
                  />
                )}
                <Switch
                  config={{ name: `disabled-${field.id}`, label: labelDisabled }}
                  checked={tempField.disabled || false}
                  onChange={(checked) => setTempField({ ...tempField, disabled: checked })}
                />
                <Switch
                  config={{ name: `readonly-${field.id}`, label: labelReadonly }}
                  checked={tempField.readonly || false}
                  onChange={(checked) => setTempField({ ...tempField, readonly: checked })}
                />
                <Switch
                  config={{ name: `canCopy-${field.id}`, label: labelCanCopy }}
                  checked={tempField.canCopy || false}
                  onChange={(checked) => setTempField({ ...tempField, canCopy: checked })}
                />
                <Switch
                  config={{ name: `inactive-${field.id}`, label: labelInactive }}
                  checked={tempField.inactive || false}
                  onChange={(checked) => setTempField({ ...tempField, inactive: checked })}
                />
                <Switch
                  config={{ name: `addToReferenceMetadata-${field.id}`, label: labelAddToReferenceMetadata }}
                  checked={tempField.addToReferenceMetadata || false}
                  onChange={(checked) => setTempField({ ...tempField, addToReferenceMetadata: checked })}
                />
                <Switch
                  config={{ name: `allowKanbanView-${field.id}`, label: labelAllowKanbanView }}
                  checked={tempField.allowKanbanView || false}
                  onChange={(checked) => setTempField({ ...tempField, allowKanbanView: checked })}
                />
                <Switch
                  config={{ name: `allowQuadrantView-${field.id}`, label: labelAllowQuadrantView }}
                  checked={tempField.allowQuadrantView || false}
                  onChange={(checked) => setTempField({ ...tempField, allowQuadrantView: checked })}
                />
                <Switch
                  config={{ name: `hideInListView-${field.id}`, label: labelHideInListView }}
                  checked={tempField.hideInListView || false}
                  onChange={(checked) => setTempField({ ...tempField, hideInListView: checked })}
                />
                <Switch
                  config={{ name: `hideInAD-${field.id}`, label: labelHideInAD }}
                  checked={tempField.hideInAD || false}
                  onChange={(checked) => setTempField({ ...tempField, hideInAD: checked })}
                />
                <Switch
                  config={{ name: `isSensitive-${field.id}`, label: labelIsSensitive }}
                  checked={tempField.isSensitive || false}
                  onChange={(checked) => setTempField({ ...tempField, isSensitive: checked })}
                />
                <Switch
                  config={{ name: `includeInSearch-${field.id}`, label: labelIncludeInSearch }}
                  checked={tempField.includeInSearch || false}
                  onChange={(checked) => setTempField({ ...tempField, includeInSearch: checked })}
                />
                {fieldSupportsAllowTranslation && (
                  <Switch
                    config={{ name: `allowTranslation-${field.id}`, label: labelAllowTranslation }}
                    checked={tempField.allowTranslation || false}
                    onChange={(checked) =>
                      setTempField((prev) => withAllowTranslation(prev, checked))
                    }
                  />
                )}
                {fieldSupportsAllowTranslation && tempField.allowTranslation ? (
                  <DefaultDisplayLanguageControl
                    fieldId={field.id}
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
              {viewOnly ? null : (
              <Button onClick={handleSave} disabled={!canSave} className="w-full sm:w-auto">
                <span className="hidden md:inline">{buttonSaveChanges}</span>
                <span className="md:hidden">{buttonSave}</span>
              </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmationMessage
        isOpen={showDiscardConfirm}
        onOpenChange={(open) => {
          if (!open) setShowDiscardConfirm(false);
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

      {showDialog && formulaBuilderOpen && (
        <FormulaBuilderDialog
          isOpen
          onClose={() => setFormulaBuilderOpen(false)}
          schemaId={currentSchemaId}
          listRelationCalculations={listRelationCalculations}
          formula={tempField.formula}
          formulaConfig={tempField.formulaConfig}
          validation={tempField.validation}
          fieldName={tempField.name}
          allSchemaFields={allSchemaFields}
          currentFieldId={tempField.id ?? field.id}
          fieldLayoutSchema={fieldLayoutSchema}
          onSave={(patch) => {
            if (viewOnly) {
              setFormulaBuilderOpen(false);
              return;
            }
            setTempField((prev) => ({ ...prev, ...patch }));
            setFormulaBuilderOpen(false);
          }}
        />
      )}
    </>
  );
}

