/**
 * Formula Engine
 * 
 * A secure formula evaluation system for form fields that supports:
 * - Dynamic context variables (formData, formSchema, pageData, userData)
 * - Reference field aggregations (sum, avg, min, max, count, etc.)
 * - Mathematical operations (+, -, *, /, %, ^)
 * - Dependency tracking and automatic recalculation
 * 
 * SECURITY: No eval() or code execution - uses safe parser
 */

export { parseFormula, extractFormulaDependencies, type FormulaContext, type FormulaParseResult } from './utils/formula-parser';
export { resolveUnit, normalizeFormulaUnitExpression, type FormulaUnitExpression } from './utils/unit-resolver';
export {
  parseFormulaString,
  compileFormulaSegments,
  validateFormulaSegments,
  type FormulaListItem,
  type FormulaSegment,
} from './utils/formula-segment-utils';
export { formulaItemsToNaturalLanguage } from './utils/formula-natural-language';
export { applyAggregation, applyAggregationToNumbers, coerceToNumericValues } from './utils/apply-aggregation';
export { resolveRelationAggregationValue } from '@/gradian-ui/shared/utils/resolve-relation-aggregation';
export { 
  extractVariableValues, 
  substituteVariables, 
  substituteVariablesWithFieldNames,
  resolveFormulaFieldNameToDisplayLabel,
  formulaToKaTeX, 
  formulaWithFieldNamesToKaTeX,
  formulaTextUnsupportedByKaTeX,
  createCalculationBreakdown,
  createCalculationBreakdownWithFieldNames,
  type VariableValue 
} from './utils/formula-visualization';
export { useFormulaEvaluation, type UseFormulaEvaluationOptions, type FormulaEvaluationResult } from './hooks/useFormulaEvaluation';
export { useKatexHtml } from './hooks/useKatexHtml';
export { loadKatex, renderKatexToString } from './utils/load-katex.util';
export { formatFormulaResult, type FormatFormulaResultOptions, type FormulaResultFormat } from './utils/format-formula-result';
export {
  evaluateFormulaFieldValue,
  coerceFormulaSortComparable,
  collectFormulaFieldsByName,
  type FormulaFieldLike,
} from './utils/evaluate-formula-field-value';
export { FormulaInput, FormulaViewDialog, type FormulaInputProps, type FormulaViewDialogProps } from './components/FormulaInput';
export { FormulaMathNotation, type FormulaMathNotationProps } from './components/FormulaMathNotation';
export { Calculator, type CalculatorProps } from './components/Calculator';
