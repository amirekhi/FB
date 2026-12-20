'use client';

// Data Display Error State Component

import React from 'react';
import { DataDisplayErrorStateProps } from '../types';
import { cn } from '../../shared/utils';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import { AccessDenied } from '@/gradian-ui/schema-manager/components/AccessDenied';
import { shouldShowAccessDeniedForRouteError } from '@/gradian-ui/shared/utils/route-error.util';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export const DataDisplayErrorState: React.FC<DataDisplayErrorStateProps> = ({
  error,
  onRetry,
  onDismiss,
  className,
  ...props
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const errorMessage = typeof error === 'string' ? error : '';

  if (errorMessage && shouldShowAccessDeniedForRouteError(new Error(errorMessage))) {
    const isServiceAuth = /invalid or missing internal api key|service authentication failed|internal api key/i.test(
      errorMessage,
    );

    return (
      <AccessDenied
        title={
          isServiceAuth ? t(TRANSLATION_KEYS.ROUTE_ERROR_SERVICE_UNAVAILABLE_TITLE) : undefined
        }
        description={
          isServiceAuth
            ? t(TRANSLATION_KEYS.ROUTE_ERROR_SERVICE_UNAVAILABLE_DESCRIPTION)
            : errorMessage
        }
        helperText={
          isServiceAuth ? t(TRANSLATION_KEYS.ROUTE_ERROR_SERVICE_UNAVAILABLE_HELPER) : undefined
        }
        accessCheck={
          isServiceAuth
            ? { hasAccess: false, code: 'FORBIDDEN', requiredPermission: 'SERVICE_AUTH' }
            : { hasAccess: false, code: 'FORBIDDEN', reason: errorMessage }
        }
        onRefresh={onRetry}
        showGoBackButton={false}
        showHomeButton
      />
    );
  }

  const errorClasses = cn(
    'data-display-error-state',
    'flex w-full min-w-0 flex-col items-center justify-center overflow-x-hidden px-4 py-12 text-center',
    className
  );

  return (
    <div className={errorClasses} {...props}>
      {/* Error Icon */}
      <div className="mb-4">
        <AlertCircle className="h-12 w-12 text-red-500" />
      </div>

      {/* Error Message */}
      <h3 className="mb-2 text-lg font-medium text-slate-900 dark:text-slate-300">
        Something went wrong
      </h3>
      
      <p
        dir="auto"
        className="mb-6 w-full min-w-0 max-w-sm whitespace-pre-wrap break-all text-slate-500 wrap-break-word [overflow-wrap:anywhere]"
      >
        {error || 'An unexpected error occurred while loading the data.'}
      </p>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4 me-2" />
            Try Again
          </button>
        )}
        
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="inline-flex items-center px-4 py-2 bg-slate-200 text-slate-900 rounded-md font-medium hover:bg-slate-300 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
          >
            <X className="h-4 w-4 me-2" />
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
};

DataDisplayErrorState.displayName = 'DataDisplayErrorState';
