'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';

interface MinusPositiveToggleProps {
  value: 'plus' | 'minus';
  onChange: (value: 'plus' | 'minus') => void;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

export function MinusPositiveToggle({
  value,
  onChange,
  disabled = false,
  className,
  compact = true,
}: MinusPositiveToggleProps) {
  const baseBtn = compact
    ? 'h-full flex-1 min-w-11 px-2 text-sm font-semibold leading-none inline-flex items-center justify-center transition-colors'
    : 'h-full flex-1 min-w-0 px-2 text-base font-semibold leading-none inline-flex items-center justify-center transition-colors';

  return (
    <div
      className={cn(
        compact
          ? 'inline-flex min-w-22 flex-row h-8 items-stretch justify-center gap-0 rounded-xl border border-slate-300 bg-white p-0 dark:border-slate-600 dark:bg-slate-900/60'
          : 'inline-flex flex-row h-9 items-stretch justify-center gap-0 rounded-xl border border-slate-300 bg-white p-0 dark:border-slate-600 dark:bg-slate-900/60',
        disabled && 'opacity-90 pointer-events-none',
        className
      )}
      role="group"
      aria-label="Plus minus toggle"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        aria-pressed={value === 'minus'}
        className={cn(
          baseBtn,
          'rounded-s-xl rounded-e-none',
          value === 'minus'
            ? 'bg-slate-800 text-white shadow-sm hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100'
        )}
        onClick={() => onChange('minus')}
        >
        -
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        aria-pressed={value === 'plus'}
        className={cn(
          baseBtn,
          'rounded-e-xl rounded-s-none',
          value === 'plus'
            ? 'bg-slate-800 text-white shadow-sm hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100'
        )}
        onClick={() => onChange('plus')}
        >
        +
      </Button>
    </div>
  );
}
