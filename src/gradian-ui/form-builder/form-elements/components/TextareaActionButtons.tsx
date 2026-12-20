'use client';

import React from 'react';
import { cn } from '../../../shared/utils';
import { TranslationButton } from './TranslationButton';
import { TextareaAiEnhanceButton } from './TextareaAiEnhanceButton';
import { TextareaVoiceInputButton } from './TextareaVoiceInputButton';

export interface TextareaActionButtonsProps {
  allowTranslation?: boolean;
  disabled?: boolean;
  /** When true, same as native textarea `readOnly` — AI and voice actions are disabled. */
  readOnly?: boolean;
  /** When true, translation button opens the dialog in view-only ACL mode. */
  translationViewMode?: boolean;
  aiAgentId?: string;
  enableVoiceInput?: boolean;
  value?: unknown;
  onOpenTranslationDialog: () => void;
  onAiAgentClick: (e: React.MouseEvent) => void;
  onVoiceInputClick: (e: React.MouseEvent) => void;
  className?: string;
}

export const TextareaActionButtons: React.FC<TextareaActionButtonsProps> = ({
  allowTranslation = false,
  disabled = false,
  readOnly = false,
  translationViewMode = false,
  aiAgentId,
  enableVoiceInput = false,
  value,
  onOpenTranslationDialog,
  onAiAgentClick,
  onVoiceInputClick,
  className,
}) => {
  const valueText = typeof value === 'string' ? value : '';
  const isLocked = disabled || readOnly;
  const isAiEnhanceDisabled = isLocked || !valueText.trim();

  const showButtons =
    allowTranslation ||
    (Boolean(aiAgentId) && !allowTranslation) ||
    (enableVoiceInput && !allowTranslation);

  if (!showButtons) {
    return null;
  }

  return (
    <div className={cn('flex items-center justify-end gap-1', className)}>
      {allowTranslation ? (
        <TranslationButton
          onClick={onOpenTranslationDialog}
          mode={translationViewMode ? 'view' : 'edit'}
          iconClassName="h-3.5 w-3.5"
        />
      ) : null}
      {aiAgentId && !allowTranslation && (
        <TextareaAiEnhanceButton
          onClick={onAiAgentClick}
          disabled={isAiEnhanceDisabled}
        />
      )}
      {enableVoiceInput && !allowTranslation && (
        <TextareaVoiceInputButton
          onClick={onVoiceInputClick}
          disabled={isLocked}
        />
      )}
    </div>
  );
};

TextareaActionButtons.displayName = 'TextareaActionButtons';
