'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';

export type RadioToggleOption = {
  id: string;
  label: string;
  description?: string;
  /** Optional leading node (avatar, icon). */
  leading?: React.ReactNode;
};

export type RadioToggleListProps = {
  options: RadioToggleOption[];
  value: string | null | undefined;
  onChange: (id: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  maxHeightClassName?: string;
};

export function RadioToggleList({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel = 'Options',
  className,
  maxHeightClassName = 'max-h-52',
}: RadioToggleListProps) {
  const selected = value?.trim() || '';

  return (
    <ul
      className={cn(
        'flex flex-col gap-1.5 overflow-y-auto rounded-xl border border-slate-200/90 bg-slate-50/50 p-1.5 dark:border-slate-800 dark:bg-slate-900/40',
        maxHeightClassName,
        className,
      )}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const isSelected = selected === opt.id;
        return (
          <li key={opt.id} role="none">
            <div
              role="radio"
              aria-checked={isSelected}
              aria-disabled={disabled || undefined}
              tabIndex={disabled ? -1 : 0}
              onClick={() => {
                if (disabled) return;
                onChange(opt.id);
              }}
              onKeyDown={(event) => {
                if (disabled) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onChange(opt.id);
                }
              }}
              className={cn(
                'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-start',
                'border bg-white transition-all duration-150',
                'hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40',
                disabled && 'pointer-events-none opacity-55',
                'dark:bg-slate-950 dark:hover:border-slate-600 dark:hover:bg-slate-800',
                isSelected
                  ? 'border-slate-900/15 bg-slate-100 shadow-sm ring-1 ring-slate-900/5 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-900 dark:ring-slate-500/20 dark:hover:bg-slate-800'
                  : 'border-transparent dark:border-transparent',
              )}
            >
              {opt.leading ? <span className="shrink-0">{opt.leading}</span> : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                  {opt.label}
                </span>
                {opt.description ? (
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{opt.description}</span>
                ) : null}
              </span>
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                  isSelected
                    ? 'border-slate-800 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
                    : 'border-slate-200 bg-transparent text-transparent dark:border-slate-700',
                )}
                aria-hidden
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
