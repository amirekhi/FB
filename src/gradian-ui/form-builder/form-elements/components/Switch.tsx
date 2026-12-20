'use client';

// Switch Component

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { SwitchProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { Switch as RadixSwitch } from '../../../../components/ui/switch';
import { Label } from '../../../../components/ui/label';
import { getLabelClasses, errorTextClasses } from '../utils/field-styles';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, resolveDisplayLabel, resolveSchemaFieldPlaceholder } from '@/gradian-ui/shared/utils/translation-utils';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Info } from 'lucide-react';

export const Switch = forwardRef<FormElementRef, SwitchProps>(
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
      checked,
      compact = false,
      className,
      ...props
    },
    ref
  ) => {
    const switchRef = useRef<React.ElementRef<typeof RadixSwitch>>(null);
    const language = useLanguageStore((s) => s.getLanguage?.()) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const rtl = isRTL(language);

    useImperativeHandle(ref, () => ({
      focus: () => switchRef.current?.focus(),
      blur: () => switchRef.current?.blur(),
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(false),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleCheckedChange = (checked: boolean) => {
      onChange?.(checked);
    };

    const handleBlur = () => {
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    const fieldLabel = resolveDisplayLabel(config.label, language, defaultLang);
    const isChecked = checked !== undefined ? checked : value;
    const readOnly = Boolean((props as any)?.readOnly ?? (config as any)?.readOnly ?? (config as any)?.readonly ?? (config as any)?.behavior?.readOnly);
    const isDisabled = disabled || readOnly;
    const description =
      config && resolveSchemaFieldPlaceholder(config as any, language, defaultLang);
    const iconName =
      typeof (config as any)?.icon === 'string' ? String((config as any).icon).trim() : '';
    const hasIcon = iconName !== '';

    // Filter out non-DOM props that shouldn't be passed to RadixSwitch
    const { touched, readOnly: _readOnly, ...radixProps } = props as any;

    return (
      <div className={compact ? 'w-auto' : 'w-full'}>
        <div className={cn('flex items-center', compact ? 'gap-1' : 'gap-2')}>
          {hasIcon && !config.label ? (
            <IconRenderer
              iconName={iconName}
              className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-300"
            />
          ) : null}
          <RadixSwitch
            ref={switchRef}
            id={config.name}
            name={config.name}
            dir={rtl ? 'rtl' : 'ltr'}
            checked={isChecked}
            onCheckedChange={handleCheckedChange}
            onBlur={handleBlur}
            onFocus={handleFocus}
            required={required ?? config.validation?.required ?? false}
            disabled={isDisabled}
            className={cn(
              // Minimal border so unchecked track stays visible on light surfaces
              'border border-slate-400/80 dark:border-slate-500',
              'data-[state=unchecked]:bg-slate-100 dark:data-[state=unchecked]:bg-slate-700',
              'data-[state=checked]:border-violet-500/70 dark:data-[state=checked]:border-violet-400/70',
              // Minimal thumb outline so the white circle reads on light tracks
              '[&>span]:border [&>span]:border-slate-300/90 dark:[&>span]:border-slate-500/80',
              '[&>span]:shadow-sm',
              compact &&
                'h-5 w-9 [&>span]:h-4 [&>span]:w-4 [&>span[data-state=checked]]:translate-x-4 rtl:[&>span[data-state=checked]]:-translate-x-4',
              error &&
                'border-red-500 dark:border-red-600 focus-visible:ring-red-500 dark:focus-visible:ring-red-600',
              className
            )}
            {...radixProps}
          />
          {fieldLabel ? (
            <Label
              htmlFor={config.name}
              className={getLabelClasses({
                error: Boolean(error),
                required,
                disabled: isDisabled,
                className: cn(
                  'text-xs mb-0! w-auto! inline-flex items-center',
                  isDisabled ? 'cursor-default' : 'cursor-pointer'
                ),
              })}
            >
              <span className="inline-flex items-center gap-1.5">
                {hasIcon && (
                  <IconRenderer iconName={iconName} className="h-3.5 w-3.5" />
                )}
                <span>{fieldLabel}</span>
              </span>
            </Label>
          ) : null}
        </div>
        {description ? (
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
              {description}
            </p>
          </div>
        ) : null}
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Switch.displayName = 'Switch';

