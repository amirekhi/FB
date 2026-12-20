'use client';

import { RuleValidationError } from '../types';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';

interface ValidationMessageProps {
  errors: RuleValidationError[];
  className?: string;
}

export function ValidationMessage({ errors, className }: ValidationMessageProps) {
  if (errors.length === 0) {
    return (
      <Card className={cn('border-green-200 bg-green-50 dark:bg-green-950', className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <p className="text-sm font-medium text-green-800 dark:text-green-200">
              Rule is valid
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-900/50 dark:text-red-300">
              {errors.length}
            </span>
            <p className="text-xs font-medium">Validation errors found</p>
          </div>
          <ul className="space-y-1.5 text-sm">
            {errors.map((error, index) => (
              <li key={index} className="text-red-800 dark:text-red-200">
                <span className="font-semibold">{error.field}:</span> {error.message}
                {error.conditionId && (
                  <span className="ms-2 text-xs opacity-80">(Condition: {error.conditionId.slice(0, 8)})</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

