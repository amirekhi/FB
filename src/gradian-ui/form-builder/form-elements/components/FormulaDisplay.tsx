'use client';

import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Calculator } from 'lucide-react';
import { parseFormula, extractFormulaDependencies, FormulaContext } from '@/gradian-ui/formula-engine/utils/formula-parser';
import { formatFormulaResult } from '@/gradian-ui/formula-engine/utils/format-formula-result';
import { resolveFormulaDisplayFormatOptions } from '@/gradian-ui/form-builder/form-elements/utils/field-decimal-utils';
import {
  extractVariableValues,
  substituteVariablesWithFieldNames,
  formulaWithFieldNamesToKaTeX,
  formulaTextUnsupportedByKaTeX,
  formatModuloOperatorForPlainText,
  resolveFormulaFieldNameToDisplayLabel,
} from '@/gradian-ui/formula-engine/utils/formula-visualization';
import { useKatexHtml } from '@/gradian-ui/formula-engine/hooks/useKatexHtml';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import { CopyContent } from './CopyContent';
import { FieldThresholdCaption } from './FieldThresholdCaption';
import { resolveUnit } from '@/gradian-ui/formula-engine/utils/unit-resolver';
import { FormulaMathNotation } from '@/gradian-ui/formula-engine/components/FormulaMathNotation';
import { parseFormulaString } from '@/gradian-ui/formula-engine/utils/formula-segment-utils';
import { formulaItemsToNaturalLanguage } from '@/gradian-ui/formula-engine/utils/formula-natural-language';
import { IconRenderer, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// Component for unit tooltip with touch support
const UnitTooltip: React.FC<{
  icon: string;
  label: string;
  color?: string | null;
}> = ({ icon, label, color }) => {
  const [open, setOpen] = useState(false);
  // Force neutral color for the icon to avoid theme accent (blue) bleed
  const iconStyle = undefined;
  const labelStyle = color ? { color } : undefined;

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <span 
            className="cursor-help inline-flex items-center touch-manipulation text-slate-700 dark:text-slate-300"
            onTouchStart={(e) => {
              e.preventDefault();
              setOpen(true);
            }}
            onClick={(e) => {
              e.preventDefault();
              setOpen(!open);
            }}
          >
            <IconRenderer 
              iconName={icon} 
              className={cn(
                "h-4 w-4",
                "text-slate-700 dark:text-slate-300"
              )}
              style={iconStyle}
            />
          </span>
        </TooltipTrigger>
        <TooltipContent 
          side="top" 
          sideOffset={4} 
          className="z-50 text-slate-900 dark:text-slate-100"
          onTouchStart={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <IconRenderer 
              iconName={icon} 
              className={cn(
                "h-3.5 w-3.5",
                "text-slate-700 dark:text-slate-300"
              )}
              style={iconStyle}
            />
            <span 
              className={cn(
                !labelStyle && "text-slate-700 dark:text-slate-300",
                "!text-slate-700 dark:!text-slate-300"
              )} 
              style={labelStyle}
            >
              {label}
            </span>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export interface FormulaDisplayProps {
  field: any;
  data: any;
  schema?: any;
  referenceData?: Record<string, any[]>;
  className?: string;
  /** Shown beside the value (e.g. validation threshold caption). */
  thresholdCaption?: React.ReactNode;
  /** When false, only the value row is shown (caller provides view trigger). */
  showFormulaTrigger?: boolean;
  /** Horizontal alignment for value row (table cells use `end` to match numbers). */
  align?: 'start' | 'end';
}

/**
 * Component to display formula results with a view button
 * Can be used in table cells, info cards, etc.
 */
export const FormulaDisplay: React.FC<FormulaDisplayProps> = ({
  field,
  data,
  schema,
  referenceData = {},
  className,
  thresholdCaption,
  showFormulaTrigger = true,
  align = 'start',
}) => {
  const alignEnd = align === 'end';
  const formula = field?.formula;
  const [formulaDetailsOpen, setFormulaDetailsOpen] = useState(false);
  const storeFormSchema = useDynamicFormContextStore((s) => s.formSchema);
  /** Explicit `schema` (e.g. table / detail) wins so notation uses the same cache as the row, not an unrelated form. */
  const formSchema = schema ?? storeFormSchema;
  const storeFormData = useDynamicFormContextStore((s) => s.formData);
  const userData = useDynamicFormContextStore((s) => s.userData);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  
  // Use provided data or fallback to store formData
  const formData = data || storeFormData || {};

  // Get pageData
  const pageData = useMemo(() => {
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        const query: Record<string, string> = {};
        url.searchParams.forEach((value, key) => {
          query[key] = value;
        });
        return {
          host: url.host,
          hostname: url.hostname,
          origin: url.origin,
          pathname: url.pathname,
          query
        };
      } catch {
        return null;
      }
    }
    return null;
  }, []);

  // Evaluate formula
  const evaluation = useMemo(() => {
    if (!formula || formula.trim() === '') {
      return { value: null, error: null, dependencies: [] };
    }

    try {
      const context: FormulaContext = {
        formData,
        formSchema: formSchema ?? undefined,
        pageData: pageData || undefined,
        userData: userData || undefined,
        referenceData: referenceData || undefined
      };

      const parseResult = parseFormula(formula, context, referenceData);

      if (!parseResult.success) {
        return {
          value: null,
          error: parseResult.error || 'Formula evaluation failed',
          dependencies: parseResult.dependencies || []
        };
      }

      return {
        value: parseResult.value ?? null,
        error: null,
        dependencies: parseResult.dependencies || []
      };
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : 'Unknown error',
        dependencies: []
      };
    }
  }, [formula, formData, formSchema, schema, pageData, userData, referenceData]);

  // Resolve unit expression (can be string, array, or object)
  const resolvedUnit = useMemo(() => {
    const unitExpression = field?.formulaConfig?.unit;
    if (!unitExpression) return null;

    const context: FormulaContext = {
      formData,
      formSchema: formSchema ?? undefined,
      pageData: pageData || undefined,
      userData: userData || undefined,
      referenceData: referenceData || undefined
    };

    return resolveUnit(unitExpression, context, language, defaultLang);
  }, [field?.formulaConfig?.unit, formData, formSchema, schema, pageData, userData, referenceData, language, defaultLang]);

  // Extract unit display info (for arrays/objects)
  const unitDisplayInfo = useMemo(() => {
    if (!resolvedUnit) return null;
    
    // If it's an array, use first item
    if (Array.isArray(resolvedUnit) && resolvedUnit.length > 0) {
      const firstItem = resolvedUnit[0];
      if (typeof firstItem === 'object' && firstItem !== null) {
        return {
          icon: firstItem.icon,
          label: firstItem.label || firstItem.id,
          color: firstItem.color
        };
      }
    }
    
    // If it's an object directly
    if (typeof resolvedUnit === 'object' && resolvedUnit !== null && !Array.isArray(resolvedUnit)) {
      return {
        icon: resolvedUnit.icon,
        label: resolvedUnit.label || resolvedUnit.id,
        color: resolvedUnit.color
      };
    }
    
    // If it's a string, return as text
    if (typeof resolvedUnit === 'string') {
      return {
        text: resolvedUnit
      };
    }
    
    return null;
  }, [resolvedUnit]);

  // Format display value (without unit - unit is shown separately)
  const displayFormatOptions = useMemo(
    () => resolveFormulaDisplayFormatOptions(field),
    [field],
  );

  const displayValue = useMemo(() => {
    const format = field?.formulaConfig?.format || 'number';
    const fieldName = typeof field?.name === 'string' ? field.name : null;
    const storedRaw =
      evaluation.value === null || evaluation.value === undefined
        ? fieldName
          ? formData?.[fieldName]
          : undefined
        : evaluation.value;

    if (storedRaw === null || storedRaw === undefined || storedRaw === '') {
      return '—';
    }

    if (typeof storedRaw === 'number') {
      return formatFormulaResult(storedRaw, {
        ...displayFormatOptions,
        format,
      });
    }

    const asNumber = Number(storedRaw);
    if (Number.isFinite(asNumber) && String(storedRaw).trim() !== '') {
      return formatFormulaResult(asNumber, {
        ...displayFormatOptions,
        format,
      });
    }

    return String(storedRaw);
  }, [evaluation.value, field?.formulaConfig, field?.name, formData, displayFormatOptions]);

  // Prepare visualization data (substituted values; KaTeX loads async below)
  const substitutedFormula = useMemo(() => {
    if (!formula || evaluation.error) {
      return null as string | null;
    }

    try {
      const context: FormulaContext = {
        formData,
        formSchema: formSchema ?? undefined,
        pageData: pageData || undefined,
        userData: userData || undefined,
        referenceData: referenceData || undefined,
      };

      const variableValues = extractVariableValues(formula, context, referenceData, formSchema, language);
      return substituteVariablesWithFieldNames(
        formula,
        variableValues,
        formSchema,
        language,
        defaultLang,
      );
    } catch {
      return null;
    }
  }, [formula, formData, formSchema, pageData, userData, referenceData, evaluation.error, language, defaultLang]);

  const katexFormula = useMemo(() => {
    if (!substitutedFormula || formulaTextUnsupportedByKaTeX(substitutedFormula)) {
      return null;
    }
    return formulaWithFieldNamesToKaTeX(substitutedFormula);
  }, [substitutedFormula]);

  const katexHtml = useKatexHtml(katexFormula, { enabled: formulaDetailsOpen });

  const plainNotation =
    substitutedFormula != null ? formatModuloOperatorForPlainText(substitutedFormula) : null;

  const humanReadableFormula = useMemo(() => {
    if (!formula?.trim()) return '';
    const items = parseFormulaString(formula);
    const fields = formSchema?.fields ?? [];
    return formulaItemsToNaturalLanguage(items, fields, language, defaultLang) || formula;
  }, [formula, formSchema, language, defaultLang]);

  const detailsTitle = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_TITLE, language, defaultLang) || 'Formula Details';
  const formulaLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_CANVAS, language, defaultLang) || 'Formula';
  const rawLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_RAW, language, defaultLang) || 'Raw formula';
  const resultLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_RESULT, language, defaultLang) || 'Result';
  const depsLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_DEPENDENCIES, language, defaultLang) || 'Dependencies';
  const errorLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_ERROR, language, defaultLang) || 'Error';
  const mathLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_MATH, language, defaultLang) || 'Mathematical Notation';
  const viewLabel = getT(TRANSLATION_KEYS.SCHEMA_FORMULA_DETAILS_VIEW, language, defaultLang) || 'View formula';
  const hasError = Boolean(evaluation.error);
  const errorTooltipText = hasError ? `${errorLabel}: ${evaluation.error}` : null;
  const calculatorAriaLabel = hasError ? errorTooltipText! : viewLabel;

  if (!formula) {
    return <span className={cn("text-slate-400", className)}>—</span>;
  }

  const calculatorIconButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        'no-print h-6 w-6 shrink-0',
        hasError
          ? 'text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300'
          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300',
      )}
      aria-label={calculatorAriaLabel}
      data-inhibit-dynamic-card-view
    >
      <Calculator className="h-3.5 w-3.5" />
    </Button>
  );

  const calculatorWithTooltip = (trigger: React.ReactElement) => (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
        <TooltipContent side="top" sideOffset={4} className="z-50 max-w-xs">
          {hasError ? errorTooltipText : viewLabel}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  const formulaDialog = showFormulaTrigger ? (
        <Dialog open={formulaDetailsOpen} onOpenChange={setFormulaDetailsOpen}>
          {calculatorWithTooltip(
            <DialogTrigger asChild>{calculatorIconButton}</DialogTrigger>,
          )}
          <DialogContent className="w-[min(560px,90vw)] max-w-[90vw] min-w-0 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 p-4 sm:p-6 rounded-2xl overflow-hidden">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {detailsTitle}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2 min-w-0 max-w-full">
              <div className="min-w-0 max-w-full">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{formulaLabel}</div>
                  <CopyContent content={formula} />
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

              <FormulaMathNotation katexHtml={katexHtml} plainNotation={plainNotation} title={mathLabel} />

              {evaluation.value !== null && !evaluation.error && (
                <div>
                  <div className="text-xs font-semibold mb-2 text-slate-900 dark:text-slate-100">{resultLabel}</div>
                  <div className="flex flex-nowrap items-center gap-2 text-lg font-bold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-200 dark:border-green-800">
                    <span className="whitespace-nowrap">{displayValue}</span>
                    {unitDisplayInfo && (
                      <span className="flex shrink-0 items-center whitespace-nowrap">
                        {unitDisplayInfo.text ? (
                          <span className="text-base font-medium whitespace-nowrap">{unitDisplayInfo.text}</span>
                        ) : unitDisplayInfo.icon ? (
                          <UnitTooltip 
                            icon={unitDisplayInfo.icon}
                            label={unitDisplayInfo.label || 'Unit'}
                            color={unitDisplayInfo.color || null}
                          />
                        ) : unitDisplayInfo.label ? (
                          <span className="text-base font-medium whitespace-nowrap">{unitDisplayInfo.label}</span>
                        ) : null}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {evaluation.dependencies.length > 0 && (
                <div>
                  <div className="text-xs font-semibold mb-2 text-slate-900 dark:text-slate-100">{depsLabel}</div>
                  <div className="flex flex-wrap gap-1">
                    {evaluation.dependencies.map((dep) => {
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

              {evaluation.error && (
                <div>
                  <div className="text-xs font-semibold mb-2 text-red-600 dark:text-red-400">{errorLabel}</div>
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl border border-red-200 dark:border-red-800">
                    {evaluation.error}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
  ) : hasError ? (
    calculatorWithTooltip(
      <span
        className="no-print inline-flex h-6 w-6 shrink-0 items-center justify-center text-red-600 dark:text-red-400"
        aria-label={calculatorAriaLabel}
        data-inhibit-dynamic-card-view
      >
        <Calculator className="h-3.5 w-3.5" />
      </span>,
    )
  ) : null;

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-0.5',
        alignEnd ? 'items-end w-auto max-w-full ms-auto' : 'w-full',
        className,
      )}
      data-inhibit-dynamic-card-view
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        className={cn(
          'inline-flex min-w-0 max-w-full flex-nowrap items-center gap-2',
          alignEnd && 'justify-end',
        )}
      >
        <span className="min-w-0 truncate whitespace-nowrap">{displayValue}</span>
        {unitDisplayInfo && (
          <span className="flex shrink-0 items-center whitespace-nowrap text-slate-700 dark:text-slate-300">
            {unitDisplayInfo.text ? (
              <span className="text-sm font-medium whitespace-nowrap text-slate-700 dark:text-slate-300">
                {unitDisplayInfo.text}
              </span>
            ) : unitDisplayInfo.icon ? (
              <UnitTooltip
                icon={unitDisplayInfo.icon}
                label={unitDisplayInfo.label || 'Unit'}
                color={unitDisplayInfo.color || null}
              />
            ) : unitDisplayInfo.label ? (
              <span className="text-sm font-medium whitespace-nowrap text-slate-700 dark:text-slate-300">
                {unitDisplayInfo.label}
              </span>
            ) : null}
          </span>
        )}
        {formulaDialog}
      </div>
      {formula && (thresholdCaption || showFormulaTrigger) ? (
        <div className={cn('min-w-0', alignEnd && 'text-end')}>
          {thresholdCaption ?? (
            <FieldThresholdCaption
              field={field}
              value={evaluation.value}
              formData={formData}
              formSchema={formSchema}
            />
          )}
        </div>
      ) : null}
    </div>
  );
};

FormulaDisplay.displayName = 'FormulaDisplay';

