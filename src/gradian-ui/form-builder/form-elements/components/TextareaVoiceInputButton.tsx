'use client';

import React from 'react';
import { Mic } from 'lucide-react';
import { TextareaFloatingActionButton } from './TextareaFloatingActionButton';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface TextareaVoiceInputButtonProps {
  onClick: (e: React.MouseEvent) => void;
  disabled?: boolean;
}

export const TextareaVoiceInputButton: React.FC<TextareaVoiceInputButtonProps> = ({
  onClick,
  disabled = false,
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const title = getT(TRANSLATION_KEYS.CHAT_VOICE_INPUT, language, defaultLang);

  return (
    <TextareaFloatingActionButton
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      <Mic className="h-4 w-4" />
    </TextareaFloatingActionButton>
  );
};

TextareaVoiceInputButton.displayName = 'TextareaVoiceInputButton';

TextareaVoiceInputButton.displayName = 'TextareaVoiceInputButton';
