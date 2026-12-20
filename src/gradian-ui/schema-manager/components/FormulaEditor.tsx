'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FormField, FormSchema } from '../types/form-schema';
import type { RelationCalculationSpec } from '@/gradian-ui/shared/types/relation-calculation-spec';
import { FormulaBuilder } from './FormulaBuilder';
import { FormulaInput } from '@/gradian-ui/formula-engine';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { Switch, TextInput } from '@/gradian-ui/form-builder/form-elements';
import { TranslationDialog, type TranslationValue } from '@/gradian-ui/form-builder/form-elements/components/TranslationDialog';
import { TranslationButton } from '@/gradian-ui/form-builder/form-elements/components/TranslationButton';
import { NumberInputAnimated } from '@/gradian-ui/form-builder/form-elements/components/NumberInputAnimated';
import {
  resolveFieldDecimalPointIsMandatory,
  resolveShowThousandSeparator,
} from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';
import {
  parseFormulaString,
  validateFormulaSegments,
} from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import {
  getDefaultLanguage,
  getT,
  isTranslationArray,
  resolveFromTranslationsArray,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import { translationLockedVisualClasses } from '@/gradian-ui/form-builder/form-elements/utils/field-styles';

function parseFormDataFieldRef(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const match = raw.trim().match(/^\{\{formData\.([^}]+)\}\}$/);
  return match?.[1]?.trim() || undefined;
}

function buildFormDataFieldRef(fieldName: string): string {
  return `{{formData.${fieldName}}}`;
}
export interface FormulaEditorPatch {
  formula?: string;
  formulaConfig?: FormField['formulaConfig'];
  validation?: FormField['validation'];
}

export interface FormulaEditorProps {
  formula?: string;
  formulaConfig?: FormField['formulaConfig'];
  validation?: FormField['validation'];
  fieldName?: string;
  allSchemaFields: FormField[];
  currentFieldId?: string;
  schemaId?: string;
  listRelationCalculations?: RelationCalculationSpec[];
  fieldLayoutSchema?: Pick<FormSchema, 'fields' | 'sections' | 'wizards'>;
  onChange: (patch: FormulaEditorPatch) => void;
}

