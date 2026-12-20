/**
 * Secure Formula Parser
 * 
 * This parser evaluates mathematical expressions and formula strings WITHOUT using eval()
 * to prevent code injection attacks. It uses a tokenizer and recursive descent parser
 * to safely evaluate expressions.
 * 
 * SECURITY: No eval(), Function(), or any dynamic code execution is used.
 */

import { safeGetProperty, isPrototypePollutionKey } from '@/gradian-ui/shared/utils/security-utils';
import { collectKeyValueSubFieldValues } from '@/gradian-ui/form-builder/form-elements/utils/key-value-aggregation.utils';
import { applyAggregationToNumbers, coerceToNumericValues } from './apply-aggregation';
import { resolveNumericFromContext } from './formula-context-resolver';
import type { DynamicContextData } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import {
  relationCalculationSummaryKeyFromSpec,
  RELATION_CALCULATION_SUMMARIES_KEY,
  type RelationCalculationSummary,
} from '@/gradian-ui/shared/types/relation-calculation-spec';

export interface FormulaContext {
  formData?: Record<string, any>;
  formSchema?: any;
  pageData?: Record<string, any>;
  appContext?: Record<string, any>;
  userData?: Record<string, any>;
  referenceData?: Record<string, any>;
  threshold?: Record<string, unknown>;
  nodeData?: Record<string, unknown>;
  relationTypeId?: string;
  otherSchema?: string;
  fieldId?: string;
  kvData?: Record<string, unknown>;
  kvSection?: Record<string, Record<string, unknown>>;
  specification?: Record<string, unknown>;
  parameter?: Record<string, unknown>;
}

export interface FormulaParseResult {
  success: boolean;
  value?: number | string;
  error?: string;
  dependencies?: string[]; // Field names this formula depends on
}

// Token types for the parser
type TokenType = 
  | 'NUMBER'
  | 'VARIABLE'
  | 'OPERATOR'
  | 'FUNCTION'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'DOT'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string | number;
  position: number;
}

/**
 * Tokenize the formula string into tokens
 * SECURITY: Only allows safe characters and patterns
 */
function tokenize(formula: string): Token[] {
  const tokens: Token[] = [];
  let position = 0;
  const length = formula.length;

  while (position < length) {
    const char = formula[position];

    // Skip whitespace
    if (/\s/.test(char)) {
      position++;
      continue;
    }

    // Numbers (including decimals)
    if (/\d/.test(char)) {
      let numStr = '';
      while (position < length && /[\d.]/.test(formula[position])) {
        numStr += formula[position];
        position++;
      }
      const num = parseFloat(numStr);
      if (!isNaN(num)) {
        tokens.push({ type: 'NUMBER', value: num, position: position - numStr.length });
      }
      continue;
    }

    // Variables: {{contextKey.path}} or {{reference.field.aggregation}}
    if (char === '{' && position + 1 < length && formula[position + 1] === '{') {
      let varStr = '{{';
      position += 2;
      
      while (position < length) {
        if (formula[position] === '}' && position + 1 < length && formula[position + 1] === '}') {
          varStr += '}}';
          position += 2;
          break;
        }
        varStr += formula[position];
        position++;
      }
      
      tokens.push({ type: 'VARIABLE', value: varStr, position: position - varStr.length });
      continue;
    }

    // Operators
    if (['+', '-', '*', '/', '^', '%'].includes(char)) {
      tokens.push({ type: 'OPERATOR', value: char, position });
      position++;
      continue;
    }

    // Parentheses
    if (char === '(') {
      tokens.push({ type: 'LPAREN', value: char, position });
      position++;
      continue;
    }
    
    if (char === ')') {
      tokens.push({ type: 'RPAREN', value: char, position });
      position++;
      continue;
    }

    // Comma
    if (char === ',') {
      tokens.push({ type: 'COMMA', value: char, position });
      position++;
      continue;
    }

    // Dot (for property access like .avg, .sum)
    if (char === '.') {
      tokens.push({ type: 'DOT', value: char, position });
      position++;
      continue;
    }

    // Function names (COALESCE). Aggregations stay inside {{variables}}.
    if (/[A-Za-z_]/.test(char)) {
      let ident = '';
      const start = position;
      while (position < length && /[A-Za-z0-9_]/.test(formula[position])) {
        ident += formula[position];
        position++;
      }
      tokens.push({ type: 'FUNCTION', value: ident, position: start });
      continue;
    }

    // Skip unknown characters (they might be part of variable names)
    position++;
  }

  tokens.push({ type: 'EOF', value: '', position });
  return tokens;
}

