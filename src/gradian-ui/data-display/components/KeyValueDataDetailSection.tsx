'use client';

import React, { useMemo } from 'react';

import { KeyValueChecklistDisplay } from '@/gradian-ui/data-display/table/utils/key-value-checklist-display';
import { CardContent, CardHeader, CardTitle, CardWrapper } from '@/gradian-ui/data-display/card/components/CardWrapper';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { extractKeyValueDataFieldValues } from '@/gradian-ui/shared/utils/key-value-data-display.util';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

const KV_VALUES_FIELD = {
  id: '__kv-field-values',
  name: '__kvFieldValues',
  component: 'key-value-input',
} as const;

export interface KeyValueDataDetailSectionProps {
  schema: FormSchema;
  data: Record<string, unknown>;
  disableAnimation?: boolean;
  className?: string;
}

export function KeyValueDataDetailSection({
  schema,
  data,
  className,
}: KeyValueDataDetailSectionProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const sectionTitle = getT(
    TRANSLATION_KEYS.DETAIL_KEY_VALUE_DATA_FIELD_VALUES,
    language,
    defaultLang,
  );

  const valuesMap = useMemo(() => extractKeyValueDataFieldValues(data), [data]);
  const hasValues = Object.keys(valuesMap).length > 0;
  const checklistGroupId = String(data.checklistGroupId ?? '').trim();

  if (!hasValues && !checklistGroupId) {
    return null;
  }

  return (
    <CardWrapper
      config={{
        id: 'key-value-data-field-values',
        name: sectionTitle,
        styling: { variant: 'default', size: 'md' },
      }}
      className={className}
    >
      <CardHeader className="bg-slate-50/50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 rounded-t-xl">
        <CardTitle className="text-base font-semibold text-slate-900 dark:text-slate-200">
          {sectionTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <KeyValueChecklistDisplay
          field={KV_VALUES_FIELD}
          row={data}
          rawFieldValue={valuesMap}
          density="card"
          checklistGroupField="checklistGroupId"
          isRepeating={false}
          schema={schema}
        />
      </CardContent>
    </CardWrapper>
  );
}
