'use client';

/**
 * Schedule form element — stores `{ cron, timezone }` (or legacy cron string).
 * Shows a translated human summary and opens CronScheduleBuilder in a dialog.
 */

import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { CalendarClock, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, errorTextClasses } from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { CronScheduleBuilder } from '@/gradian-ui/ai/platform/orchestration-bulk/components/CronScheduleBuilder';
import { describeCronLocalized } from '@/gradian-ui/ai/platform/orchestration-bulk/utils/cron-schedule-i18n.util';
import {
  DEFAULT_SCHEDULE_TIMEZONE,
  normalizeScheduleTimezone,
  validateCronExpression,
} from '@/gradian-ui/ai/platform/orchestration-bulk/utils/cron-schedule.util';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';

export type ScheduleFieldValue = {
  cron: string;
  timezone: string;
};

export interface ScheduleInputProps extends FormElementProps {
  placeholder?: string;
  /** Allow clearing the schedule to empty string. Default true. */
  allowClear?: boolean;
}

function normalizeCronValue(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && 'cron' in value) {
    const cron = (value as { cron?: unknown }).cron;
    return typeof cron === 'string' ? cron.trim() : '';
  }
  return '';
}

function normalizeTimezoneValue(value: unknown): string {
  if (value && typeof value === 'object' && 'timezone' in value) {
    return normalizeScheduleTimezone((value as { timezone?: unknown }).timezone);
  }
  return DEFAULT_SCHEDULE_TIMEZONE;
}

function toScheduleValue(cron: string, timezone: string): ScheduleFieldValue {
  return {
    cron,
    timezone: normalizeScheduleTimezone(timezone),
  };
}

export const ScheduleInput = forwardRef<FormElementRef, ScheduleInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      required = false,
      className,
      allowClear,
      ..._props
    },
    ref,
  ) => {
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const t = (key: keyof typeof TRANSLATION_KEYS, fallback?: string) =>
      getT(TRANSLATION_KEYS[key], language, defaultLang) || fallback || '';

    const cronValue = normalizeCronValue(value);
    const timezoneValue = normalizeTimezoneValue(value);
    const canClear = allowClear ?? config?.allowClear !== false;
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState(cronValue || '0 9 * * *');
    const [draftTimezone, setDraftTimezone] = useState(timezoneValue);

    useEffect(() => {
      if (open) {
        setDraft(cronValue || '0 9 * * *');
        setDraftTimezone(timezoneValue);
      }
    }, [open, cronValue, timezoneValue]);

    useImperativeHandle(ref, () => ({
      focus: () => undefined,
      blur: () => onBlur?.(),
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(cronValue, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(''),
      getValue: () => (cronValue ? toScheduleValue(cronValue, timezoneValue) : ''),
      setValue: (next) => {
        const cron = normalizeCronValue(next);
        if (!cron) {
          onChange?.('');
          return;
        }
        onChange?.(toScheduleValue(cron, normalizeTimezoneValue(next)));
      },
    }));

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'ScheduleInput: config is required');
      return null;
    }

    const fieldLabel = config.label;
    const summary = cronValue
      ? `${describeCronLocalized(cronValue, t)} (${timezoneValue})`
      : t('AI_SCHEDULE_FIELD_EMPTY');
    const draftValidation = validateCronExpression(draft);
    const draftValid = draftValidation.ok;
    const isInteractive = !disabled && !readOnly;

    const openDialog = () => {
      if (!isInteractive) return;
      onFocus?.();
      setOpen(true);
    };

    const apply = () => {
      const result = validateCronExpression(draft);
      if (!result.ok) return;
      onChange?.(toScheduleValue(result.normalized, draftTimezone));
      setOpen(false);
      onBlur?.();
    };

    const clear = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!isInteractive || !canClear) return;
      onChange?.('');
      onBlur?.();
    };

    return (
      <div className={cn('space-y-1.5', className)}>
        {fieldLabel ? (
          <label className={getLabelClasses({ error: !!error, required: required || !!config?.validation?.required })}>
            {typeof fieldLabel === 'string' ? fieldLabel : String(fieldLabel)}
          </label>
        ) : null}

        <button
          type="button"
          disabled={!isInteractive}
          onClick={openDialog}
          className={cn(
            'flex w-full items-start gap-3 rounded-xl border bg-background px-3 py-2.5 text-start transition-colors',
            'hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50',
            error && 'border-red-500',
            !isInteractive && 'cursor-not-allowed opacity-60',
          )}
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300">
            <CalendarClock className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span
              dir="auto"
              className={cn('block text-sm font-medium', !cronValue && 'text-muted-foreground')}
            >
              {summary}
            </span>
            {cronValue ? (
              <code dir="ltr" className="block font-mono text-[11px] text-muted-foreground">
                {cronValue}
              </code>
            ) : (
              <span className="block text-xs text-muted-foreground">
                {t('AI_SCHEDULE_FIELD_HINT')}
              </span>
            )}
          </span>
          {isInteractive ? (
            <span className="flex shrink-0 items-center gap-1 self-center">
              {cronValue && canClear ? (
                <span
                  role="button"
                  tabIndex={0}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={clear}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      clear(e as unknown as React.MouseEvent);
                    }
                  }}
                  aria-label={t('AI_SCHEDULE_FIELD_CLEAR')}
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              ) : null}
              <span className="rounded-md p-1.5 text-muted-foreground">
                <Pencil className="h-3.5 w-3.5" />
              </span>
            </span>
          ) : null}
        </button>

        {error ? <p className={errorTextClasses}>{error}</p> : null}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="flex h-[min(90vh,840px)] max-h-[90vh] w-full max-w-[96vw] flex-col gap-0 overflow-hidden border-violet-200/60 p-0 sm:max-w-3xl dark:border-violet-500/30 dark:bg-slate-950">
            <DialogHeader className="mb-0 me-0 shrink-0 space-y-1 border-b border-border/60 bg-transparent px-5 py-4 pb-4">
              <DialogTitle className="text-base text-violet-950 dark:text-violet-50">
                {t('AI_SCHEDULE_DIALOG_TITLE')}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">{t('AI_SCHEDULE_DIALOG_SUBTITLE')}</p>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <CronScheduleBuilder
                value={draft}
                onChange={setDraft}
                timezone={draftTimezone}
                onTimezoneChange={setDraftTimezone}
              />
            </div>

            <DialogFooter className="shrink-0 gap-2 border-t border-border/60 bg-transparent px-5 py-3 sm:justify-between">
              <p dir="auto" className="text-xs text-muted-foreground">
                {draftValid
                  ? `${describeCronLocalized(draft, t)} (${draftTimezone})`
                  : !draftValidation.ok
                    ? draftValidation.error
                    : t('AI_SCHEDULE_INVALID_FIELDS')}
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  {t('AI_SCHEDULE_CANCEL')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!draftValid}
                  onClick={apply}
                  className="bg-violet-600 text-white hover:bg-violet-500 dark:bg-violet-500 dark:hover:bg-violet-400"
                >
                  {t('AI_SCHEDULE_FIELD_APPLY')}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  },
);

ScheduleInput.displayName = 'ScheduleInput';

export default ScheduleInput;