const AGGREGATION_TOKEN_NAMES = new Set([
  'sum', 'avg', 'average', 'min', 'max', 'count', 'countdistinct', 'stdev', 'stddev',
  'first', 'last', 'commaseparated', 'comma-separated', 'comma_separated',
]);

function isAggregationTokenName(part: string): boolean {
  return AGGREGATION_TOKEN_NAMES.has(String(part ?? '').trim().toLowerCase());
}

function applyReferenceAggregation(aggregation: string | null, numericValues: number[]): number {
  if (!aggregation) {
    return numericValues.reduce((a, b) => a + b, 0);
  }
  return applyAggregationToNumbers(aggregation, numericValues);
}

function toDynamicContextData(context: FormulaContext): DynamicContextData {
  return {
    formSchema: context.formSchema,
    formData: context.formData,
    userData: context.userData,
    referenceData: context.referenceData,
    pageData: context.pageData,
    appContext: context.appContext,
    threshold: context.threshold,
    nodeData: context.nodeData,
    relationTypeId: context.relationTypeId,
    otherSchema: context.otherSchema,
    fieldId: context.fieldId,
  };
}

/**
 * Resolve a variable reference from context
 * Supports: {{formData.field}}, {{formData.field.aggregation}}, {{reference.field.aggregation}}
 * SECURITY: Uses safe property access to prevent prototype pollution
 */
