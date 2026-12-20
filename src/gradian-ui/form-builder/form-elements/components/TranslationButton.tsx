'use client';

import React from 'react';
import { Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';

export interface TranslationButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** 'edit' = "Edit translations", 'view' = "View translations" */
  mode?: 'edit' | 'view';
  disabled?: boolean;
  className?: string;
  /**
   * `square` — bordered control (forms).
   * `minimal` — quiet ghost icon for dense table/title cells.
   */
  variant?: 'square' | 'minimal';
  /** Icon size class, e.g. h-4 w-4 or h-3.5 w-3.5 */
  iconClassName?: string;
  title?: string;
  'aria-label'?: string;
}

const DEFAULT_EDIT_TITLE = 'Edit translations';
const DEFAULT_VIEW_TITLE = 'View translations';

export const TranslationButton: React.FC<TranslationButtonProps> = ({
  onClick,
  mode = 'edit',
  disabled = false,
  className,
  variant = 'square',
  iconClassName,
  title,
  'aria-label': ariaLabel,
}) => {
  const resolvedTitle = title ?? (mode === 'view' ? DEFAULT_VIEW_TITLE : DEFAULT_EDIT_TITLE);
  const resolvedAriaLabel = ariaLabel ?? resolvedTitle;
  const isMinimal = variant === 'minimal';
  const resolvedIconClassName = iconClassName ?? (isMinimal ? 'h-3 w-3' : 'h-4 w-4');

  return (
    <Button
      type="button"
      variant={isMinimal ? 'ghost' : 'square'}
      size={isMinimal ? 'sm' : 'icon'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick(e);
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      disabled={disabled}
      title={resolvedTitle}
      aria-label={resolvedAriaLabel}
      className={cn(
        'shrink-0 p-0',
        isMinimal
          ? 'h-5 min-h-5 w-5 min-w-5 rounded-full bg-transparent text-slate-400 opacity-80 hover:bg-transparent hover:text-slate-600 hover:opacity-100 focus:ring-0 focus-visible:ring-0 dark:text-slate-500 dark:hover:bg-transparent dark:hover:text-slate-300'
          : 'h-7 min-h-7 w-7 min-w-7',
        className,
      )}
    >
      <Languages className={cn(resolvedIconClassName)} strokeWidth={isMinimal ? 1.75 : 2} />
    </Button>
  );
};

TranslationButton.displayName = 'TranslationButton';
