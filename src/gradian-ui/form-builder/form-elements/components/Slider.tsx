'use client';

// Slider Component
// Modern minimal slider for numeric values

import React, { forwardRef, useImperativeHandle } from 'react';
import { SliderProps, FormElementRef } from '../types';
import { cn } from '../../../shared/utils';
import { Slider as UISlider } from '@/components/ui/slider';
import { getLabelClasses, errorTextClasses, fieldDisabledClasses } from '../utils/field-styles';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/language-utils';

export const Slider = forwardRef<FormElementRef, SliderProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      min = 0,
      max = 100,
      step = 1,
      stepType = 'default',
      doubleSided = false,
      showMarkers = false,
      className,
      ...props
    },
    ref
  ) => {
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const rtl = isRTL(language);
    const isTwoPowers = stepType === 'twoPowers';
    const isUnset = value === null || value === undefined;

    useImperativeHandle(ref, () => ({
      focus: () => {},
      blur: () => onBlur?.(),
      validate: () => true,
      reset: () => onChange?.(null),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleValueChange = (newValue: number[]) => {
      if (doubleSided) {
        const [a = min, b = max] = newValue;
        const left = isTwoPowers ? 2 ** a : a;
        const right = isTwoPowers ? 2 ** b : b;
        onChange?.([left, right]);
        return;
      }
      const raw = newValue[0];
      onChange?.(isTwoPowers ? 2 ** raw : raw);
    };

    const fieldName = config?.name || 'unknown';
    const fieldLabel = config?.label;

    const rawIncoming = isUnset
      ? []
      : Array.isArray(value)
        ? value
        : [value];
    const numericIncoming = rawIncoming
      .map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined))
      .filter((v): v is number => v !== undefined);

    /** Exponent in [min, max] for twoPowers; otherwise the linear slider value. */
    const exponentFromStored = (stored: number): number => {
      if (stored <= 0) return min;
      const e = Math.round(Math.log2(stored));
      return Math.max(min, Math.min(max, e));
    };

    const defaultSingle = isTwoPowers ? 2 ** min : min;
    const defaultRange: [number, number] = [isTwoPowers ? 2 ** min : min, isTwoPowers ? 2 ** max : max];

    const normalizedRawRange: [number, number] = doubleSided
      ? [
          numericIncoming[0] ?? defaultRange[0],
          numericIncoming[1] ?? defaultRange[1],
        ]
      : isUnset
        ? [defaultSingle, defaultSingle]
        : [numericIncoming[0] ?? defaultSingle, numericIncoming[0] ?? defaultSingle];

    const clampedValueRange: [number, number] = isTwoPowers
      ? [
          exponentFromStored(normalizedRawRange[0]),
          exponentFromStored(normalizedRawRange[1]),
        ]
      : [
          Math.max(min, Math.min(max, normalizedRawRange[0])),
          Math.max(min, Math.min(max, normalizedRawRange[1])),
        ];
    const orderedRange: [number, number] =
      clampedValueRange[0] <= clampedValueRange[1]
        ? clampedValueRange
        : [clampedValueRange[1], clampedValueRange[0]];

    const displayStart = isTwoPowers ? 2 ** orderedRange[0] : orderedRange[0];
    const displayEnd = isTwoPowers ? 2 ** orderedRange[1] : orderedRange[1];
    const valueForBadge = doubleSided
      ? (orderedRange[0] + orderedRange[1]) / 2
      : orderedRange[0];
    const percent =
      max > min ? ((valueForBadge - min) / (max - min)) * 100 : 0;

    if (!config) {
      loggingCustom(LogType.CLIENT_LOG, 'error', 'Slider: config is required');
      return null;
    }

    return (
      <div className={cn('w-full', disabled && 'cursor-not-allowed')}>
        {fieldLabel && (
          <div className="mb-3">
            <label
              htmlFor={fieldName}
              dir="auto"
              className={getLabelClasses({ error: Boolean(error), disabled })}
            >
              {fieldLabel}
            </label>
          </div>
        )}
        <div className={cn('relative pt-8 pb-0.5', disabled && 'pointer-events-none select-none')}>
          {/* Value pill above track — stays inside slider row so it does not overlap labels/UI above */}
          <span
            className={cn(
              'absolute top-0 z-10 text-xs font-semibold px-2 py-0.5 rounded-md min-w-8 text-center pointer-events-none whitespace-nowrap transition-[inset-inline-start,transform] duration-75 ease-out',
              disabled
                ? 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-600 shadow-none'
                : 'text-violet-700 dark:text-violet-200 bg-violet-100 dark:bg-violet-500/30 border border-violet-200 dark:border-violet-500/50 shadow-sm',
            )}
            dir="ltr"
            style={
              rtl
                ? {
                    // Min is on the right in RTL: pin pill to inline-start (right) and grow toward the left.
                    right: `${percent}%`,
                    transform: `translateX(${percent}%)`,
                  }
                : {
                    left: `${percent}%`,
                    // 0% → flush left, 100% → flush right, 50% → centered
                    transform: `translateX(-${percent}%)`,
                  }
            }
            aria-hidden
          >
            {doubleSided
              ? rtl
                ? `${displayEnd} - ${displayStart}`
                : `${displayStart} - ${displayEnd}`
              : displayStart}
          </span>
          <UISlider
            id={fieldName}
            name={fieldName}
            value={doubleSided ? orderedRange : [orderedRange[0]]}
            onValueChange={handleValueChange}
            min={min}
            max={max}
            step={isTwoPowers ? 1 : step}
            minStepsBetweenThumbs={0}
            showMarkers={showMarkers}
            disabled={disabled}
            className={cn(
              error && 'slider-error',
              disabled && fieldDisabledClasses,
              className
            )}
            {...props}
            dir={rtl ? 'rtl' : 'ltr'}
          />
        </div>
        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);

Slider.displayName = 'Slider';

