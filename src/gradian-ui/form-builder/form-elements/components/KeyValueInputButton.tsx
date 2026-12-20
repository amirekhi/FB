'use client';

import React from 'react';
import { ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';

export interface KeyValueInputButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** 'edit' = open editor, 'view' = open read-only viewer */
  mode?: 'edit' | 'view';
  disabled?: boolean;
  className?: string;
  iconClassName?: string;
  title?: string;
  'aria-label'?: string;
}

const DEFAULT_EDIT_TITLE = 'Edit key-value data';
const DEFAULT_VIEW_TITLE = 'View key-value data';

/** Shared icon for key-value / checklist table cells and dialogs. */
export function KeyValueInputIcon({ className }: { className?: string }) {
  return <ClipboardList className={className} aria-hidden />;
}

export const KeyValueInputButton: React.FC<KeyValueInputButtonProps> = ({
  onClick,
  mode = 'edit',
  disabled = false,
  className,
  iconClassName = 'h-4 w-4',
  title,
  'aria-label': ariaLabel,
}) => {
  const resolvedTitle = title ?? (mode === 'view' ? DEFAULT_VIEW_TITLE : DEFAULT_EDIT_TITLE);
  const resolvedAriaLabel = ariaLabel ?? resolvedTitle;

  return (
    <Button
      type="button"
      variant="square"
      size="icon"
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
      className={cn('h-8 min-h-8 w-8 min-w-8 shrink-0 p-0', className)}
    >
      <KeyValueInputIcon className={cn(iconClassName)} />
    </Button>
  );
};

KeyValueInputButton.displayName = 'KeyValueInputButton';
