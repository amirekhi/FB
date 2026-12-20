// Table Empty State Component

import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TableEmptyStateProps {
  message?: string;
  description?: string;
  icon?: React.ReactNode;
  /** Compact inline empty state for nested tables / print / key-value panels. */
  variant?: 'default' | 'minimal';
  className?: string;
}

export function TableEmptyState({
  message,
  description,
  icon,
  variant = 'minimal',
  className,
}: TableEmptyStateProps) {
  const isMinimal = variant === 'minimal';

  if (isMinimal) {
    return (
      <div
        className={cn(
          'flex items-center justify-center gap-2 px-3 py-4 text-center',
          className,
        )}
        role="status"
      >
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500">
          {icon || <Inbox className="h-3.5 w-3.5" aria-hidden />}
        </span>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {message || 'No data available'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-4 py-8 text-center',
        className,
      )}
      role="status"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500">
        {icon || <Inbox className="h-5 w-5" aria-hidden />}
      </div>
      <p className="max-w-md text-sm font-medium text-slate-700 dark:text-slate-200">
        {message || 'No data available'}
      </p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      ) : null}
    </div>
  );
}

TableEmptyState.displayName = 'TableEmptyState';
