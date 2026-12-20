'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';
import { Grid3X3, List } from 'lucide-react';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export type PopupViewMode = 'grid' | 'list';

export interface PopupViewSwitcherProps {
  value: PopupViewMode;
  onChange: (mode: PopupViewMode) => void;
  className?: string;
  disabled?: boolean;
  /** `sm` fits accordion headers; `default` matches picker toolbars. */
  size?: 'default' | 'sm';
}

export const PopupViewSwitcher: React.FC<PopupViewSwitcherProps> = ({
  value,
  onChange,
  className,
  disabled = false,
  size = 'default',
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const ariaGrid = getT(TRANSLATION_KEYS.ARIA_GRID_VIEW, language, defaultLang);
  const ariaList = getT(TRANSLATION_KEYS.ARIA_LIST_VIEW, language, defaultLang);
  const isSm = size === 'sm';
  const buttonSizeClass = isSm
    ? 'h-7 w-7 shrink-0 rounded-full p-0'
    : 'h-8 w-8 shrink-0 rounded-full p-0';
  const iconClass = isSm ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const activeClass =
    'bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.08)] hover:bg-white hover:text-slate-900 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-700 dark:hover:text-white';
  const idleClass =
    'text-slate-500 hover:bg-white/70 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-200';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-slate-100/90 p-0.5',
        'dark:border-white/[0.08] dark:bg-slate-900/80',
        isSm ? 'h-8' : 'h-9',
        className,
      )}
      role="group"
      aria-label="View mode"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onChange('grid');
          (e.currentTarget as HTMLElement).blur();
        }}
        disabled={disabled}
        aria-label={ariaGrid}
        aria-pressed={value === 'grid'}
        className={cn(buttonSizeClass, value === 'grid' ? activeClass : idleClass)}
      >
        <Grid3X3 className={iconClass} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onChange('list');
          (e.currentTarget as HTMLElement).blur();
        }}
        disabled={disabled}
        aria-label={ariaList}
        aria-pressed={value === 'list'}
        className={cn(buttonSizeClass, value === 'list' ? activeClass : idleClass)}
      >
        <List className={iconClass} />
      </Button>
    </div>
  );
};

PopupViewSwitcher.displayName = 'PopupViewSwitcher';
