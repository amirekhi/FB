'use client';

import { useMemo } from 'react';
import { CheckboxList, Select as FormSelect } from '@/gradian-ui/form-builder/form-elements';
import type { FormSchema, UniquenessStrategy } from '../types/form-schema';
import {
  buildUniquenessFieldOptions,
  normalizeUniquenessStrategy,
  scopeUsesDateDimension,
  UNIQUENESS_SCOPE_DIMENSIONS,
} from '../utils/uniqueness-strategy-utils';
import { extractIds } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

interface UniquenessStrategyEditorProps {
  value: UniquenessStrategy | null | undefined;
  onChange: (next: UniquenessStrategy) => void;
  schema: Pick<FormSchema, 'fields'>;
  readonly?: boolean;
}

export function UniquenessStrategyEditor({
  value,
  onChange,
  schema,
  readonly = false,
}: UniquenessStrategyEditorProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const strategy = useMemo(() => normalizeUniquenessStrategy(value), [value]);

  const fieldOptions = useMemo(
    () => buildUniquenessFieldOptions(schema, language, defaultLang),
    [schema, language, defaultLang],
  );

  const caseInsensitiveOptions = useMemo(
    () =>
      fieldOptions.filter((opt) => strategy.fields.includes(opt.id)),
    [fieldOptions, strategy.fields],
  );

  const scopeOptions = useMemo(
    () =>
      UNIQUENESS_SCOPE_DIMENSIONS.map((dim) => ({
        id: dim.id,
        label: getT(
          dim.id === 'year'
            ? TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE_YEAR
            : dim.id === 'month'
              ? TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE_MONTH
              : dim.id === 'day'
                ? TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE_DAY
                : TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE_COMPANY,
          language,
          defaultLang,
        ),
      })),
    [language, defaultLang],
  );

  const emit = (patch: Partial<UniquenessStrategy>) => {
    const nextFields = patch.fields ?? strategy.fields;
    const nextCaseInsensitive = (patch.caseInsensitiveFields ?? strategy.caseInsensitiveFields ?? [])
      .filter((name) => nextFields.includes(name));
    const nextScope = patch.scopeStrategy ?? strategy.scopeStrategy ?? [];
    const nextCalendar =
      patch.calendar !== undefined ? patch.calendar : strategy.calendar;

    onChange(
      normalizeUniquenessStrategy({
        enabled: strategy.enabled,
        fields: nextFields,
        caseInsensitiveFields: nextCaseInsensitive,
        scopeStrategy: nextScope,
        calendar: nextCalendar,
      }),
    );
  };

  const fieldsValue = strategy.fields.map((id) => ({ id, label: id }));
  const caseInsensitiveValue = (strategy.caseInsensitiveFields ?? []).map((id) => ({
    id,
    label: id,
  }));
  const scopeValue = (strategy.scopeStrategy ?? []).map((id) => ({ id, label: id }));
  const showCalendar = scopeUsesDateDimension(strategy.scopeStrategy);

  return (
    <div className="space-y-4">
      <CheckboxList
        config={{
          name: 'uniqueness-fields',
          label: getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_FIELDS, language, defaultLang),
          description: getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_FIELDS_DESC, language, defaultLang),
        }}
        options={fieldOptions}
        value={fieldsValue}
        onChange={(selection) => {
          const ids = extractIds(selection);
          emit({ fields: ids });
        }}
        disabled={readonly}
      />

      {strategy.fields.length > 0 && (
        <CheckboxList
          config={{
            name: 'uniqueness-case-insensitive',
            label: getT(
              TRANSLATION_KEYS.SCHEMA_UNIQUENESS_CASE_INSENSITIVE,
              language,
              defaultLang,
            ),
            description: getT(
              TRANSLATION_KEYS.SCHEMA_UNIQUENESS_CASE_INSENSITIVE_DESC,
              language,
              defaultLang,
            ),
          }}
          options={caseInsensitiveOptions}
          value={caseInsensitiveValue}
          onChange={(selection) => {
            emit({ caseInsensitiveFields: extractIds(selection) });
          }}
          disabled={readonly}
        />
      )}

      <CheckboxList
        config={{
          name: 'uniqueness-scope',
          label: getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE, language, defaultLang),
          description: getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_SCOPE_DESC, language, defaultLang),
        }}
        options={scopeOptions}
        value={scopeValue}
        onChange={(selection) => {
          emit({
            scopeStrategy: extractIds(selection) as UniquenessStrategy['scopeStrategy'],
          });
        }}
        disabled={readonly}
      />

      {showCalendar && (
        <div className="w-full md:w-auto md:min-w-[180px]">
          <FormSelect
            config={{
              name: 'uniqueness-calendar',
              label: getT(TRANSLATION_KEYS.SCHEMA_UNIQUENESS_CALENDAR, language, defaultLang),
            }}
            value={strategy.calendar ?? 'shamsi'}
            onValueChange={(v) => {
              emit({ calendar: v === 'gregorian' ? 'gregorian' : 'shamsi' });
            }}
            options={[
              {
                id: 'gregorian',
                label: getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_GREGORIAN, language, defaultLang),
              },
              {
                id: 'shamsi',
                label: getT(TRANSLATION_KEYS.DATE_PICKER_CALENDAR_PERSIAN, language, defaultLang),
              },
            ]}
            disabled={readonly}
          />
        </div>
      )}
    </div>
  );
}
