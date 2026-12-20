'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Calculator, CheckCircle2, AlertCircle, Copy, Check } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { useFormulaEvaluation } from '../hooks/useFormulaEvaluation';
import { extractFormulaDependencies } from '../utils/formula-parser';
import { formatFormulaResult, type FormulaResultFormat } from '../utils/format-formula-result';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useAggregationTypes } from '@/gradian-ui/shared/hooks/use-aggregation-types';
import { FormulaMathNotation } from './FormulaMathNotation';
import { useKatexHtml } from '../hooks/useKatexHtml';
import { parseFormulaString } from '../utils/formula-segment-utils';
import { formulaItemsToNaturalLanguage } from '../utils/formula-natural-language';
import {
  formatModuloOperatorForPlainText,
  resolveFormulaFieldNameToDisplayLabel,
} from '../utils/formula-visualization';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';

function FormulaCopyButton({ content, label }: { content: string; label: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-6 w-6 p-0"
      onClick={handleCopy}
      title={label}
      aria-label={label}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
    </Button>
  );
}

export interface FormulaViewDialogProps {
  formula: string;
  /** Pre-rendered KaTeX HTML (optional; prefer `katexTex` for lazy load). */
  katexHtml?: string | null;
  /** TeX source — KaTeX loads only when the dialog opens. */
  katexTex?: string | null;
  /** Plain-text math notation with field labels (fallback when KaTeX is unavailable). */
  plainNotation?: string | null;
  result?: unknown;
  error?: string | null;
  dependencies?: string[];
  disabled?: boolean;
  className?: string;
  /** Decimal places from `field.validation.decimalPoints` (use `resolveFieldDecimalPoints(field)`). */
  decimalPoints?: number;
  format?: FormulaResultFormat;
  /** Schema used to resolve translated field labels (falls back to form context store). */
  formSchema?: FormSchema | null;
}

