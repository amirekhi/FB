'use client';

import React from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { translateKnownApiErrorMessage } from '@/gradian-ui/shared/utils/api-error-message.util';
import { resolveFromTranslationsArray, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export type FormAlertMessage = string | Array<Record<string, string>>;

interface FormAlertProps {
  type: 'success' | 'error' | 'warning' | 'info';
  message: FormAlertMessage;
  subtitle?: string;
  className?: string;
  onDismiss?: () => void;
  dismissible?: boolean;
  statusCode?: number;
  action?: React.ReactNode;
  /** Quiet inline hint — no icon well, wash, or heavy chrome. */
  density?: 'default' | 'minimal';
}

const TONE = {
  success: {
    shell:
      'border-emerald-200/60 bg-emerald-50/70 text-emerald-950 dark:border-emerald-400/20 dark:bg-emerald-500/[0.08] dark:text-emerald-50',
    iconWell:
      'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200',
    code: 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100',
    dismiss:
      'text-emerald-700 hover:bg-emerald-100/70 dark:text-emerald-200 dark:hover:bg-emerald-500/15',
  },
  error: {
    shell:
      'border-rose-200/70 bg-rose-50/80 text-rose-950 dark:border-rose-400/25 dark:bg-rose-500/[0.1] dark:text-rose-50',
    iconWell:
      'bg-rose-100/90 text-rose-600 dark:bg-rose-500/20 dark:text-rose-200',
    code: 'bg-rose-100/80 text-rose-800 dark:bg-rose-500/20 dark:text-rose-100',
    dismiss: 'text-rose-700 hover:bg-rose-100/70 dark:text-rose-200 dark:hover:bg-rose-500/15',
  },
  warning: {
    shell:
      'border-amber-200/70 bg-amber-50/80 text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/[0.1] dark:text-amber-50',
    iconWell:
      'bg-amber-100/90 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
    code: 'bg-amber-100/80 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100',
    dismiss:
      'text-amber-800 hover:bg-amber-100/70 dark:text-amber-200 dark:hover:bg-amber-500/15',
  },
  info: {
    shell:
      'border-sky-200/60 bg-sky-50/70 text-slate-800 dark:border-sky-400/20 dark:bg-sky-500/[0.08] dark:text-slate-50',
    iconWell:
      'bg-sky-100/80 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200',
    code: 'bg-sky-100/80 text-sky-800 dark:bg-sky-500/20 dark:text-sky-100',
    dismiss:
      'text-sky-700 hover:bg-sky-100/70 dark:text-sky-200 dark:hover:bg-sky-500/15',
  },
} as const;

const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
} as const;

const MINIMAL_TONE = {
  success:
    'border-emerald-200/55 bg-emerald-50/60 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200',
  error:
    'border-rose-200/60 bg-rose-50/70 text-rose-800 dark:border-rose-400/25 dark:bg-rose-500/10 dark:text-rose-200',
  warning:
    'border-amber-200/60 bg-amber-50/70 text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200',
  info:
    'border-sky-200/70 bg-sky-50 text-slate-600 dark:border-sky-400/30 dark:bg-sky-500/[0.1] dark:text-slate-300',
} as const;

const MINIMAL_ICON = {
  success: 'text-emerald-600 dark:text-emerald-300',
  error: 'text-rose-600 dark:text-rose-300',
  warning: 'text-amber-600 dark:text-amber-300',
  info: '!text-sky-500 dark:!text-sky-400',
} as const;

export const FormAlert: React.FC<FormAlertProps> = ({
  type,
  message,
  subtitle,
  className,
  onDismiss,
  dismissible = false,
  statusCode,
  action,
  density = 'default',
}) => {
  const lang = useLanguageStore((s) => s.getLanguage());
  const defaultLang = getDefaultLanguage();
  const resolvedMessage =
    typeof message === 'string'
      ? translateKnownApiErrorMessage(message, lang, defaultLang)
      : resolveFromTranslationsArray(message, lang, defaultLang);
  const resolvedSubtitle =
    typeof subtitle === 'string' && subtitle.trim()
      ? translateKnownApiErrorMessage(subtitle, lang, defaultLang)
      : subtitle;

  const Icon = ICONS[type];
  const tone = TONE[type];
  const isCompact = !subtitle && !action;
  const isMinimal = density === 'minimal';

  if (isMinimal) {
    return (
      <div
        className={cn(
          'flex items-start gap-2 rounded-xl border px-2.5 py-2',
          MINIMAL_TONE[type],
          className,
        )}
        role="alert"
      >
        <Icon
          className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', MINIMAL_ICON[type])}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {statusCode != null ? (
              <span className="text-[10px] font-medium tabular-nums opacity-70">{statusCode}</span>
            ) : null}
            <p className="text-xs font-medium leading-snug break-words [overflow-wrap:anywhere]">
              {resolvedMessage}
            </p>
          </div>
          {resolvedSubtitle ? (
            <p className="mt-0.5 text-[11px] leading-snug opacity-70 break-words [overflow-wrap:anywhere]">
              {resolvedSubtitle}
            </p>
          ) : null}
          {action ? <div className="mt-1.5">{action}</div> : null}
        </div>
        {dismissible && onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md opacity-60 transition-opacity hover:opacity-100"
            aria-label="Dismiss alert"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative isolate flex gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 sm:px-4',
        isCompact ? 'items-center' : 'items-start',
        tone.shell,
        className,
      )}
      role="alert"
    >
      <span
        className={cn(
          'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
          !isCompact && 'mt-0.5',
          tone.iconWell,
        )}
      >
        <Icon className="h-4 w-4" aria-hidden />
      </span>

      <div
        className={cn(
          'relative z-10 min-w-0 flex-1',
          isCompact && 'flex items-center',
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          {statusCode != null ? (
            <span
              className={cn(
                'inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                tone.code,
              )}
            >
              {statusCode}
            </span>
          ) : null}
          <p className="text-[13px] font-semibold leading-snug tracking-tight break-words [overflow-wrap:anywhere] py-px">
            {resolvedMessage}
          </p>
        </div>
        {resolvedSubtitle ? (
          <p className="mt-1 text-xs leading-relaxed text-current/70 break-words [overflow-wrap:anywhere]">
            {resolvedSubtitle}
          </p>
        ) : null}
        {action ? (
          <div className="mt-2.5 border-t border-current/15 pt-2.5">{action}</div>
        ) : null}
      </div>

      {dismissible && onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className={cn(
            'relative z-10 -me-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors',
            !isCompact && '-mt-0.5',
            tone.dismiss,
          )}
          aria-label="Dismiss alert"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
};
