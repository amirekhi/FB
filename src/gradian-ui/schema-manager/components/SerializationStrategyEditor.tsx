'use client';

import { useEffect, useMemo, useState } from 'react';
import { Select as FormSelect } from '@/gradian-ui/form-builder/form-elements';
import { Switch } from '@/gradian-ui/form-builder/form-elements/components/Switch';
import { NumberInputAnimated } from '@/gradian-ui/form-builder/form-elements/components/NumberInputAnimated';
import type { SerializationStrategy } from '../types/form-schema';
import {
  DEFAULT_SERIALIZATION_STRATEGY,
  buildSerializationStrategyForSave,
  getDefaultSeqLengthFromPattern,
  normalizeSerializationStrategy,
  parsePatternString,
  patternHasSeqToken,
} from '../utils/serialization-strategy-utils';
import {
  SerializationPatternBuilder,
  patternItemsFromSegments,
  resetItemsFromStrategy,
  resetTokensFromItems,
  type PatternListItem,
  type ResetListItem,
} from './SerializationPatternBuilder';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

interface SerializationStrategyEditorProps {
  value: SerializationStrategy | null | undefined;
  onChange: (next: SerializationStrategy) => void;
  readonly?: boolean;
}

export function SerializationStrategyEditor({
  value,
  onChange,
  readonly = false,
}: SerializationStrategyEditorProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const normalized = useMemo(() => normalizeSerializationStrategy(value), [value]);

  const [companyIdFree, setCompanyIdFree] = useState(normalized.companyIdFree ?? false);
  const [calendar, setCalendar] = useState(normalized.calendar);
  const [seqLengthDefault, setSeqLengthDefault] = useState(() =>
    getDefaultSeqLengthFromPattern(normalized.pattern),
  );
  const [patternItems, setPatternItems] = useState<PatternListItem[]>(() =>
    patternItemsFromSegments(parsePatternString(normalized.pattern)),
  );
  const [resetItems, setResetItems] = useState<ResetListItem[]>(() =>
    resetItemsFromStrategy(normalized.resetStrategy),
  );

  useEffect(() => {
    const n = normalizeSerializationStrategy(value);
    setCompanyIdFree(n.companyIdFree ?? false);
    setCalendar(n.calendar);
    setSeqLengthDefault(getDefaultSeqLengthFromPattern(n.pattern));
    setPatternItems(patternItemsFromSegments(parsePatternString(n.pattern)));
    setResetItems(resetItemsFromStrategy(n.resetStrategy));
  }, [value]);

  const emitChange = (
    patch: Partial<{
      companyIdFree: boolean;
      calendar: typeof calendar;
      patternItems: PatternListItem[];
      resetItems: ResetListItem[];
      defaultSeqLength: number;
    }> = {},
  ) => {
    const next = buildSerializationStrategyForSave({
      companyIdFree: patch.companyIdFree ?? companyIdFree,
      calendar: patch.calendar ?? calendar,
      resetStrategy: resetTokensFromItems(patch.resetItems ?? resetItems),
      patternSegments: (patch.patternItems ?? patternItems).map((p) => p.segment),
      defaultSeqLength: patch.defaultSeqLength ?? seqLengthDefault,
    });
    onChange(next);
  };

  const handleCompanyIdFree = (checked: boolean) => {
    setCompanyIdFree(checked);
    emitChange({ companyIdFree: checked });
  };

  const handleCalendar = (v: string) => {
    const nextCal = v === 'shamsi' ? 'shamsi' : 'gregorian';
    setCalendar(nextCal);
    emitChange({ calendar: nextCal });
  };

  const handlePatternItems = (items: PatternListItem[]) => {
    setPatternItems(items);
    emitChange({ patternItems: items });
  };

  const handleResetItems = (items: ResetListItem[]) => {
    setResetItems(items);
    emitChange({ resetItems: items });
  };

  const handleSeqLengthDefault = (n: number) => {
    setSeqLengthDefault(n);
    emitChange({ defaultSeqLength: n });
  };

  const labels = {
    patternTokens: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PATTERN_TOKENS, language, defaultLang),
    patternArea: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PATTERN_AREA, language, defaultLang),
    patternHint: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PATTERN_HINT, language, defaultLang),
    resetArea: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_RESET_AREA, language, defaultLang),
    resetHint: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_RESET_HINT, language, defaultLang),
    addText: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_ADD_TEXT, language, defaultLang),
    preview: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_PREVIEW, language, defaultLang),
  };

  return (
    <div className="space-y-4">

      <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end">
        <div className="w-full md:w-auto md:min-w-[180px]">
          <FormSelect
            config={{
              name: 'serialization-calendar',
              label: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_CALENDAR, language, defaultLang),
            }}
            value={calendar}
            onValueChange={handleCalendar}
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

        <div className="w-full md:flex-1 md:min-w-[200px]">
          <Switch
            config={{
              name: 'company-id-free',
              label: getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_COMPANY_ID_FREE, language, defaultLang),
              description: getT(
                TRANSLATION_KEYS.SCHEMA_SERIALIZATION_COMPANY_ID_FREE_DESC,
                language,
                defaultLang,
              ),
            }}
            value={companyIdFree}
            onChange={handleCompanyIdFree}
            disabled={readonly}
          />
        </div>

        <div className="w-full md:w-auto">
          <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            {getT(TRANSLATION_KEYS.SCHEMA_SERIALIZATION_SEQ_LENGTH, language, defaultLang)}
          </p>
          <NumberInputAnimated
            value={seqLengthDefault}
            min={1}
            max={12}
            controlSize="sm"
            onChange={handleSeqLengthDefault}
          />
        </div>
      </div>

      {!readonly && (
        <SerializationPatternBuilder
          patternItems={patternItems}
          resetItems={resetItems}
          seqLengthDefault={seqLengthDefault}
          onPatternItemsChange={handlePatternItems}
          onResetItemsChange={handleResetItems}
          labels={labels}
        />
      )}

    </div>
  );
}

export function createDefaultEditorStrategy(): SerializationStrategy {
  return { ...DEFAULT_SERIALIZATION_STRATEGY };
}

export function validateSerializationStrategy(strategy: SerializationStrategy | null | undefined): string | null {
  const n = normalizeSerializationStrategy(strategy);
  if (!patternHasSeqToken(n.pattern)) {
    return 'Pattern must include a sequence token {seq} or {seq:N}.';
  }
  return null;
}
