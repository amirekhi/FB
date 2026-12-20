'use client';

import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import type { SerializationStrategy } from '../types/form-schema';
import {
  DEFAULT_SERIALIZATION_STRATEGY,
  normalizeSerializationStrategy,
} from '../utils/serialization-strategy-utils';
import {
  SerializationStrategyEditor,
  validateSerializationStrategy,
} from './SerializationStrategyEditor';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { MessageBox } from '@/gradian-ui/layout/message-box';

interface SerializationStrategyDialogProps {
  isOpen: boolean;
  onClose: () => void;
  strategy: SerializationStrategy | null | undefined;
  onSave: (strategy: SerializationStrategy) => void;
}

export function SerializationStrategyDialog({
  isOpen,
  onClose,
  strategy,
  onSave,
}: SerializationStrategyDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const [draft, setDraft] = useState<SerializationStrategy>(() =>
    normalizeSerializationStrategy(strategy ?? DEFAULT_SERIALIZATION_STRATEGY),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(normalizeSerializationStrategy(strategy ?? DEFAULT_SERIALIZATION_STRATEGY));
      setError(null);
    }
  }, [isOpen, strategy]);

  const handleResetDefault = () => {
    setDraft({ ...DEFAULT_SERIALIZATION_STRATEGY });
    setError(null);
  };

  const handleSave = useCallback(() => {
    const normalized = normalizeSerializationStrategy(draft);
    const validationError = validateSerializationStrategy(normalized);
    if (validationError) {
      setError(
        getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_ERR_SEQ_REQUIRED, language, defaultLang) ||
          validationError,
      );
      return;
    }
    onSave(normalized);
    onClose();
  }, [draft, defaultLang, language, onClose, onSave]);

  const title = getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_DIALOG_TITLE, language, defaultLang);
  const description = getT(
    TRANSLATION_KEYS.SCHEMA_SERIALIZATION_DIALOG_DESC,
    language,
    defaultLang,
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      showCloseButton
      closeOnOutsideClick={false}
      className="max-w-4xl w-[calc(100vw-1.5rem)] sm:w-full"
      actions={
        <div className="flex flex-col-reverse sm:flex-row gap-2 w-full sm:w-auto sm:justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={handleResetDefault}>
            {getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_RESET_DEFAULT, language, defaultLang)}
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
      <SerializationStrategyEditor value={draft} onChange={setDraft} />
    </Modal>
  );
}