function resolveVariable(
  variable: string,
  context: FormulaContext,
  referenceData?: Record<string, any[]>,
  options?: { raw?: boolean }
): { value: number | string | null | unknown; dependencies: string[] } {
  const dependencies: string[] = [];
  
  // Extract variable content: {{contextKey.path}} or {{reference.field.aggregation}}
  const match = variable.match(/\{\{([^}]+)\}\}/);
  if (!match) {
    return { value: null, dependencies };
  }

  const path = match[1].trim();
  const parts = path.split('.');
  
  if (parts.length === 0) {
    return { value: null, dependencies };
  }

  const contextKey = parts[0];
  let current: any = null;

  if (contextKey === 'relation' && parts.length >= 4) {
    const otherSchemaId = parts[1];
    const relationTypeId = parts[2];
    const fieldName = parts[3];
    const rest = parts.slice(4);
    let keyValueSubField = '';
    let aggregationType = '';
    if (rest.length >= 2 && isAggregationTokenName(rest[rest.length - 1])) {
      aggregationType = rest[rest.length - 1];
      keyValueSubField = rest.slice(0, -1).join('.');
    } else if (rest.length === 1 && isAggregationTokenName(rest[0])) {
      aggregationType = rest[0];
    } else if (rest.length === 1) {
      keyValueSubField = rest[0];
    }
    const specKey = relationCalculationSummaryKeyFromSpec({
      otherSchemaId,
      relationTypeId,
      fieldName,
      keyValueSubField: keyValueSubField || undefined,
      aggregationType: aggregationType || 'sum',
    });
    const summaries = context.formData?.[RELATION_CALCULATION_SUMMARIES_KEY] as
      | RelationCalculationSummary[]
      | undefined;
    if (Array.isArray(summaries)) {
      const hit = summaries.find((s) => s.key === specKey);
      if (hit && hit.value !== null && hit.value !== undefined) {
        const n = typeof hit.value === 'number' ? hit.value : parseFloat(String(hit.value));
        return { value: Number.isFinite(n) ? n : 0, dependencies: [fieldName] };
      }
    }
    dependencies.push(fieldName);
    return { value: 0, dependencies };
  }

  if (contextKey === 'formData' && parts.length >= 4 && isAggregationTokenName(parts[parts.length - 1])) {
    const fieldName = parts[1];
    const aggregation = parts[parts.length - 1];
    const subKey = parts.slice(2, -1).join('.');
    dependencies.push(fieldName);
    const raw = context.formData?.[fieldName];
    const collected = collectKeyValueSubFieldValues(raw, subKey);
    const numeric = coerceToNumericValues(collected);
    return { value: applyAggregationToNumbers(aggregation, numeric), dependencies };
  }

  // Handle special 'reference' context for picker field aggregations
  if (contextKey === 'reference' && parts.length >= 2) {
    // Format: {{reference.fieldName.aggregation}} or {{reference.fieldName.field.aggregation}}
    const fieldName = parts[1];
    let propertyName: string | null = null;
    let aggregation: string | null = null;
    
    // Check if we have a property name (e.g., totalPrice) before aggregation
    if (parts.length >= 4) {
      // Format: {{reference.fieldName.propertyName.aggregation}}
      propertyName = parts[2];
      aggregation = parts[3];
    } else if (parts.length >= 3) {
      // Could be either {{reference.fieldName.aggregation}} or {{reference.fieldName.propertyName}}
      // Check if parts[2] is an aggregation type
      const possibleAggregation = parts[2];
      if (isAggregationTokenName(possibleAggregation)) {
        aggregation = possibleAggregation;
      } else {
        propertyName = possibleAggregation;
      }
    }
    
    dependencies.push(fieldName);
    
    if (referenceData && referenceData[fieldName] && Array.isArray(referenceData[fieldName])) {
      const values = referenceData[fieldName];
      
      // Extract numeric values from reference items
      // If propertyName is specified, extract that specific field from each item
      const numericValues = values
        .map(item => {
          if (typeof item === 'number') return item;
          if (typeof item === 'string') {
            const parsed = parseFloat(item.replace(/[^0-9.-]/g, ''));
            return isNaN(parsed) ? null : parsed;
          }
          if (typeof item === 'object' && item !== null) {
            // If propertyName is specified, get that specific field
            if (propertyName) {
              const fieldValue = safeGetProperty(item, propertyName);
              if (fieldValue !== undefined && fieldValue !== null) {
                if (typeof fieldValue === 'number') return fieldValue;
                if (typeof fieldValue === 'string') {
                  const parsed = parseFloat(String(fieldValue).replace(/[^0-9.-]/g, ''));
                  return isNaN(parsed) ? null : parsed;
                }
              }
              return null;
            }
            
            // No propertyName specified, try to find a numeric field in the object
            // Common patterns: value, amount, quantity, price, etc.
            const numericFields = ['value', 'amount', 'quantity', 'price', 'totalPrice', 'total', 'netPrice', 'net_price', 'fee'];
            for (const field of numericFields) {
              const fieldValue = safeGetProperty(item, field);
              if (fieldValue !== undefined && fieldValue !== null) {
                const val = typeof fieldValue === 'number' ? fieldValue : parseFloat(String(fieldValue));
                if (!isNaN(val)) return val;
              }
            }
            // Fallback: try to parse the first numeric property
            for (const key in item) {
              if (!isPrototypePollutionKey(key) && typeof item[key] === 'number') {
                return item[key];
              }
            }
          }
          return null;
        })
        .filter(v => v !== null && !isNaN(v)) as number[];

      if (numericValues.length === 0) {
        return { value: 0, dependencies };
      }

      // Apply aggregation (if specified, otherwise return sum)
      if (!aggregation) {
        return { value: numericValues.reduce((a, b) => a + b, 0), dependencies };
      }

      return { value: applyReferenceAggregation(aggregation, numericValues), dependencies };
    }
    
    return { value: 0, dependencies };
  }

  if (contextKey === 'referenceData' || contextKey === 'appContext') {
    const path = parts.slice(1).join('.');
    return {
      value: resolveNumericFromContext(contextKey, path, toDynamicContextData(context)),
      dependencies: parts.length > 1 ? [parts[1]] : [],
    };
  }

  if (contextKey === 'threshold' || contextKey === 'nodeData') {
    const path = parts.slice(1).join('.');
    return {
      value: resolveNumericFromContext(contextKey, path, toDynamicContextData(context)),
      dependencies: [],
    };
  }

  if (contextKey === 'relationTypeId' || contextKey === 'otherSchema' || contextKey === 'fieldId') {
    const scalar = context[contextKey as keyof FormulaContext];
    const n = typeof scalar === 'number' ? scalar : parseFloat(String(scalar ?? ''));
    return { value: Number.isFinite(n) ? n : 0, dependencies: [] };
  }

  // Handle standard context keys: formData, formSchema, pageData, userData
  switch (contextKey) {
    case 'formData':
      current = context.formData;
      break;
    case 'formSchema':
      current = context.formSchema;
      break;
    case 'pageData':
      current = context.pageData;
      break;
    case 'userData':
      current = context.userData;
      break;
    default:
      return { value: null, dependencies };
  }

  if (!current) {
    return { value: null, dependencies };
  }

  // Navigate through path parts (skip first part which is contextKey)
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    
    // SECURITY: Prevent prototype pollution
    if (isPrototypePollutionKey(part)) {
      return { value: null, dependencies };
    }

    // Handle array access like [0]
    const arrayMatch = part.match(/^\[(\d+)\]$/);
    if (arrayMatch) {
      const index = parseInt(arrayMatch[1], 10);
      if (Array.isArray(current) && index >= 0 && index < current.length) {
        current = current[index];
      } else {
        return { value: null, dependencies };
      }
    } else {
      // SECURITY: Use safe property access
      let nextValue = safeGetProperty(current, part);
      
      // Handle picker field values: if current is an array (picker multi-select), try first item
      if (nextValue === undefined && Array.isArray(current) && current.length > 0) {
        // If current is an array (picker with selections), try first item
        const firstItem = current[0];
        if (typeof firstItem === 'object' && firstItem !== null) {
          nextValue = safeGetProperty(firstItem, part);
        }
      }
      
      if (nextValue === undefined) {
        return { value: null, dependencies };
      }
      
      current = nextValue;
      
      // If we got an array from a picker field and there are more parts to navigate, access the first item
      if (Array.isArray(current) && current.length > 0 && i < parts.length - 1) {
        // This is a picker field value (array of selections), get the first item for further navigation
        const firstItem = current[0];
        if (typeof firstItem === 'object' && firstItem !== null) {
          current = firstItem;
        } else {
          return { value: null, dependencies };
        }
      }
    }
  }

  // Track dependency (field name from formData)
  if (contextKey === 'formData' && parts.length > 1) {
    dependencies.push(parts[1]); // First field name after formData
  }

  // COALESCE needs the stored value (date string, picker array), not a coerced number.
  if (options?.raw) {
    return { value: current ?? null, dependencies };
  }

  // Convert to number if possible, otherwise return as string
  if (typeof current === 'number') {
    return { value: current, dependencies };
  }
  
  if (typeof current === 'string') {
    // Try to parse as number
    const parsed = parseFloat(current.replace(/[^0-9.-]/g, ''));
    if (!isNaN(parsed)) {
      return { value: parsed, dependencies };
    }
    return { value: current, dependencies };
  }

  if (typeof current === 'boolean') {
    return { value: current ? 1 : 0, dependencies };
  }

  if (current === null || current === undefined) {
    return { value: 0, dependencies };
  }

  // For objects/arrays, try to extract a numeric value
  if (typeof current === 'object') {
    if (Array.isArray(current) && current.length > 0) {
      // For arrays, try to get first numeric value
      for (const item of current) {
        if (typeof item === 'number') {
          return { value: item, dependencies };
        }
      }
    }
    return { value: 0, dependencies };
  }

  return { value: 0, dependencies };
}

