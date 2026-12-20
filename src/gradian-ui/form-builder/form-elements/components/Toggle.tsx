'use client';

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { ToggleProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, fieldDisabledClasses } from '../utils/field-styles';
import { Toggle as UIToggle } from '@/components/ui/toggle';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { Info } from 'lucide-react';

export const Toggle = forwardRef<FormElementRef, ToggleProps>(
  (
    {
      config,
      value = false,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      pressed,
      onLabel,
      offLabel,
      className,
      touched: _touched,
      ...props
    },
    ref
  ) => {
    const toggleRef = useRef<React.ElementRef<typeof UIToggle>>(null);
    const currentValue = pressed ?? value ?? false;
    const language = useLanguageStore((s) => s.getLanguage?.()) ?? undefined;
    const defaultLang = getDefaultLanguage();

    const trueLabel = onLabel ?? config?.onLabel ?? 'On';
    const falseLabel = offLabel ?? config?.offLabel ?? 'Off';
    const trueIcon = config?.onIcon;
    const falseIcon = config?.offIcon;

    useImperativeHandle(ref, () => ({
      focus: () => toggleRef.current?.focus(),
      blur: () => {
        toggleRef.current?.blur();
        onBlur?.();
      },
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(currentValue, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(false),
      getValue: () => currentValue,
      setValue: (newValue) => onChange?.(Boolean(newValue)),
    }));

    const handlePressedChange = (nextPressed: boolean) => {
      if (disabled) return;
      onChange?.(nextPressed);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    const fieldLabel = resolveDisplayLabel(config?.label, language ?? undefined, defaultLang);
    const fieldHelper = resolveDisplayLabel(config?.helper, language ?? undefined, defaultLang).trim();
    const fieldDescription = resolveDisplayLabel(
      config?.description,
      language ?? undefined,
      defaultLang,
    ).trim();

    return (
      <div className="w-full">
        {fieldLabel ? (
          <label
            htmlFor={config?.name}
            dir="auto"
            className={getLabelClasses({
              error: Boolean(error),
              required: required ?? config?.validation?.required ?? false,
              disabled,
              className: 'flex items-center justify-between gap-2 mb-0!',
            })}
          >
            <span>{fieldLabel}</span>
            {fieldHelper ? (
              <span className="text-xs font-normal text-slate-500">{fieldHelper}</span>
            ) : null}
          </label>
        ) : null}
        <UIToggle
          ref={toggleRef}
          id={config?.name}
          aria-pressed={currentValue}
          pressed={currentValue}
          onPressedChange={handlePressedChange}
          onBlur={handleBlur}
          onFocus={handleFocus}
          disabled={disabled}
          data-required={required ?? config?.validation?.required ?? false}
          className={cn(
            'min-w-[4.5rem] gap-2',
            error && 'border-red-500 focus-visible:ring-red-500 data-[state=on]:border-red-500',
            disabled && fieldDisabledClasses,
            className
          )}
          {...props}
        >
          {currentValue ? (
            <>
              {trueIcon && <IconRenderer iconName={trueIcon} className="h-4 w-4" />}
              <span>{trueLabel}</span>
            </>
          ) : (
            <>
              {falseIcon && <IconRenderer iconName={falseIcon} className="h-4 w-4" />}
              <span>{falseLabel}</span>
            </>
          )}
        </UIToggle>
        {fieldDescription ? (
          <div
            role="note"
            className={cn(
              'mt-2 flex w-full items-center gap-2 rounded-lg border border-violet-200/70',
              'bg-gradient-to-br from-violet-50/80 via-white to-orange-50/40 px-3 py-2',
              'text-xs leading-snug text-slate-600',
              'dark:border-violet-400/20 dark:from-violet-500/10 dark:via-[#161618] dark:to-orange-400/5 dark:text-slate-300',
            )}
          >
            <Info
              className="h-3.5 w-3.5 shrink-0 text-violet-500 dark:text-violet-300"
              aria-hidden
            />
            <p className="min-w-0 flex-1 text-start" dir="auto">
              {fieldDescription}
            </p>
          </div>
        ) : null}
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Toggle.displayName = 'Toggle';


