'use client';

import React, { useMemo } from 'react';
import { FormElementProps } from '../types';
import { cn } from '@/gradian-ui/shared/utils';
import { getLabelClasses } from '../utils/field-styles';
import { BadgeRenderer } from '../utils/badge-viewer';
import type { BadgeItem } from '../utils/badge-viewer';
import { extractIds, normalizeOptionArray, NormalizedOption } from '../utils/option-normalizer';
import { useOptionsFromUrl } from '../hooks/useOptionsFromUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { Skeleton } from '@/components/ui/skeleton';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface BadgeSelectorProps extends FormElementProps {
  options?: Array<{ id?: string; label?: string; value?: string; disabled?: boolean; icon?: string; color?: string }>;
  sourceUrl?: string;
  queryParams?: Record<string, string | number | boolean | string[] | Array<{ fieldId: string; op?: string; value: unknown }>>;
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  allowMultiple?: boolean;
}

function toOptionObject(option: NormalizedOption): NormalizedOption {
  return {
    id: option.id,
    label: option.label ?? option.id,
    value: option.value,
    icon: option.icon,
    color: option.color,
    disabled: option.disabled,
  };
}

export const BadgeSelector: React.FC<BadgeSelectorProps> = ({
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
  options = [],
  sourceUrl,
  queryParams,
  transform,
  allowMultiple,
}) => {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const allowMany = Boolean(
    allowMultiple ??
      config?.allowMultiple ??
      config?.allowMultiselect ??
      config?.metadata?.allowMultiselect ??
      config?.metadata?.allowMultiple
  );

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

  const normalizedOptions = useMemo(
    () =>
      normalizeOptionArray(
        effectiveSourceUrl ? urlOptions : options.length > 0 ? options : config?.options ?? []
      ),
    [effectiveSourceUrl, urlOptions, options, config?.options]
  );

  const selectedIds = useMemo(() => extractIds(value), [value]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const badgeItems = useMemo<BadgeItem[]>(
    () =>
      normalizedOptions.map((option) => {
        const isSelected = selectedIdSet.has(option.id);
        return {
          id: option.id,
          label: resolveDisplayLabel(option.label ?? option.id, language, defaultLang) || option.id,
          icon: option.icon ? <IconRenderer iconName={option.icon} className="h-3 w-3" /> : undefined,
          color: isSelected ? 'violet' : 'secondary',
          original: option,
        };
      }),
    [normalizedOptions, selectedIdSet, language, defaultLang]
  );

  const handleBadgeClick = (item: BadgeItem) => {
    if (disabled || readOnly) return;
    const clickedId = item.id;
    const clickedOption = normalizedOptions.find((opt) => opt.id === clickedId);
    if (!clickedOption) return;

    const currentlySelected = selectedIdSet.has(clickedId);
    if (allowMany) {
      if (currentlySelected) {
        const next = normalizeOptionArray(value).filter((entry) => entry.id !== clickedId);
        onChange?.(next.map(toOptionObject));
      } else {
        const next = [...normalizeOptionArray(value), toOptionObject(clickedOption)];
        onChange?.(next);
      }
      return;
    }

    if (currentlySelected) {
      onChange?.(null);
      return;
    }
    onChange?.(toOptionObject(clickedOption));
  };

  const fieldName = config?.name || 'badge-selector';
  const fieldLabel = resolveDisplayLabel(config?.label, language, defaultLang);
  const selectedCount = selectedIds.length;

  return (
    <div className={cn('w-full space-y-2', className)}>
      {fieldLabel && (
        <label htmlFor={fieldName} dir="auto" className={getLabelClasses({ error: Boolean(error), required, disabled: disabled || readOnly })}>
          {fieldLabel}
        </label>
      )}

      <div
        id={fieldName}
        className={cn(
          'min-h-16 rounded-2xl border border-dashed bg-slate-50/80 p-3 shadow-none dark:bg-[#15121a]',
          error
            ? 'border-red-300/70 ring-1 ring-red-200/40 dark:border-red-900/50 dark:ring-red-950/30'
            : 'border-slate-300/70 dark:border-white/10',
          (disabled || readOnly) && 'opacity-60'
        )}
        onBlur={onBlur}
        onFocus={onFocus}
      >
        {isLoadingOptions ? (
          <BadgeSelectorSkeleton />
        ) : optionsError ? (
          <p className="text-xs text-red-600 dark:text-red-400">{optionsError}</p>
        ) : badgeItems.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No items available.</p>
        ) : (
          <BadgeRenderer
            items={badgeItems}
            maxBadges={0}
            animate={false}
            badgeVariant="secondary"
            onBadgeClick={handleBadgeClick}
            isItemClickable={(item) => {
              if (disabled || readOnly) return false;
              const option = normalizedOptions.find((opt) => opt.id === item.id);
              return !option?.disabled;
            }}
          />
        )}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {allowMany ? `${selectedCount} selected` : selectedCount > 0 ? '1 selected' : 'Nothing selected'}
      </p>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const BadgeSelectorSkeleton: React.FC = () => {
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: 6 }).map((_, idx) => (
        <Skeleton key={idx} className="h-6 w-20 rounded-full" />
      ))}
    </div>
  );
};

BadgeSelector.displayName = 'BadgeSelector';