type FormulaScalar = number | string;

const SUPPORTED_FORMULA_FUNCTIONS = new Set(['coalesce', 'minutesbetween']);

function isBlankString(value: string): boolean {
  return value.trim().length === 0;
}

function formatDateOnly(value: Date): string | null {
  if (Number.isNaN(value.getTime())) return null;
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** First present COALESCE argument: dates stay strings; picker rows use label, then id. */
export function coalesceDisplayValue(raw: unknown): FormulaScalar | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === 'string') {
    return isBlankString(raw) ? null : raw.trim();
  }
  if (typeof raw === 'boolean') {
    return raw ? 1 : 0;
  }
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    return coalesceDisplayValue(raw[0]);
  }
  if (raw instanceof Date) {
    return formatDateOnly(raw);
  }
  if (typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if (typeof record.label === 'string' && !isBlankString(record.label)) {
      return record.label.trim();
    }
    if (typeof record.id === 'string' && !isBlankString(record.id)) {
      return record.id.trim();
    }
    if (typeof record.id === 'number' && Number.isFinite(record.id)) {
      return String(record.id);
    }
    return null;
  }
  return null;
}

/** Epoch milliseconds for a date, datetime string, or Date. */
function toEpochMs(raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date) {
    const time = raw.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === 'string') {
    const time = Date.parse(raw.trim());
    return Number.isNaN(time) ? null : time;
  }
  if (Array.isArray(raw)) {
    return raw.length > 0 ? toEpochMs(raw[0]) : null;
  }
  return null;
}

