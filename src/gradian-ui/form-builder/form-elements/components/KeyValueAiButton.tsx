'use client';

import { Button } from '@/components/ui/button';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export type KeyValueAiButtonProps = {
  disabled?: boolean;
  onClick: () => void;
  className?: string;
};

export function KeyValueAiButton({ disabled, onClick, className }: KeyValueAiButtonProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const title = getT(TRANSLATION_KEYS.KEY_VALUE_AI_BUTTON, language, defaultLang);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={cn('shrink-0 gap-1.5', className)}
    >
      <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
      <span className="hidden sm:inline">{title}</span>
    </Button>
  );
}

KeyValueAiButton.displayName = 'KeyValueAiButton';