export function FormulaEditor({
  formula,
  formulaConfig,
  validation,
  fieldName,
  allSchemaFields,
  currentFieldId,
  schemaId,
  listRelationCalculations,
  fieldLayoutSchema,
  onChange,
}: FormulaEditorProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const [rawOpen, setRawOpen] = useState(false);
  const [localFormula, setLocalFormula] = useState(formula ?? '');
  const [unitTranslationOpen, setUnitTranslationOpen] = useState(false);

  useEffect(() => {
    setLocalFormula(formula ?? '');
  }, [formula]);

  const validationError = useMemo(() => {
    const items = parseFormulaString(localFormula);
    return validateFormulaSegments(items, { currentFieldName: fieldName });
  }, [localFormula, fieldName]);

  const handleFormulaChange = useCallback(
    (next: string) => {
      setLocalFormula(next);
      onChange({ formula: next });
    },
    [onChange],
  );

  const decimalPoints =
    typeof validation?.decimalPoints === 'number' ? validation.decimalPoints : 2;
  const showThousandSeparator = resolveShowThousandSeparator({ validation });
  const decimalPointIsMandatory = resolveFieldDecimalPointIsMandatory({ validation });

  const patchValidation = (patch: NonNullable<FormField['validation']>) =>
    onChange({ validation: { ...validation, ...patch } });

  const validationFieldOptions = useMemo(() => {
    return allSchemaFields
      .filter((f) => {
        if (f.inactive || f.hidden) return false;
        if (currentFieldId && f.id === currentFieldId) return false;
        if (fieldName && f.name === fieldName) return false;
        return Boolean(f.name?.trim());
      })
      .map((f) => ({
        value: f.name,
        label: resolveSchemaFieldLabel(f, language, defaultLang) || f.name,
      }));
  }, [allSchemaFields, currentFieldId, fieldName, language, defaultLang]);

  const equalFieldName = parseFormDataFieldRef(validation?.equal);
  const equalWhenFieldName = parseFormDataFieldRef(validation?.equalWhen);

  const unitValue = formulaConfig?.unit;
  const unitIsTranslationArray = isTranslationArray(unitValue);
  const unitDisplayValue = unitIsTranslationArray
    ? resolveFromTranslationsArray(unitValue, language, defaultLang)
    : typeof unitValue === 'string'
      ? unitValue
      : '';

  const handleUnitChange = (next: string) => {
    onChange({
      formulaConfig: { ...formulaConfig, unit: next.trim() ? next : undefined },
    });
  };

  const handleUnitTranslationChange = (arr: Array<Record<string, string>>) => {
    onChange({
      formulaConfig: { ...formulaConfig, unit: arr.length ? arr : undefined },
    });
  };

  return (
    <div className="space-y-4" dir="ltr">
      {validationError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {validationError}
        </div>
      )}

      <FormulaBuilder
        formula={localFormula}
        allSchemaFields={allSchemaFields}
        currentFieldId={currentFieldId}
        currentFieldName={fieldName}
        schemaId={schemaId}
        listRelationCalculations={listRelationCalculations}
        fieldLayoutSchema={fieldLayoutSchema}
        onFormulaChange={handleFormulaChange}
        validation={validation}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_FORMAT, language, defaultLang)}
          </p>
          <Select
            value={formulaConfig?.format ?? 'number'}
            onValueChange={(format) =>
              onChange({
                formulaConfig: {
                  ...formulaConfig,
                  format: format as 'number' | 'currency' | 'percentage' | 'text',
                },
              })
            }
            options={[
              { value: 'number', label: 'Number' },
              { value: 'currency', label: 'Currency' },
              { value: 'percentage', label: 'Percentage' },
              { value: 'text', label: 'Text' },
            ]}
          />
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DECIMALS, language, defaultLang)}
          </p>
          <NumberInputAnimated
            value={decimalPoints}
            min={0}
            max={12}
            controlSize="sm"
            onChange={(n) => patchValidation({ decimalPoints: n })}
          />
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_UNIT, language, defaultLang)}
          </p>
          <div className="relative">
            <TextInput
              config={{
                name: 'formula-unit',
                label: undefined,
                readOnly: unitIsTranslationArray,
              }}
              value={unitDisplayValue}
              onChange={handleUnitChange}
              className={cn('h-9 pe-10', unitIsTranslationArray && translationLockedVisualClasses)}
              placeholder="kg, m², {{formData.currency.icon}}"
            />
            <div className="absolute end-1 top-1/2 -translate-y-1/2">
              <TranslationButton onClick={() => setUnitTranslationOpen(true)} mode="edit" />
            </div>
          </div>
          <TranslationDialog
            open={unitTranslationOpen}
            onOpenChange={setUnitTranslationOpen}
            value={(unitValue ?? '') as TranslationValue}
            onChange={handleUnitTranslationChange}
            title={getT(TRANSLATION_KEYS.SCHEMA_FORMULA_UNIT, language, defaultLang)}
            defaultLanguage={defaultLang}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-700 dark:bg-slate-950/50">
          <Switch
            config={{ name: 'formula-show-thousand-separator', label: 'Show Thousand Separator' }}
            checked={showThousandSeparator}
            onChange={(checked) =>
              patchValidation({ showThousandSeparator: checked ? true : false })
            }
          />
          <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            Format numbers with thousand separators (e.g., 1,000).
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-700 dark:bg-slate-950/50">
          <Switch
            config={{ name: 'formula-fixed-decimals', label: 'Fixed Decimal Width' }}
            checked={decimalPointIsMandatory}
            onChange={(checked) =>
              patchValidation({ decimalPointIsMandatory: checked ? true : undefined })
            }
          />
          <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            Always show exactly the configured decimal places (e.g. 12.50000).
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-700 dark:bg-slate-950/50 space-y-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">Cross-field validation</p>
          <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            Optionally require this calculated value to match another field when a condition field has data.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Must equal field</p>
            <Select
              value={equalFieldName ?? '__none__'}
              onValueChange={(field) =>
                patchValidation({
                  equal: field === '__none__' ? undefined : buildFormDataFieldRef(field),
                })
              }
              options={[
                { value: '__none__', label: 'None' },
                ...validationFieldOptions,
              ]}
            />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Apply when field has data</p>
            <Select
              value={equalWhenFieldName ?? '__none__'}
              onValueChange={(field) =>
                patchValidation({
                  equalWhen: field === '__none__' ? undefined : buildFormDataFieldRef(field),
                })
              }
              options={[
                { value: '__none__', label: 'Always' },
                ...validationFieldOptions,
              ]}
            />
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">Validation message</p>
          <TextInput
            config={{ name: 'formula-validation-caption', label: undefined }}
            value={
              typeof validation?.caption === 'string'
                ? validation.caption
                : ''
            }
            onChange={(next) =>
              patchValidation({ caption: next.trim() ? next.trim() : undefined })
            }
            placeholder="Total quantity must match line quantity"
            className="h-9"
          />
        </div>
      </div>

      <div>
        <button
          type="button"
          className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
          onClick={() => setRawOpen((v) => !v)}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform', rawOpen && 'rotate-180')} />
          {getT(TRANSLATION_KEYS.SCHEMA_FORMULA_RAW_TOGGLE, language, defaultLang)}
        </button>
        {rawOpen && (
          <FormulaInput
            value={localFormula}
            onChange={handleFormulaChange}
            fieldName={fieldName ?? 'formula'}
            formData={{}}
            showPreview
            decimalPoints={decimalPoints}
          />
        )}
      </div>
    </div>
  );
}