/** Whole minutes from start to end. Missing dates yield 0. */
function minutesBetween(endRaw: unknown, startRaw: unknown): number {
  const end = toEpochMs(endRaw);
  const start = toEpochMs(startRaw);
  if (end == null || start == null) return 0;
  return Math.round((end - start) / 60000);
}

/**
 * Recursive descent parser for mathematical expressions
 * SECURITY: Only evaluates mathematical operations, no code execution
 */
class FormulaParser {
  private tokens: Token[];
  private position: number;
  private context: FormulaContext;
  private referenceData?: Record<string, any[]>;
  private dependencies: Set<string>;

  constructor(tokens: Token[], context: FormulaContext, referenceData?: Record<string, any[]>) {
    this.tokens = tokens;
    this.position = 0;
    this.context = context;
    this.referenceData = referenceData;
    this.dependencies = new Set<string>();
  }

  private currentToken(): Token {
    return this.tokens[this.position] || this.tokens[this.tokens.length - 1];
  }

  private peek(): Token {
    return this.tokens[this.position + 1] || this.tokens[this.tokens.length - 1];
  }

  private consume(type?: TokenType): Token {
    const token = this.currentToken();
    if (type && token.type !== type) {
      throw new Error(`Expected ${type}, got ${token.type} at position ${token.position}`);
    }
    this.position++;
    return token;
  }