/** Icon-only trigger that opens the formula details dialog (for use beside field actions). */
export const FormulaViewDialog: React.FC<FormulaViewDialogProps> = ({
  formula,
  katexHtml,
  katexTex,
  plainNotation,
  result,
  error,
  dependencies = [],
  disabled = false,
  className,
  decimalPoints = 2,
  format = 'number',
  formSchema: formSchemaProp,
}) => {
  const [open, setOpen] = useState(false);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const storeFormSchema = useDynamicFormContextStore((s) => s.formSchema);
  const formSchema = formSchemaProp ?? storeFormSchema ?? null;
  const lazyKatexHtml = useKatexHtml(katexTex, {
    enabled: open && !katexHtml && Boolean(katexTex),
  });
  const resolvedKatexHtml = katexHtml ?? lazyKatexHtml;

  const t = useCallback(
    (key: string, fallback: string) => getT(key, language, defaultLang) || fallback,
    [language, defaultLang],
  );

  const humanReadableFormula = useMemo(() => {
    if (!formula.trim()) return '';
    const items = parseFormulaString(formula);
    const fields = formSchema?.fields ?? [];
    return formulaItemsToNaturalLanguage(items, fields, language, defaultLang) || formula;
  }, [formula, formSchema, language, defaultLang]);

  const resolvedPlainNotation = useMemo(() => {
    if (plainNotation) return plainNotation;
    if (!humanReadableFormula) return null;
    return formatModuloOperatorForPlainText(humanReadableFormula);
  }, [plainNotation, humanReadableFormula]);

  const title = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_TITLE, 'Formula Details');
  const formulaLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_CANVAS, 'Formula');
  const rawLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_RAW, 'Raw formula');
  const resultLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_RESULT, 'Result');
  const depsLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_DEPENDENCIES, 'Dependencies');
  const errorLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_ERROR, 'Error');
  const mathLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_MATH, 'Mathematical Notation');
  const viewLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_VIEW, 'View formula');
  const copyLabel = t(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_COPY, 'Copy formula');

  if (!formula.trim()) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn('no-print h-6 w-6 p-0', className)}
          disabled={disabled}
          title={viewLabel}
          aria-label={viewLabel}
        >
          <Calculator className="h-4 w-4 text-slate-400 dark:text-slate-500" />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(560px,90vw)] max-w-[90vw] min-w-0 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 p-4 sm:p-6 rounded-2xl overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2 min-w-0 max-w-full">
          <div className="min-w-0 max-w-full">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{formulaLabel}</div>
              <FormulaCopyButton content={formula} label={copyLabel} />
            </div>
            <div
              dir="auto"
              className="formula-details-formula text-sm bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-3 rounded-xl block max-w-full min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-sans border border-slate-200 dark:border-slate-700"
            >
              {humanReadableFormula}
            </div>
            {humanReadableFormula !== formula && (
              <p className="mt-1.5 text-[11px] font-mono text-slate-400 truncate" dir="ltr" title={formula}>
                <span className="font-sans me-1">{rawLabel}:</span>
                {formula}
              </p>
            )}
          </div>

          <FormulaMathNotation
            katexHtml={resolvedKatexHtml}
            plainNotation={resolvedPlainNotation}
            title={mathLabel}
          />

          {result !== null && result !== undefined && !error && (
            <div>
              <div className="text-xs font-semibold mb-2 text-slate-900 dark:text-slate-100">{resultLabel}</div>
              <div className="text-lg font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-200 dark:border-green-800">
                {formatFormulaResult(result, { decimalPoints, format })}
              </div>
            </div>
          )}

          {dependencies.length > 0 && (
            <div>
              <div className="text-xs font-semibold mb-2 text-slate-900 dark:text-slate-100">{depsLabel}</div>
              <div className="flex flex-wrap gap-1">
                {dependencies.map((dep) => {
                  const depLabel = resolveFormulaFieldNameToDisplayLabel(
                    dep,
                    formSchema,
                    language,
                    defaultLang,
                  );
                  return (
                    <span
                      key={dep}
                      className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 px-2 py-1 rounded-lg border border-blue-200 dark:border-blue-800"
                      title={dep !== depLabel ? dep : undefined}
                    >
                      {depLabel}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div>
              <div className="text-xs font-semibold mb-2 text-red-600 dark:text-red-400">{errorLabel}</div>
              <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl border border-red-200 dark:border-red-800">
                {error}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

FormulaViewDialog.displayName = 'FormulaViewDialog';

export interface FormulaInputProps {
  value?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  placeholder?: string;
  fieldName: string;
  formData?: Record<string, any>;
  referenceData?: Record<string, any[]>;
  showPreview?: boolean;
  /** Decimal places for preview/result display (from field validation.decimalPoints). */
  decimalPoints?: number;
}

/**
 * Formula Input Component
 * Provides a text input with formula editing capabilities, autocomplete, and live preview
 */
export const FormulaInput: React.FC<FormulaInputProps> = ({
  value = '',
  onChange,
  onBlur,
  onFocus,
  error,
  disabled = false,
  required = false,
  className,
  placeholder = 'Enter formula (e.g., {{formData.price}} * {{formData.quantity}})',
  fieldName,
  formData,
  referenceData,
  showPreview = true,
  decimalPoints = 2,
}) => {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [localValue, setLocalValue] = useState(value);

  // Get form schema for field suggestions
  const formSchema = useDynamicFormContextStore((s) => s.formSchema);
  const { aggregationTypes } = useAggregationTypes();

  const aggregations = useMemo(() => {
    if (aggregationTypes.length > 0) {
      return aggregationTypes.map((agg) => ({
        label: agg.title || agg.name,
        value: `.${agg.name}`,
        description: agg.description ?? agg.title,
      }));
    }
    return [
      { label: 'Sum', value: '.sum', description: 'Sum of all values' },
      { label: 'Average', value: '.avg', description: 'Average of all values' },
      { label: 'Min', value: '.min', description: 'Minimum value' },
      { label: 'Max', value: '.max', description: 'Maximum value' },
      { label: 'Count', value: '.count', description: 'Count of items' },
      { label: 'Count Distinct', value: '.countdistinct', description: 'Count of unique values' },
      { label: 'Std Dev', value: '.stdev', description: 'Standard deviation' },
    ];
  }, [aggregationTypes]);

  // Evaluate formula for preview
  const evaluation = useFormulaEvaluation({
    formula: localValue,
    fieldName,
    formData,
    referenceData,
    enabled: showPreview && localValue.trim() !== ''
  });

  // Extract dependencies
  const dependencies = useMemo(() => {
    return extractFormulaDependencies(localValue);
  }, [localValue]);

  // Get available fields for autocomplete
  const availableFields = useMemo(() => {
    if (!formSchema?.fields) return [];
    
    return formSchema.fields
      .filter(field => field.name && field.name !== fieldName)
      .map(field => ({
        name: field.name,
        label: field.label || field.name,
        type: field.component
      }));
  }, [formSchema, fieldName]);

  // Handle input change
  const handleChange = useCallback((newValue: string) => {
    setLocalValue(newValue);
    onChange?.(newValue);
  }, [onChange]);

  // Insert variable at cursor position
  const insertVariable = useCallback((variable: string) => {
    const input = document.getElementById(`formula-input-${fieldName}`) as HTMLTextAreaElement;
    if (!input) return;

    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const text = localValue;
    const newText = text.substring(0, start) + variable + text.substring(end);
    
    handleChange(newText);
    
    // Restore cursor position after variable
    setTimeout(() => {
      input.focus();
      const newPos = start + variable.length;
      input.setSelectionRange(newPos, newPos);
    }, 0);
  }, [localValue, handleChange, fieldName]);

  // Available context variables
  const contextVariables = [
    { label: 'Form Data', value: '{{formData.', description: 'Access form field values' },
    { label: 'Reference', value: '{{reference.', description: 'Access picker field aggregations' },
    { label: 'Page Data', value: '{{pageData.', description: 'Access URL and query parameters' },
    { label: 'User Data', value: '{{userData.', description: 'Access current user data' }
  ];

  // Available aggregations (from aggregation-types registry when available)
  // aggregations defined above via useAggregationTypes

  return (
    <div className={cn('space-y-2', className)}>
      <div className="relative">
        <Textarea
          id={`formula-input-${fieldName}`}
          value={localValue}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={onBlur}
          onFocus={onFocus}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          dir="ltr"
          className={cn(
            'font-mono text-sm text-left',
            error && 'border-red-500 focus-visible:ring-red-500',
            evaluation.error && 'border-orange-500'
          )}
          rows={3}
        />
        
        {/* Formula helper button */}
        <Popover open={isEditorOpen} onOpenChange={setIsEditorOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="no-print absolute right-2 top-2 h-6 w-6 p-0"
              disabled={disabled}
            >
              <Calculator className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96 p-4" align="end">
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold mb-2">Context Variables</h4>
                <div className="space-y-1">
                  {contextVariables.map((ctx) => (
                    <div key={ctx.value} className="text-xs">
                      <code className="bg-slate-100 px-1 py-0.5 rounded">{ctx.value + 'fieldName' + '}}'}</code>
                      <span className="text-slate-500 ml-2">{ctx.description}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-2">Available Fields</h4>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {availableFields.map((field) => (
                    <Button
                      key={field.name}
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto py-1 px-2 text-xs justify-start"
                      onClick={() => insertVariable(`{{formData.${field.name}}}`)}
                    >
                      <code>{field.name}</code>
                      <span className="text-slate-500 ml-2">{resolveDisplayLabel(field.label)}</span>
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-2">Aggregations (for references)</h4>
                <div className="space-y-1">
                  {aggregations.map((agg) => (
                    <div key={agg.value} className="text-xs">
                      <code className="bg-slate-100 px-1 py-0.5 rounded">{`{{reference.fieldName${agg.value}}}`}</code>
                      <span className="text-slate-500 ml-2">{agg.description}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold mb-2">Operators</h4>
                <div className="flex gap-2 flex-wrap">
                  {['+', '-', '*', '/', '%', '^'].map((op) => (
                    <code key={op} className="bg-slate-100 px-2 py-1 rounded text-sm">{op}</code>
                  ))}
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Preview and dependencies */}
      {showPreview && localValue.trim() !== '' && (
        <div className="space-y-2">
          {/* Evaluation result */}
          {evaluation.error ? (
            <div className="flex items-center gap-2 text-sm text-orange-600">
              <AlertCircle className="h-4 w-4" />
              <span>{evaluation.error}</span>
            </div>
          ) : evaluation.value !== null ? (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle2 className="h-4 w-4" />
              <span>Result: <strong>{formatFormulaResult(evaluation.value, { decimalPoints })}</strong></span>
            </div>
          ) : null}

          {/* Dependencies */}
          {dependencies.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500">Depends on:</span>
              {dependencies.map((dep) => (
                <Badge key={dep} variant="outline" className="text-xs">
                  {dep}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

FormulaInput.displayName = 'FormulaInput';

