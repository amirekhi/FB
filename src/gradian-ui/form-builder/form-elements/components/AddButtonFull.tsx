'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Plus, Loader2 } from 'lucide-react';
import { cn } from '../../../shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { FORM_FIELD_ADD_BUTTON } from '@/gradian-ui/form-builder/utils/form-chrome-styles';

export interface AddButtonFullProps {
  /**
   * Button label text
   */
  label: string;
  
  /**
   * Click handler
   */
  onClick: () => void;
  
  /**
   * Whether the button is disabled
   */
  disabled?: boolean;
  
  /**
   * Whether the button is in loading state
   */
  loading?: boolean;

  /**
   * Optional label shown while loading (defaults to translated "Loading...")
   */
  loadingLabel?: string;
  
  /**
   * Additional className
   */
  className?: string;
  
  /**
   * Icon size (defaults to w-5 h-5)
   */
  iconSize?: string;
  
  /**
   * Text size class (defaults to default text size)
   */
  textSize?: string;
  
  /**
   * Whether button should be full width (defaults to true)
   */
  fullWidth?: boolean;
}

/**
 * Full-width add button component with loading state support
 * 
 * @example
 * ```tsx
 * <AddButtonFull
 *   label="Add Item"
 *   onClick={handleAdd}
 *   loading={isAdding}
 *   disabled={!canAdd}
 * />
 * ```
 */
export const AddButtonFull: React.FC<AddButtonFullProps> = ({
  label,
  onClick,
  disabled = false,
  loading = false,
  loadingLabel,
  className,
  iconSize = 'w-5 h-5',
  textSize = 'text-xs',
  fullWidth = true,
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const resolvedLoadingLabel =
    loadingLabel ?? getT(TRANSLATION_KEYS.PAGINATION_LOADING, language, defaultLang);

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        'flex items-center justify-center px-4 transition-colors duration-200',
        // Important chrome colors must not keep Add looking clickable when locked.
        'disabled:pointer-events-none disabled:cursor-not-allowed disabled:!opacity-50 disabled:hover:!border-slate-300/80 disabled:hover:!bg-white disabled:hover:!text-slate-700 dark:disabled:hover:!border-white/10 dark:disabled:hover:!bg-[#111113] dark:disabled:hover:!text-slate-200',
        FORM_FIELD_ADD_BUTTON,
        fullWidth && 'w-full',
        textSize,
        className
      )}
    >
      {loading ? (
        <Loader2 className={cn(iconSize, 'me-2 animate-spin')} />
      ) : (
        <Plus className={cn(iconSize, 'me-2')} />
      )}
      {loading ? resolvedLoadingLabel : label}
    </Button>
  );
};

AddButtonFull.displayName = 'AddButtonFull';