  private coerceNumber(value: FormulaScalar): number {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        throw new Error('Invalid numeric result');
      }
      return value;
    }
    const num = parseFloat(String(value).replace(/[^0-9.-]/g, ''));
    return Number.isNaN(num) ? 0 : num;
  }

  // Expression: term (('+' | '-') term)*
  private parseExpression(): FormulaScalar {
    let result = this.parseTerm();
    
    while (this.currentToken().type === 'OPERATOR' && 
           (this.currentToken().value === '+' || this.currentToken().value === '-')) {
      const op = this.consume().value as string;
      const term = this.parseTerm();
      const left = this.coerceNumber(result);
      const right = this.coerceNumber(term);
      
      if (op === '+') {
        result = left + right;
      } else {
        result = left - right;
      }
    }
    
    return result;
  }

  // Term: factor (('*' | '/' | '%' | '^') factor)*
  private parseTerm(): FormulaScalar {
    let result = this.parseFactor();
    
    while (this.currentToken().type === 'OPERATOR' && 
           ['*', '/', '%', '^'].includes(this.currentToken().value as string)) {
      const op = this.consume().value as string;
      const factor = this.parseFactor();
      const left = this.coerceNumber(result);
      const right = this.coerceNumber(factor);
      
      if (op === '*') {
        result = left * right;
      } else if (op === '/') {
        if (right === 0) {
          throw new Error('Division by zero');
        }
        result = left / right;
      } else if (op === '%') {
        if (right === 0) {
          throw new Error('Modulo by zero');
        }
        result = left % right;
      } else if (op === '^') {
        result = Math.pow(left, right);
      }
    }
    
    return result;
  }

  private parseCoalesceArgument(): unknown {
    const token = this.currentToken();
    if (token.type === 'FUNCTION') {
      return this.parseFunctionCall();
    }
    if (token.type === 'VARIABLE') {
      const next = this.peek();
      const nextIsMathOp =
        next.type === 'OPERATOR' &&
        ['+', '-', '*', '/', '%', '^'].includes(String(next.value));
      if (!nextIsMathOp) {
        this.consume();
        const { value, dependencies: deps } = resolveVariable(
          token.value as string,
          this.context,
          this.referenceData,
          { raw: true }
        );
        deps.forEach(dep => this.dependencies.add(dep));
        return value;
      }
    }
    return this.parseExpression();
  }

  private parseFunctionCall(): FormulaScalar {
    const nameToken = this.consume('FUNCTION');
    const name = String(nameToken.value).toLowerCase();
    if (!SUPPORTED_FORMULA_FUNCTIONS.has(name)) {
      throw new Error(`Unsupported function: ${name}`);
    }
    this.consume('LPAREN');
    const args: unknown[] = [];
    if (this.currentToken().type !== 'RPAREN') {
      args.push(this.parseCoalesceArgument());
      while (this.currentToken().type === 'COMMA') {
        this.consume('COMMA');
        args.push(this.parseCoalesceArgument());
      }
    }
    this.consume('RPAREN');
    if (name === 'minutesbetween') {
      return minutesBetween(args[0], args[1]);
    }
    for (const arg of args) {
      const displayed = coalesceDisplayValue(arg);
      if (displayed !== null) return displayed;
    }
    return '';
  }

  // Factor: number | variable | function | '(' expression ')' | '-' factor
  private parseFactor(): FormulaScalar {
    const token = this.currentToken();
    
    if (token.type === 'NUMBER') {
      this.consume();
      return token.value as number;
    }
    
    if (token.type === 'VARIABLE') {
      this.consume();
      const { value, dependencies: deps } = resolveVariable(
        token.value as string,
        this.context,
        this.referenceData
      );
      
      // Track dependencies
      deps.forEach(dep => this.dependencies.add(dep));
      
      if (value === null) {
        return 0; // Default to 0 for missing values
      }
      
      if (typeof value === 'number') {
        return value;
      }
      
      // Try to convert string to number
      const num = parseFloat(String(value).replace(/[^0-9.-]/g, ''));
      return isNaN(num) ? 0 : num;
    }
    
    if (token.type === 'FUNCTION') {
      return this.parseFunctionCall();
    }

    if (token.type === 'OPERATOR' && token.value === '-') {
      this.consume();
      return -this.coerceNumber(this.parseFactor());
    }
    
    if (token.type === 'LPAREN') {
      this.consume('LPAREN');
      const result = this.parseExpression();
      this.consume('RPAREN');
      return result;
    }
    
    throw new Error(`Unexpected token: ${token.type} at position ${token.position}`);
  }

  parse(): { value: FormulaScalar; dependencies: string[] } {
    try {
      const value = this.parseExpression();

      if (typeof value === 'number' && !Number.isFinite(value)) {
        throw new Error('Invalid numeric result');
      }
      
      // Check for EOF
      if (this.currentToken().type !== 'EOF') {
        throw new Error(`Unexpected token after expression: ${this.currentToken().type}`);
      }
      
      return {
        value,
        dependencies: Array.from(this.dependencies)
      };
    } catch (error) {
      throw error;
    }
  }
}

