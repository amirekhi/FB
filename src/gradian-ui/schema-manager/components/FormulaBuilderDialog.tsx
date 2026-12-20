'use client';

import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import type { FormField, FormSchema } from '../types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { FormulaEditor, type FormulaEditorPatch } from './FormulaEditor';
import {
  parseFormulaString,
  validateFormulaSegments,
} from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface FormulaBuilderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  schemaId?: string;
  listRelationCalculations?: RelationCalculationSpec[];
  formula?: string;
  formulaConfig?: FormField['formulaConfig'];
  validation?: FormField['validation'];
  fieldName?: string;
  allSchemaFields: FormField[];
  currentFieldId?: string;
  fieldLayoutSchema?: Pick<FormSchema, 'fields' | 'sections' | 'wizards'>;
  onSave: (patch: FormulaEditorPatch) => void;
}

export function FormulaBuilderDialog({
  isOpen,
  onClose,
  schemaId,
  listRelationCalculations,
  formula,
  formulaConfig,
  validation,
  fieldName,
  allSchemaFields,
  currentFieldId,
  fieldLayoutSchema,
  onSave,
}: FormulaBuilderDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const [draft, setDraft] = useState<FormulaEditorPatch>({
    formula: formula ?? '',
    formulaConfig,
    validation,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft({ formula: formula ?? '', formulaConfig, validation });
      setError(null);
    }
  }, [isOpen, formula, formulaConfig, validation]);

  const handleSave = useCallback(() => {
    const items = parseFormulaString(draft.formula ?? '');
    const validationError = validateFormulaSegments(items, { currentFieldName: fieldName });
    if (validationError) {
      setError(validationError);
      return;
    }
    onSave(draft);
    onClose();
  }, [draft, fieldName, onClose, onSave]);

  const title = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DIALOG_TITLE, language, defaultLang);
  const description = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DIALOG_DESC, language, defaultLang);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      fillBodyHeight
      showCloseButton={false}
      hideCloseButton
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {error && (
          <div className="mb-4 shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <FormulaEditor
            formula={draft.formula}
            formulaConfig={draft.formulaConfig}
            validation={draft.validation}
            fieldName={fieldName}
            allSchemaFields={allSchemaFields}
            currentFieldId={currentFieldId}
            schemaId={schemaId}
            listRelationCalculations={listRelationCalculations}
            fieldLayoutSchema={fieldLayoutSchema}
            onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
          />
        </div>
        <div className="mt-4 flex shrink-0 justify-end gap-2 border-t border-slate-200 px-1 pt-3 dark:border-slate-700 sm:px-0">
          <Button type="button" variant="outline" onClick={onClose}>
            {getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang)}
          </Button>
          <Button type="button" onClick={handleSave}>
            {getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang)}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
