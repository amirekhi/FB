'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { FormField } from '../types/form-schema';
import { FieldConfigurationPanel } from './FieldConfigurationPanel';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

export interface FieldConfigurationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  field: Partial<FormField>;
  componentType: string;
  onSave: (updates: Partial<FormField>) => void;
  title?: string;
  description?: string;
}

export function FieldConfigurationDialog({
  open,
  onOpenChange,
  field,
  componentType,
  onSave,
  title = 'Field configuration',
  description = 'Data source, references, and component-specific validation.',
}: FieldConfigurationDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const buttonCancel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const buttonSave = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);

  const [tempField, setTempField] = useState<Partial<FormField>>(field);

  useEffect(() => {
    if (open) setTempField(field);
  }, [open, field]);

  const handleSave = () => {
    onSave(tempField);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[95vw] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full">
        <DialogHeader className="shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 dark:border-slate-800">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-sm text-slate-600 dark:text-slate-400">
            {description}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <FieldConfigurationPanel
            field={tempField}
            componentType={componentType}
            onChange={(updates) => setTempField((prev) => ({ ...prev, ...updates }))}
          />
        </div>
        <DialogFooter className="shrink-0 border-t border-slate-100 px-4 pb-4 pt-3 dark:border-slate-800">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {buttonCancel}
          </Button>
          <Button onClick={handleSave}>{buttonSave}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
