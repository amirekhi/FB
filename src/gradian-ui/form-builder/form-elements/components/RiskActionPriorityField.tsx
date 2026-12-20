'use client';

import React, { useEffect, useMemo } from 'react';
import { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '@/gradian-ui/shared/utils';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Badge } from './Badge';
import {
  errorTextClasses,
  segmentedFieldTrackWrappableClasses,
} from '../utils/field-styles';
import { areFormFieldValuesEqual } from '../../utils/form-field-value-equal.util';
import {
  calculateActionPriorityFromFormData,
  resolveActionPriorityConfig,
} from '../utils/calculate-action-priority';
import {
  ACTION_PRIORITY_BADGE,
  getActionPriorityLabel,
} from '../utils/action-priority-display.util';

export interface RiskActionPriorityFieldProps {
  config: FormField;
  value?: unknown;
  onChange?: (value: unknown) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  formData?: Record<string, unknown>;
}

/**
 * Read-only AIAG–VDA Action Priority field driven by mapped S / O / D inputs.
 */
export const RiskActionPriorityField: React.FC<RiskActionPriorityFieldProps> = ({
  config,
  value,
  onChange,
  onBlur,
  onFocus,
  error,
  className,
  formData: formDataProp,
}) => {
  const storeFormData = useDynamicFormContextStore((s) => s.formData);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const mapping = useMemo(() => resolveActionPriorityConfig(config), [config]);

  const effectiveFormData = useMemo(() => {
    const merged: Record<string, unknown> = {
      ...(storeFormData && typeof storeFormData === 'object' ? storeFormData : {}),
      ...(formDataProp && typeof formDataProp === 'object' ? formDataProp : {}),
    };
    if (config.name && merged[config.name] !== undefined) {
      delete merged[config.name];
    }
    return merged;
  }, [storeFormData, formDataProp, config.name]);

  const computed = useMemo(
    () => calculateActionPriorityFromFormData(effectiveFormData, config),
    [effectiveFormData, config],
  );

  useEffect(() => {
    if (!onChange) return;
    const next = computed.actionPriority;
    if (next == null) {
      if (value == null || value === '') return;
      if (!areFormFieldValuesEqual(null, value)) onChange(null);
      return;
    }
    if (areFormFieldValuesEqual(next, value)) return;
    onChange(next);
  }, [computed.actionPriority, value, onChange]);

  const priority = computed.actionPriority;
  const badge = priority ? ACTION_PRIORITY_BADGE[priority] : null;
  const missingInputs =
    computed.severity == null || computed.occurrence == null || computed.detection == null;

  return (
    <div
      className={cn('w-full space-y-1.5', className)}
      onBlur={onBlur}
      onFocus={onFocus}
      data-matrix-version={computed.matrixVersion}
    >
      <div
        className={cn(
          segmentedFieldTrackWrappableClasses,
          'gap-2 px-2',
          error && 'border-rose-300 dark:border-rose-700',
        )}
      >
        {priority && badge ? (
          <Badge color={badge.color} variant={badge.variant} size="md" showDot>
            {getActionPriorityLabel(priority, language, defaultLang)}
          </Badge>
        ) : (
          <span className="px-1 text-xs text-slate-500 dark:text-slate-400">
            {getT(TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_PENDING, language, defaultLang)}
          </span>
        )}

        <div className="ms-auto flex flex-wrap items-center gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            S {computed.severity ?? '—'} · O {computed.occurrence ?? '—'} · D{' '}
            {computed.detection ?? '—'}
          </span>
          {computed.rpn != null ? <span>RPN {computed.rpn}</span> : null}
        </div>
      </div>

      <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
        {missingInputs
          ? getT(TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_NEED_SOD, language, defaultLang)
          : getT(TRANSLATION_KEYS.SCHEMA_ACTION_PRIORITY_HINT, language, defaultLang)}
        {' · '}
        {mapping.severityField} / {mapping.occurrenceField} / {mapping.detectabilityField}
      </p>

      {error ? <p className={errorTextClasses}>{error}</p> : null}
    </div>
  );
};

RiskActionPriorityField.displayName = 'RiskActionPriorityField';
