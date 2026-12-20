'use client';

import React, { useMemo } from 'react';
import type { FormElementProps } from '../types';
import { RadioToggleList, type RadioToggleOption } from './RadioToggleList';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { useOptionsFromUrl } from '../hooks/useOptionsFromUrl';
import { useReferenceBasedOptionSource } from '../hooks/useReferenceBasedOptionSource';
import { normalizeOptionArray } from '../utils/option-normalizer';
import { sortNormalizedOptions } from '@/gradian-ui/shared/utils/sort-utils';
import { Skeleton } from '@/components/ui/skeleton';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

function extractOptionId(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    if (first && typeof first === 'object' && 'id' in first) {
      return String((first as { id?: string }).id ?? '').trim();
    }
  }
  if (typeof value === 'object' && value !== null && 'id' in value) {
    return String((value as { id?: string }).id ?? '').trim();
  }
  return '';
}

function getOptionDisplayLabel(raw: unknown, lang: string | undefined, defaultLang: string): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return resolveDisplayLabel(raw, lang, defaultLang);
  return resolveLocalizedField(raw as Parameters<typeof resolveLocalizedField>[0], lang ?? defaultLang, defaultLang);
}

export function RadioToggleInput({ config, value, onChange, disabled }: FormElementProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const {
    effectiveSourceUrl,
    effectiveColumnMap,
    effectiveQueryParams,
    isLoadingQueryParams,
  } = useReferenceBasedOptionSource({
    config,
    sourceUrl: config?.sourceUrl,
    queryParams: config?.queryParams,
  });

  const {
    options: urlOptions,
    isLoading: isLoadingOptions,
    error: optionsError,
  } = useOptionsFromUrl({
    sourceUrl: effectiveSourceUrl,
    enabled: Boolean(effectiveSourceUrl) && !isLoadingQueryParams,
    queryParams: effectiveQueryParams,
    columnMap: effectiveColumnMap,
    skipLookupContext: true,
  });

  const rawOptions = effectiveSourceUrl ? urlOptions : config?.options ?? [];

  const options = useMemo((): RadioToggleOption[] => {
    const normalized = sortNormalizedOptions(normalizeOptionArray(rawOptions), config?.sortType ?? null);
    return normalized
      .filter((opt) => opt?.id)
      .map((opt) => ({
        id: String(opt.id),
        label:
          getOptionDisplayLabel(opt.label ?? opt.id, language, defaultLang) || String(opt.id),
        description:
          getOptionDisplayLabel(
            (opt as { description?: unknown }).description,
            language,
            defaultLang,
          ) || undefined,
      }));
  }, [rawOptions, language, defaultLang, config?.sortType]);

  const selectedId = extractOptionId(value);

  if (isLoadingOptions) {
    return (
      <div className="space-y-2 py-1">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (optionsError) {
    return <div className="text-xs text-red-600 py-2">{optionsError}</div>;
  }

  if (options.length === 0) {
    return (
      <div className="text-xs text-slate-500">
        {getT(TRANSLATION_KEYS.MESSAGE_NO_OPTIONS_AVAILABLE, language, defaultLang)}
      </div>
    );
  }

  return (
    <RadioToggleList
      options={options}
      value={selectedId || null}
      onChange={(id) => {
        const match = options.find((o) => o.id === id);
        onChange?.(match ? [{ id: match.id, label: match.label }] : id);
      }}
      disabled={disabled}
      ariaLabel={
        resolveDisplayLabel(config?.label, language, defaultLang) || 'Select option'
      }
      maxHeightClassName="max-h-none"
    />
  );
}
