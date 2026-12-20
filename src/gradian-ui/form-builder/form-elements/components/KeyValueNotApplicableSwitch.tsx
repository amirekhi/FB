'use client';

import { useState } from 'react';
import { ConfirmationMessage } from './ConfirmationMessage';
import { Switch } from './Switch';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export interface KeyValueNotApplicableSwitchProps {
  id: string;
  checked: boolean;
  disabled?: boolean;
  hasContent: boolean;
  onEnable: () => void;
  onDisable: () => void;
  className?: string;
}

export function KeyValueNotApplicableSwitch({
  id,
  checked,
  disabled = false,
  hasContent,
  onEnable,
  onDisable,
  className,
}: KeyValueNotApplicableSwitchProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleCheckedChange = (nextChecked: boolean) => {
    if (nextChecked) {
      if (hasContent) {
        setConfirmOpen(true);
        return;
      }
      onEnable();
      return;
    }
    onDisable();
  };

  return (
    <>
      <div dir="auto" className={className ?? 'flex items-center'} onClick={(e) => e.stopPropagation()}>
        <Switch
          config={{
            name: id,
            label: getT(TRANSLATION_KEYS.LABEL_NA, language, defaultLang),
          }}
          compact
          checked={checked}
          onChange={handleCheckedChange}
          disabled={disabled}
        />
      </div>

      <ConfirmationMessage
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={getT(TRANSLATION_KEYS.CONFIRM_MARK_NA_TITLE, language, defaultLang)}
        message={getT(TRANSLATION_KEYS.CONFIRM_MARK_NA_MSG, language, defaultLang)}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setConfirmOpen(false),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_MARK_NA, language, defaultLang),
            variant: 'destructive',
            action: () => {
              setConfirmOpen(false);
              onEnable();
            },
          },
        ]}
      />
    </>
  );
}
