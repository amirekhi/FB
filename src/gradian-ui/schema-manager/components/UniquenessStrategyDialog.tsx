'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import type { FormSchema, UniquenessStrategy } from '../types/form-schema';
import {
  DEFAULT_UNIQUENESS_STRATEGY,
  normalizeUniquenessStrategies,
  normalizeUniquenessStrategy,
  validateUniquenessStrategies,
} from '../utils/uniqueness-strategy-utils';
import { UniquenessStrategyEditor } from './UniquenessStrategyEditor';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { MessageBox } from '@/gradian-ui/layout/message-box';

interface UniquenessStrategyDialogProps {
  isOpen: boolean;
  onClose: () => void;
  strategy: UniquenessStrategy | UniquenessStrategy[] | null | undefined;
  schema: Pick<FormSchema, 'fields'>;
  onSave: (strategies: UniquenessStrategy[]) => void;
}

function createEmptyRule(): UniquenessStrategy {
  return { ...DEFAULT_UNIQUENESS_STRATEGY, enabled: true, fields: [], scopeStrategy: [] };
}

export function UniquenessStrategyDialog({
  isOpen,
  onClose,
  strategy,
  schema,
  onSave,
}: UniquenessStrategyDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const [draft, setDraft] = useState<UniquenessStrategy[]>(() => {
    const initial = normalizeUniquenessStrategies(strategy);
    return initial.length > 0
      ? initial.map((rule) => normalizeUniquenessStrategy({ ...rule, enabled: true }))
      : [createEmptyRule()];
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const initial = normalizeUniquenessStrategies(strategy);
      setDraft(
        initial.length > 0
          ? initial.map((rule) => normalizeUniquenessStrategy({ ...rule, enabled: true }))
          : [createEmptyRule()],
      );
      setError(null);
    }
  }, [isOpen, strategy]);

  const handleResetDefault = () => {
    setDraft([createEmptyRule()]);
    setError(null);
  };

  const updateRule = (index: number, next: UniquenessStrategy) => {
    setDraft((prev) => prev.map((rule, i) => (i === index ? next : rule)));
  };

  const addRule = () => {
    setDraft((prev) => [...prev, createEmptyRule()]);
    setError(null);
  };

  const removeRule = (index: number) => {
    setDraft((prev) => {
      if (prev.length <= 1) return [createEmptyRule()];
      return prev.filter((_, i) => i !== index);
    });
    setError(null);
  };

  const handleSave = useCallback(() => {
    const normalized = draft.map((rule) =>
      normalizeUniquenessStrategy({ ...rule, enabled: true }),
    );
    const validation = validateUniquenessStrategies(normalized);
    if (validation?.error === 'fields_required') {
      setError(
        getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_ERR_FIELDS_REQUIRED, language, defaultLang).replace(
          '{n}',
          String(validation.index + 1),
        ),
      );
      return;
    }
    if (validation?.error === 'case_insensitive_subset') {
      setError(
        getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_ERR_CASE_SUBSET, language, defaultLang).replace(
          '{n}',
          String(validation.index + 1),
        ),
      );
      return;
    }
    onSave(normalized);
  }, [draft, defaultLang, language, onSave]);

  const title = getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_DIALOG_TITLE, language, defaultLang);
  const description = getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_DIALOG_DESC, language, defaultLang);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      showCloseButton
      closeOnOutsideClick={false}
      className="max-w-3xl w-[calc(100vw-1.5rem)] sm:w-full"
      actions={
        <div className="flex flex-col-reverse sm:flex-row gap-2 w-full sm:w-auto sm:justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={handleResetDefault}>
            {getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_RESET_DEFAULT, language, defaultLang)}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang)}
          </Button>
          <Button type="button" onClick={handleSave}>
            {getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang)}
          </Button>
        </div>
      }
    >
      {error && (
        <MessageBox
          message={error}
          variant="error"
          dismissible
          onDismiss={() => setError(null)}
          className="mb-4"
        />
      )}
      <div className="space-y-4">
        {draft.map((rule, index) => (
          <div
            key={`uniqueness-rule-${index}`}
            className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_RULE_LABEL, language, defaultLang).replace(
                  '{n}',
                  String(index + 1),
                )}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeRule(index)}
                disabled={draft.length <= 1}
                aria-label={getT(
                  TRANSLATION_KEYS.SCHEMA_UNIQUENESS_REMOVE_RULE,
                  language,
                  defaultLang,
                )}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <UniquenessStrategyEditor
              value={rule}
              onChange={(next) => updateRule(index, next)}
              schema={schema}
            />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addRule}>
          <Plus className="h-4 w-4 me-2" />
          {getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_ADD_RULE, language, defaultLang)}
        </Button>
      </div>
    </Modal>
  );
}
