'use client';

import React from 'react';
import { cn } from '../../../shared/utils';

export interface TextareaFloatingActionButtonProps {
  children: React.ReactNode;
  onClick: (e: React.MouseEvent) => void;
  disabled?: boolean;
  title: string;
  className?: string;
}

/** Minimal square ghost control — matches CopyContent in the textarea label row. */
const floatingActionButtonClasses = cn(
  'h-6 w-6 min-h-6 min-w-6 shrink-0 rounded-md p-0',
  'inline-flex items-center justify-center',
  'text-slate-500 transition-all duration-200',
  'hover:bg-slate-100 hover:text-slate-800',
  'dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-slate-100',
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent',
  'focus:outline-none focus-visible:ring-0',
);

export const TextareaFloatingActionButton: React.FC<TextareaFloatingActionButtonProps> = ({
  children,
  onClick,
  disabled = false,
  title,
  className,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={cn(floatingActionButtonClasses, className)}
    title={title}
    aria-label={title}
  >
    {children}
  </button>
);

TextareaFloatingActionButton.displayName = 'TextareaFloatingActionButton';
