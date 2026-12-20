'use client';

import { useMemo } from 'react';
import type { FormField } from '../types/form-schema';
import { parseFormulaString } from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import { formulaItemsToNaturalLanguage } from '@/gradian-ui/formula-engine/utils/formula-natural-language';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';

export interface FormulaFieldSummaryProps {
  formula?: string;
  formulaConfig?: FormField['formulaConfig'];
  fieldName?: string;
  allSchemaFields: FormField[];
  onEdit: () => void;
  className?: string;
}

export function FormulaFieldSummary({
  formula,
  allSchemaFields,
  onEdit,
  className,
}: FormulaFieldSummaryProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const summary = useMemo(() => {
    if (!formula?.trim()) {
      return getT(TRANSLATION_KEYS.SCHEMA_FORMULA_EMPTY, language, defaultLang);
    }
    const items = parseFormulaString(formula);
    return formulaItemsToNaturalLanguage(items, allSchemaFields, language, defaultLang) || formula;
  }, [formula, allSchemaFields, language, defaultLang]);

  return (
    <button
      type="button"
      onClick={onEdit}
      className={cn(
        'w-full text-left rounded-xl border border-amber-100 bg-white/80 px-3 py-2.5 text-sm',
        'hover:bg-amber-50/80 transition-colors dark:border-amber-900/40 dark:bg-slate-950/50 dark:hover:bg-amber-950/20',
        className,
      )}
    >
      <p className="text-xs text-slate-500 mb-0.5">
        {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_SUMMARY_LABEL, language, defaultLang)}
      </p>
      <p className="font-medium text-slate-800 dark:text-slate-100 truncate">{summary}</p>
      {formula?.trim() && (
        <p className="text-[11px] font-mono text-slate-400 mt-1 truncate" dir="ltr">
          {formula}
        </p>
      )}
    </button>
  );
}
