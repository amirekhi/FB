'use client';

import { useState, useEffect } from 'react';
// Button import for DialogFooter buttons
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextInput, NameInput, NumberInput, Switch, Select, ButtonMinimal } from '@/gradian-ui/form-builder/form-elements';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Edit, Trash2 } from 'lucide-react';
import { FormField, FormSection } from '../types/form-schema';
import { FIELD_TYPES } from '../constants';
import { FieldRoleSelector } from './FieldRoleSelector';
import {
  getDefaultLanguage,
  getT,
  resolveFromTranslationsArray,
  isTranslationArray,
  mergeTranslationSources,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';

interface FieldEditorContentProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
  onDelete: () => void;
  sections: FormSection[];
  allSchemaFields?: FormField[];
  allowDataEntityCode?: boolean;
}

export function FieldEditorContent({
  field,
  onUpdate,
  onDelete,
  sections,
  allSchemaFields,
  allowDataEntityCode,
}: FieldEditorContentProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [tempField, setTempField] = useState(field);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const unnamedField = getT(TRANSLATION_KEYS.FIELD_UNNAMED, language, defaultLang);
  const labelInactive = getT(TRANSLATION_KEYS.LABEL_INACTIVE, language, defaultLang);
  const tooltipEdit = getT(TRANSLATION_KEYS.FIELD_TOOLTIP_EDIT, language, defaultLang);
  const tooltipDelete = getT(TRANSLATION_KEYS.FIELD_TOOLTIP_DELETE, language, defaultLang);
  const editFieldTitle = getT(TRANSLATION_KEYS.FIELD_EDIT_TITLE, language, defaultLang);
  const editFieldDesc = getT(TRANSLATION_KEYS.FIELD_DESCRIPTION_DIALOG, language, defaultLang);
  const labelFieldLabel = getT(TRANSLATION_KEYS.FIELD_LABEL_LABEL, language, defaultLang);
  const placeholderFieldLabel = getT(TRANSLATION_KEYS.FIELD_PLACEHOLDER_LABEL, language, defaultLang);
  const labelFieldName = getT(TRANSLATION_KEYS.FIELD_LABEL_NAME, language, defaultLang);
  const labelComponent = getT(TRANSLATION_KEYS.FIELD_LABEL_COMPONENT, language, defaultLang);
  const labelSection = getT(TRANSLATION_KEYS.FIELD_LABEL_SECTION, language, defaultLang);
  const labelPlaceholder = getT(TRANSLATION_KEYS.FIELD_LABEL_PLACEHOLDER, language, defaultLang);
  const labelRole = getT(TRANSLATION_KEYS.FIELD_LABEL_ROLE, language, defaultLang);
  const labelRoleColor = getT(TRANSLATION_KEYS.FIELD_LABEL_ROLE_COLOR, language, defaultLang);
  const buttonSaveChanges = getT(TRANSLATION_KEYS.FIELD_LABEL_SAVE_CHANGES, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const unsavedChangesTitle = getT(TRANSLATION_KEYS.TITLE_UNSAVED_CHANGES, language, defaultLang);
  const unsavedChangesMessage = getT(TRANSLATION_KEYS.MESSAGE_UNSAVED_CHANGES_LEAVE, language, defaultLang);
  const stayLabel = getT(TRANSLATION_KEYS.BUTTON_STAY, language, defaultLang);
  const discardLabel = getT(TRANSLATION_KEYS.BUTTON_DISCARD, language, defaultLang);
  const labelAddToReferenceMetadata = getT(TRANSLATION_KEYS.FIELD_LABEL_ADD_TO_REFERENCE_METADATA, language, defaultLang);
  const labelAllowKanbanView = 'Allow Kanban View';
  const labelAllowQuadrantView = 'Allow Quadrant View';
  const labelHideInListView = 'Hide In List View';
  const labelHideInAD = 'Hide In AD';
  const labelColumnSpan = getT(TRANSLATION_KEYS.DETAIL_LABEL_COLUMN_SPAN, language, defaultLang);
  const labelOrder = getT(TRANSLATION_KEYS.FIELD_LABEL_ORDER, language, defaultLang);
  const labelRequired = getT(TRANSLATION_KEYS.FIELD_LABEL_REQUIRED, language, defaultLang);
  const labelAllowNotApplicable = getT(
    TRANSLATION_KEYS.FIELD_LABEL_ALLOW_NOT_APPLICABLE,
    language,
    defaultLang,
  );
  const labelDisabled = getT(TRANSLATION_KEYS.FIELD_LABEL_DISABLED, language, defaultLang);
  const labelReadonly = getT(TRANSLATION_KEYS.FIELD_LABEL_READONLY, language, defaultLang);
  const labelCanCopy = getT(TRANSLATION_KEYS.FIELD_LABEL_CAN_COPY, language, defaultLang);
  const labelIncludeInSearch = getT(TRANSLATION_KEYS.FIELD_LABEL_INCLUDE_IN_SEARCH, language, defaultLang);
  const optionDefault = getT(TRANSLATION_KEYS.FIELD_OPTION_DEFAULT, language, defaultLang);
  const optionSecondary = getT(TRANSLATION_KEYS.FIELD_OPTION_SECONDARY, language, defaultLang);
  const optionOutline = getT(TRANSLATION_KEYS.FIELD_OPTION_OUTLINE, language, defaultLang);
  const optionDestructive = getT(TRANSLATION_KEYS.FIELD_OPTION_DESTRUCTIVE, language, defaultLang);
  const optionGradient = getT(TRANSLATION_KEYS.FIELD_OPTION_GRADIENT, language, defaultLang);
  const optionSuccess = getT(TRANSLATION_KEYS.FIELD_OPTION_SUCCESS, language, defaultLang);
  const optionWarning = getT(TRANSLATION_KEYS.FIELD_OPTION_WARNING, language, defaultLang);
  const optionInfo = getT(TRANSLATION_KEYS.FIELD_OPTION_INFO, language, defaultLang);
  const optionMuted = getT(TRANSLATION_KEYS.FIELD_OPTION_MUTED, language, defaultLang);

  useEffect(() => {
    setTempField(field);
  }, [field]);

  const handleSave = () => {
    onUpdate(tempField);
    setShowDialog(false);
    setShowDiscardConfirm(false);
  };

  const hasUnsavedFieldChanges =
    showDialog && JSON.stringify(tempField) !== JSON.stringify(field);

  const dismissFieldEditor = () => {
    setShowDialog(false);
    setShowDiscardConfirm(false);
    setTempField(field);
  };

  const requestDismissFieldEditor = () => {
    if (hasUnsavedFieldChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    dismissFieldEditor();
  };

  return (
    <>
      <Card className={`w-full border hover:shadow-sm transition-all duration-200 ${
        field.inactive 
          ? 'border-slate-300 bg-slate-50 opacity-60' 
          : 'border-slate-200'
      }`}>
        <div className="w-full flex items-center justify-between p-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`text-sm font-medium truncate ${
                field.inactive ? 'text-slate-500' : 'text-slate-800'
              }`}>
                {resolveDisplayLabel(field.label) || unnamedField}
              </span>
              {field.inactive && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-slate-300 text-slate-600">
                  {labelInactive}
                </Badge>
              )}
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">{field.component}</Badge>
              {field.role && (
                <Badge variant="default" className="text-[10px] px-1.5 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-200">
                  {field.role}
                </Badge>
              )}
              {(field.targetSchema ||
                (field.component === 'graph' && ((field as any).graphSourceSchema || (field as any).graph_source_schema)) ||
                field.component === 'opc-designer') && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-blue-50 text-blue-700 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-700">
                  {field.targetSchema ||
                    (field.component === 'graph'
                      ? (field as any).graphSourceSchema || (field as any).graph_source_schema
                      : '')}
                </Badge>
              )}
              {field.validation?.required && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Required</Badge>}
            </div>
            <span className={`text-[10px] truncate block mt-0.5 ${
              field.inactive ? 'text-slate-400' : 'text-slate-400'
            }`}>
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
            <ButtonMinimal
              icon={Trash2}
              title={tooltipDelete}
              color="red"
              size="md"
              onClick={onDelete}
            />
          </div>
        </div>
      </Card>

      {/* Field Edit Dialog */}
      <Dialog
        open={showDialog}
        onOpenChange={(open) => {
          if (open) return;
          requestDismissFieldEditor();
        }}
      >
        <DialogContent
          className="w-full h-full lg:max-w-4xl lg:max-h-[90vh] overflow-y-auto"
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            requestDismissFieldEditor();
          }}
        >
          <DialogHeader>
            <DialogTitle>{editFieldTitle}</DialogTitle>
            <DialogDescription>
              {editFieldDesc}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextInput
                config={{ name: 'field-label', label: labelFieldLabel, placeholder: placeholderFieldLabel }}
                value={mergeTranslationSources(tempField.translations, tempField.label)}
                onChange={(value) => {
                  if (isTranslationArray(value)) {
                    setTempField({
                      ...tempField,
                      translations: value,
                      label:
                        resolveFromTranslationsArray(value, 'en', defaultLang) ||
                        resolveFromTranslationsArray(value, defaultLang, 'en') ||
                        tempField.label ||
                        '',
                    });
                  } else if (typeof value === 'string') {
                    setTempField({ ...tempField, label: value });
                  }
                }}
                allowTranslation
                language={language}
                defaultLanguage={defaultLang}
              />
              <NameInput
                config={{ name: 'field-name', label: labelFieldName, placeholder: placeholderFieldLabel }}
                value={tempField.name || ''}
                onChange={(value) => setTempField({ ...tempField, name: value })}
                isCustomizable={false}
              />
            </div>
            <Select
              config={{ name: 'field-component', label: labelComponent }}
              value={tempField.component}
              onValueChange={(value) => setTempField({ ...tempField, component: value as any })}
              options={[...FIELD_TYPES]}
              sortType="ASC"
            />
            <Select
              config={{ name: 'field-section', label: labelSection }}
              value={tempField.sectionId}
              onValueChange={(value) => setTempField({ ...tempField, sectionId: value })}
              options={sections.map((s) => ({ value: s.id, label: s.title }))}
            />
            <TextInput
              config={{ name: 'field-placeholder', label: labelPlaceholder }}
              value={mergeTranslationSources(tempField.placeholderTranslations, tempField.placeholder)}
              onChange={(value) => {
                if (isTranslationArray(value)) {
                  setTempField({
                    ...tempField,
                    placeholderTranslations: value,
                    placeholder:
                      resolveFromTranslationsArray(value, 'en', defaultLang) ||
                      resolveFromTranslationsArray(value, defaultLang, 'en') ||
                      tempField.placeholder ||
                      '',
                  });
                } else if (typeof value === 'string') {
                  setTempField({ ...tempField, placeholder: value });
                }
              }}
              allowTranslation
              language={language}
              defaultLanguage={defaultLang}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FieldRoleSelector
                value={tempField.role}
                onChange={(role) => setTempField({ ...tempField, role })}
                field={{ id: tempField.id, name: tempField.name }}
                allowDataEntityCode={allowDataEntityCode}
                allSchemaFields={allSchemaFields}
                label={labelRole}
                config={{ name: 'field-role' }}
              />
              <Select
                config={{ name: 'field-role-color', label: labelRoleColor, placeholder: placeholderFieldLabel }}
                value={tempField.roleColor || ''}
                onValueChange={(value) => setTempField({ ...tempField, roleColor: value ? (value as any) : undefined })}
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <NumberInput
                config={{ name: 'field-col-span', label: labelColumnSpan }}
                value={tempField.colSpan ?? 1}
                onChange={(value) => setTempField({ ...tempField, colSpan: value === '' ? 1 : Number(value) || 1 })}
                min={1}
                max={4}
              />
              <NumberInput
                config={{ name: 'field-order', label: labelOrder }}
                value={tempField.order ?? 1}
                onChange={(value) => setTempField({ ...tempField, order: value === '' ? 1 : Number(value) || 1 })}
                min={1}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Switch
                config={{ name: `required-${field.id}`, label: labelRequired }}
                value={tempField.validation?.required || false}
                onChange={(checked: boolean) => setTempField({ 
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
                  value={
                    (tempField as { allowNotApplicable?: boolean }).allowNotApplicable === true ||
                    (tempField.validation as { allowNotApplicable?: boolean } | undefined)
                      ?.allowNotApplicable === true
                  }
                  onChange={(checked: boolean) =>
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
                value={tempField.disabled || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, disabled: checked })}
              />
              <Switch
                config={{ name: `readonly-${field.id}`, label: labelReadonly }}
                value={tempField.readonly || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, readonly: checked })}
              />
              <Switch
                config={{ name: `can-copy-${field.id}`, label: labelCanCopy }}
                value={tempField.canCopy || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, canCopy: checked })}
              />
              <Switch
                config={{ name: `addToReferenceMetadata-${field.id}`, label: labelAddToReferenceMetadata }}
                value={tempField.addToReferenceMetadata || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, addToReferenceMetadata: checked })}
              />
              <Switch
                config={{ name: `allowKanbanView-${field.id}`, label: labelAllowKanbanView }}
                value={tempField.allowKanbanView || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, allowKanbanView: checked })}
              />
              <Switch
                config={{ name: `allowQuadrantView-${field.id}`, label: labelAllowQuadrantView }}
                value={tempField.allowQuadrantView || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, allowQuadrantView: checked })}
              />
              <Switch
                config={{ name: `hideInListView-${field.id}`, label: labelHideInListView }}
                value={tempField.hideInListView || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, hideInListView: checked })}
              />
              <Switch
                config={{ name: `hideInAD-${field.id}`, label: labelHideInAD }}
                value={tempField.hideInAD || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, hideInAD: checked })}
              />
              <Switch
                config={{ name: `includeInSearch-${field.id}`, label: labelIncludeInSearch }}
                value={tempField.includeInSearch || false}
                onChange={(checked: boolean) => setTempField({ ...tempField, includeInSearch: checked })}
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => requestDismissFieldEditor()} className="w-full sm:w-auto text-xs">
              {buttonCancel}
            </Button>
            <Button onClick={handleSave} className="w-full sm:w-auto text-xs">
              <span className="hidden md:inline">{buttonSaveChanges}</span>
              <span className="md:hidden">{buttonSave}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
    </>
  );
}

