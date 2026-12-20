'use client';

 
// CheckboxList Component - Multiple checkbox selection

import React, { forwardRef, useImperativeHandle, useRef, useEffect } from 'react';
import { FormElementProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses } from '../utils/field-styles';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { extractIds, normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { useOptionsFromUrl } from '../hooks/useOptionsFromUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { sortNormalizedOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { Skeleton } from '@/components/ui/skeleton';

function getOptionDisplayLabel(raw: unknown, lang: string | undefined, defaultLang: string): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return resolveDisplayLabel(raw, lang, defaultLang);
  return resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], lang ?? defaultLang, defaultLang);
}

export interface CheckboxListProps extends FormElementProps {
  options?: Array<{ id?: string; label: string; value?: string; disabled?: boolean; icon?: string; color?: string }>;
  /**
   * URL to fetch options from (overrides options prop if provided)
   */
  sourceUrl?: string;
  /**
   * Query parameters to append to sourceUrl
   */
  queryParams?: Record<string, string | number | boolean | string[] | Array<{ fieldId: string; op?: string; value: unknown }>>;
  /**
   * Transform function to convert API response to option format
   */
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  /**
   * Sort order for options: 'ASC' (ascending), 'DESC' (descending), or null (no sorting, default)
   */
  sortType?: SortType;
  /**
   * Show a "Select All" checkbox at the top
   */
  showSelectAll?: boolean;
}

