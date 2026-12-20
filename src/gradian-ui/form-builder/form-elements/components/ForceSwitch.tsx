'use client';

import { useState } from 'react';
import { ConfirmationMessage } from './ConfirmationMessage';
import { Switch } from './Switch';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { applyForceOffFieldClears } from '@/gradian-ui/form-builder/configs/system-section-fields';

export interface ForceSwitchProps {
  config: Partial<FormField> & { name: string; label?: string };
  checked: boolean;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  onChange: (fieldName: string, value: unknown) => void;
  onBlur?: () => void;
  className?: string;
}

/**
 * System-section Force switch: turning force off confirms and clears
 * force group, force reason, and due date (see applyForceOffFieldClears).
 */
export function ForceSwitch({
  config,
  checked,
  disabled = false,
  required = false,
  error,
  onChange,
  onBlur,
  className,
}: ForceSwitchProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleCheckedChange = (nextChecked: boolean) => {
    if (nextChecked) {
      onChange('isForce', true);
      return;
    }
    // Already off — do not clear related fields (hydrate/switch sync would mark the form dirty).
    if (!checked) {
      return;
    }
    setConfirmOpen(true);
  };

  const confirmClearForce = () => {
    setConfirmOpen(false);
    applyForceOffFieldClears(onChange);
  };

  return (
    <>
      <div className={className}>
        <Switch
          config={config as FormField}
          checked={checked}
          onChange={handleCheckedChange}
          onBlur={onBlur}
          disabled={disabled}
          required={required}
          error={error}
        />
      </div>

      <ConfirmationMessage
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={getT(TRANSLATION_KEYS.CONFIRM_CLEAR_FORCE_TITLE, language, defaultLang)}
        message={getT(TRANSLATION_KEYS.CONFIRM_CLEAR_FORCE_MSG, language, defaultLang)}
        variant="destructive"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => setConfirmOpen(false),
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CLEAR_FORCE, language, defaultLang),
            variant: 'destructive',
            action: confirmClearForce,
          },
        ]}
      />
    </>
  );
}