/**
 * Parse and evaluate a formula string
 * SECURITY: No eval() or code execution - uses safe parser
 * 
 * @param formula - Formula string (e.g., "{{formData.price}} * {{formData.quantity}}")
 * @param context - Context object with formData, formSchema, pageData, userData
 * @param referenceData - Optional reference data for picker field aggregations
 * @returns Parse result with value, dependencies, and any errors
 */
export function parseFormula(
  formula: string,
  context: FormulaContext,
  referenceData?: Record<string, any[]>
): FormulaParseResult {
  if (!formula || typeof formula !== 'string') {
    return { success: false, error: 'Formula is required', dependencies: [] };
  }

  // SECURITY: Validate formula contains only safe characters
  // Allow: numbers, operators, parentheses, whitespace, and {{variable}} patterns
  const variablePattern = /\{\{[^}]+\}\}/g;
  
  // Remove all valid variable patterns first
  let cleaned = formula;
  let variableMatch;
  const variablePatternFull = /\{\{[^}]+\}\}/g;
  
  // Validate each variable pattern
  while ((variableMatch = variablePatternFull.exec(formula)) !== null) {
    const varContent = variableMatch[0].slice(2, -2).trim(); // Remove {{ and }}
    // Validate variable content: allow alphanumeric, dots, brackets for array access, hyphens, and spaces
    // Hyphens are needed for schema names like "quotation-items"
    if (!/^[a-zA-Z0-9._\[\]\s-]+$/.test(varContent)) {
      return {
        success: false,
        error: `Invalid variable format: ${variableMatch[0]}`,
        dependencies: []
      };
    }
  }
  
  // Remove variables, then COALESCE, and require the rest to match the original
  // arithmetic charset. Other words stay invalid, same as before COALESCE existed.
  cleaned = formula
    .replace(variablePattern, '')
    .replace(/\bCOALESCE\b/gi, '')
    .replace(/\bMINUTESBETWEEN\b/gi, '');
  
  const safePattern = /^[\d\s+\-*\/%^().,]*$/;
  if (!safePattern.test(cleaned)) {
    const invalidChar = cleaned.match(/[^\d\s+\-*\/%^().,]/);
    return {
      success: false,
      error: invalidChar 
        ? `Formula contains invalid character: "${invalidChar[0]}". Only numbers, operators (+, -, *, /, %, ^), parentheses, and variables are allowed.`
        : 'Formula contains invalid characters. Only numbers, operators (+, -, *, /, %, ^), parentheses, and variables are allowed.',
      dependencies: []
    };
  }

  try {
    const tokens = tokenize(formula);
    
    if (tokens.length === 0 || (tokens.length === 1 && tokens[0].type === 'EOF')) {
      return { success: false, error: 'Empty formula', dependencies: [] };
    }

    const parser = new FormulaParser(tokens, context, referenceData);
    const result = parser.parse();

    return {
      success: true,
      value: result.value,
      dependencies: result.dependencies
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Formula parsing error',
      dependencies: []
    };
  }
}

/**
 * Extract all variable dependencies from a formula without evaluating it
 * Useful for dependency tracking
 */
export function extractFormulaDependencies(formula: string): string[] {
  if (!formula || typeof formula !== 'string') {
    return [];
  }

  const dependencies = new Set<string>();
  const variablePattern = /\{\{([^}]+)\}\}/g;
  let match;

  while ((match = variablePattern.exec(formula)) !== null) {
    const path = match[1].trim();
    const parts = path.split('.');
    
    if (parts.length > 0) {
      const contextKey = parts[0];
      
      // Track formData field dependencies
      if (contextKey === 'formData' && parts.length > 1) {
        dependencies.add(parts[1]);
      }
      
      // Track reference field dependencies (e.g., {{reference.quotationItems.totalPrice.sum}})
      // The dependency is the field name (quotationItems), not the property (totalPrice)
      if (contextKey === 'reference' && parts.length > 1) {
        dependencies.add(parts[1]);
      }
    }
  }

  return Array.from(dependencies);
}