export const CheckboxList = forwardRef<FormElementRef, CheckboxListProps>(
  (
    {
      config,
      value = [],
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      options = [],
      className,
      touched,
      sourceUrl,
      queryParams,
      transform,
      sortType = null,
      showSelectAll,
      ...props
    },
    ref
  ) => {
    // Get showSelectAll from prop or config, default to false
    const shouldShowSelectAll = showSelectAll ?? config.showSelectAll ?? false;

    const {
      effectiveSourceUrl,
      effectiveColumnMap,
      effectiveQueryParams,
      isLoadingQueryParams,
    } = useReferenceBasedOptionSource({
      config,
      sourceUrl,
      queryParams,
    });

    const {
      options: urlOptions,
      isLoading: isLoadingOptions,
      error: optionsError,
    } = useOptionsFromUrl({
      sourceUrl: effectiveSourceUrl,
      enabled: Boolean(effectiveSourceUrl) && !isLoadingQueryParams,
      transform,
      queryParams: effectiveQueryParams,
      columnMap: effectiveColumnMap,
      skipLookupContext: true,
    });

    // Handle value - support both array of IDs and array of option objects
    // For backward compatibility, extract IDs if value contains objects
    const currentValueIds = extractIds(value);

    const selectAllCheckboxRef = useRef<HTMLButtonElement>(null);
    const language = useLanguageStore((s) => s.language);
    const defaultLang = getDefaultLanguage();

    // Get options from config if not provided directly, or use URL options
    const checkboxOptions: CheckboxListProps['options'] = effectiveSourceUrl
      ? urlOptions.map(opt => ({
        id: opt.id,
        label: (getOptionDisplayLabel(opt.label ?? opt.id, language ?? undefined, defaultLang) || opt.id) ?? '',
        value: opt.value ?? opt.id,
        disabled: opt.disabled,
        icon: opt.icon,
        color: opt.color,
      }))
      : options.length > 0
        ? options
        : ((config.options as CheckboxListProps['options']) ?? []);

    const normalizedOptions: NormalizedOption[] = sortNormalizedOptions(
      normalizeOptionArray(checkboxOptions),
      sortType
    );

    // Resolve current value to option objects (for backward compatibility with IDs)
    const resolvedValueObjects = React.useMemo(() => {
      if (!value || !Array.isArray(value)) return [];
      // Treat value as immutable for memoization; callers should not mutate in-place.
      return value
        .map((v: any) => {
          if (typeof v === 'object' && v !== null && (v.id || v.label)) {
            return v; // Already an option object
          }
          // If it's an ID, find the option object from normalizedOptions
          const id = typeof v === 'string' ? v : String(v);
          const option = normalizedOptions.find((opt) => opt.id === id);
          if (option) {
            return {
              id: option.id,
              label: option.label ?? option.id,
              icon: option.icon,
              color: option.color,
              disabled: option.disabled,
              value: option.value,
            };
          }
          return { id, label: id };
        })
        .filter(Boolean);
    }, [value, normalizedOptions]);

    // Get selectable options (not disabled)
    const selectableOptions = normalizedOptions.filter(opt => !opt.disabled);
    const selectableOptionIds = selectableOptions.map(opt => opt.id);

    // Helper to convert IDs to option objects for saving
    const convertIdsToOptionObjects = React.useCallback((ids: string[]): NormalizedOption[] => {
      return ids.map((id: string) => {
        const option = normalizedOptions.find((opt) => opt.id === id);
        if (option) {
          return {
            id: option.id,
            label: option.label ?? option.id,
            icon: option.icon,
            color: option.color,
            disabled: option.disabled,
            value: option.value,
          };
        }
        return { id, label: id };
      });
    }, [normalizedOptions]);

    // Calculate select all state using IDs
    const selectedSelectableCount = selectableOptionIds.filter(id => currentValueIds.includes(id)).length;
    const isAllSelected = selectableOptions.length > 0 && selectedSelectableCount === selectableOptions.length;
    const isIndeterminate = selectedSelectableCount > 0 && selectedSelectableCount < selectableOptions.length;

    // Handle select all/deselect all - save as option objects
    const handleSelectAll = (checked: boolean) => {
      if (checked) {
        // Select all selectable options - save as option objects
        const newIds = Array.from(new Set([...currentValueIds, ...selectableOptionIds]));
        const newValue = convertIdsToOptionObjects(newIds);
        onChange?.(newValue);
      } else {
        // Deselect all selectable options - save as option objects
        const remainingIds = currentValueIds.filter((v: string) => !selectableOptionIds.includes(v));
        const newValue = convertIdsToOptionObjects(remainingIds);
        onChange?.(newValue);
      }
    };

    // Set indeterminate state on select all checkbox
    useEffect(() => {
      if (selectAllCheckboxRef.current && shouldShowSelectAll) {
        // Try to find the actual input element (could be nested in button)
        const checkbox = selectAllCheckboxRef.current.querySelector('input[type="checkbox"]') as HTMLInputElement;
        if (checkbox) {
          checkbox.indeterminate = isIndeterminate;
        } else {
          // If no input found, try to set on the element itself (in case it's a native checkbox)
          const element = selectAllCheckboxRef.current as any;
          if (element && typeof element.indeterminate !== 'undefined') {
            element.indeterminate = isIndeterminate;
          }
        }
      }
    }, [isIndeterminate, shouldShowSelectAll]);

    useImperativeHandle(ref, () => ({
      focus: () => {
        // Focus first checkbox
        const firstCheckbox = document.querySelector(`input[name="${config.name}"]`) as HTMLInputElement;
        firstCheckbox?.focus();
      },
      blur: () => {
        onBlur?.();
      },
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.([]),
      getValue: () => value,
      setValue: (newValue) => onChange?.(newValue),
    }));

    const handleCheckedChange = (
      option: NormalizedOption,
      checked: boolean
    ) => {
      if (checked) {
        // Add option - save as option object
        const newOptionObject = {
          id: option.id,
          label: option.label ?? option.id,
          icon: option.icon,
          color: option.color,
          disabled: option.disabled,
          value: option.value,
        };
        // Check if already exists (by ID) to avoid duplicates
        const existingIds = currentValueIds;
        if (!existingIds.includes(option.id)) {
          const newValue = [...resolvedValueObjects, newOptionObject];
          onChange?.(newValue);
        }
      } else {
        // Remove option - keep other option objects
        const newValue = resolvedValueObjects.filter((v: any) => {
          const vId = typeof v === 'string' ? v : (v?.id || v?.value || String(v));
          return vId !== option.id;
        });
        onChange?.(newValue);
      }
    };

    const fieldName = config.name || 'checkbox-list';
    const fieldLabel = resolveDisplayLabel(config.label, language ?? undefined, defaultLang);
    const fieldDescription = resolveDisplayLabel(
      config.description,
      language ?? undefined,
      defaultLang,
    ).trim();

    return (
      <div className={cn('w-full border border-slate-300 dark:border-slate-700 rounded-lg p-2', className)}>
        {fieldLabel && (
          <label htmlFor={fieldName} dir="auto" className={getLabelClasses({ error: Boolean(error), required })}>
            {fieldLabel}
          </label>
        )}
        {shouldShowSelectAll && !isLoadingOptions && !optionsError && normalizedOptions.length > 0 && (
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-200 dark:border-slate-700">
            <Checkbox
              id={`${fieldName}-select-all`}
              checked={isAllSelected}
              onCheckedChange={handleSelectAll}
              disabled={disabled || selectableOptions.length === 0}
              className={cn(
                error && "border-red-500 focus-visible:ring-red-500"
              )}
              ref={selectAllCheckboxRef}
            />
            <Label
              htmlFor={`${fieldName}-select-all`}
              className={cn(
                'text-sm font-medium cursor-pointer',
                error ? 'text-red-700' : 'text-slate-700',
                (disabled || selectableOptions.length === 0) && 'opacity-50 cursor-not-allowed'
              )}
            >
              Select All
            </Label>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {fieldDescription ? (
          <p className="text-xs text-slate-500">{fieldDescription}</p>
        ) : null}
        
        {isLoadingOptions ? (
          <div className="py-2 space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>
        ) : optionsError ? (
          <div className="text-xs text-red-600 py-2">{optionsError}</div>
        ) : (
          <div className="@container w-full min-w-0">
            <div className={cn(
              "grid gap-2 mt-2",
              "grid-cols-1 @md:grid-cols-2 @lg:grid-cols-3"
            )}>
              {normalizedOptions.map((option) => {
                const isChecked = currentValueIds.includes(option.id);
                const optionId = `${fieldName}-${option.id}`;

                return (
                  <div key={option.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={optionId}
                      name={fieldName}
                      checked={isChecked}
                      onCheckedChange={(checked) => handleCheckedChange(option, checked as boolean)}
                      onBlur={onBlur}
                      onFocus={onFocus}
                      disabled={disabled || option.disabled}
                      className={cn(
                        error && "border-red-500 focus-visible:ring-red-500"
                      )}
                    />
                    <Label
                      htmlFor={optionId}
                      className={cn(
                        'text-sm font-normal cursor-pointer m-0!',
                        error ? 'text-red-700' : 'text-slate-700',
                        (disabled || option.disabled) && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      {getOptionDisplayLabel(option.label ?? option.id, language ?? undefined, defaultLang)}
                  </Label>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>
    );
  }
);

CheckboxList.displayName = 'CheckboxList';
