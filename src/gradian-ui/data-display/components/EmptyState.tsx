// Empty State Component

import React from 'react';
import { Inbox } from 'lucide-react';
import { EmptyStateProps } from '../types';
import { cn } from '../../shared/utils';
// Note: EmptyState receives action as a prop (usually a Button component)
// The caller should use Button from @/components/ui/button for consistency

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className,
  ...props
}) => {
  const emptyStateClasses = cn(
    'flex flex-col items-center justify-center px-4 py-8 text-center sm:py-10',
    className
  );

  return (
    <div className={emptyStateClasses} {...props}>
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500 [&_svg]:h-5 [&_svg]:w-5">
        {icon || <Inbox className="h-5 w-5" aria-hidden />}
      </div>

      {title ? (
        <h3 className="mb-1.5 max-w-md text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
          {title}
        </h3>
      ) : null}

      {description ? (
        <p className="mb-5 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
          {description}
        </p>
      ) : null}

      {action ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-center">
          {action}
        </div>
      ) : null}
    </div>
  );
};

EmptyState.displayName = 'EmptyState';
