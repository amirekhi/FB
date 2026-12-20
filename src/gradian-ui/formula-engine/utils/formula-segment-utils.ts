import type { DynamicContextKey } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';

export type FormulaOperator = '+' | '-' | '*' | '/' | '%' | '^';

export type FormulaVariableContextKey = DynamicContextKey | 'reference' | 'relation';

export type FormulaSegment =
  | { type: 'number'; value: number }
  | { type: 'operator'; op: FormulaOperator }
  | { type: 'paren'; side: 'open' | 'close' }
  | { type: 'function'; name: string }
  | { type: 'comma' }
  | {
      type: 'variable';
      contextKey: FormulaVariableContextKey;
      path: string[];
      aggregation?: string;
      propertyPath?: string[];
      keyValueSubField?: string;
      fieldName?: string;
    };

export type FormulaListItem = { id: string; segment: FormulaSegment };

/** Functions the canvas parser keeps (name + argument commas). Other identifiers are dropped. */
export const FORMULA_BUILTIN_FUNCTIONS = ['COALESCE', 'MINUTESBETWEEN'] as const;

const FORMULA_BUILTIN_FUNCTION_RE = new RegExp(
  `^(${FORMULA_BUILTIN_FUNCTIONS.join('|')})\\b`,
  'i',
);

function formulaHasBuiltinFunction(formula: string): boolean {
  return new RegExp(`\\b(?:${FORMULA_BUILTIN_FUNCTIONS.join('|')})\\b`, 'i').test(formula);
}

function isBuiltinFormulaFunction(name: string): boolean {
  return (FORMULA_BUILTIN_FUNCTIONS as readonly string[]).includes(name.toUpperCase());
}

const AGGREGATION_NAMES = new Set([
  'sum',
  'avg',
  'average',
  'min',
  'max',
  'count',
  'countdistinct',
  'stdev',
  'stddev',
  'first',
  'last',
  'commaseparated',
  'comma-separated',
  'comma_separated',
]);

const STORE_CONTEXT_KEYS = new Set<string>([
  'formSchema',
  'formData',
  'userData',
  'referenceData',
  'pageData',
  'appContext',
  'threshold',
  'nodeData',
  'relationTypeId',
  'otherSchema',
  'fieldId',
]);

let segmentIdCounter = 0;

export function createFormulaSegmentId(): string {
  segmentIdCounter += 1;
  return `formula-seg-${Date.now()}-${segmentIdCounter}`;
}

export function resetFormulaSegmentIdCounterForTests(): void {
  segmentIdCounter = 0;
}

function isAggregationToken(part: string): boolean {
  return AGGREGATION_NAMES.has(String(part ?? '').trim().toLowerCase());
}

function parseVariableInner(inner: string): FormulaSegment {
  const parts = inner.trim().split('.').filter(Boolean);
  if (parts.length === 0) {
    return { type: 'variable', contextKey: 'formData', path: [] };
  }

  const contextKey = parts[0] as FormulaVariableContextKey;

  if (contextKey === 'reference') {
    const fieldName = parts[1] ?? '';
    if (parts.length >= 4 && isAggregationToken(parts[parts.length - 1])) {
      const aggregation = parts[parts.length - 1];
      const propertyPath = parts.slice(2, -1);
      return {
        type: 'variable',
        contextKey: 'reference',
        path: [fieldName],
        fieldName,
        propertyPath,
        aggregation,
      };
    }
    if (parts.length >= 3 && isAggregationToken(parts[2])) {
      return {
        type: 'variable',
        contextKey: 'reference',
        path: [fieldName],
        fieldName,
        aggregation: parts[2],
      };
    }
    return {
      type: 'variable',
      contextKey: 'reference',
      path: [fieldName],
      fieldName,
    };
  }

  if (contextKey === 'relation') {
    const otherSchemaId = parts[1] ?? '';
    const relationTypeId = parts[2] ?? '';
    const fieldName = parts[3] ?? '';
    const rest = parts.slice(4);
    let keyValueSubField: string | undefined;
    let aggregation: string | undefined;
    if (rest.length >= 2 && isAggregationToken(rest[rest.length - 1])) {
      aggregation = rest[rest.length - 1];
      keyValueSubField = rest.slice(0, -1).join('.') || rest[0];
    } else if (rest.length === 1 && isAggregationToken(rest[0])) {
      aggregation = rest[0];
    } else if (rest.length === 1) {
      keyValueSubField = rest[0];
    }
    return {
      type: 'variable',
      contextKey: 'relation',
      path: [otherSchemaId, relationTypeId, fieldName],
      fieldName,
      keyValueSubField,
      aggregation,
    };
  }

  if (contextKey === 'formData' && parts.length >= 3) {
    const fieldName = parts[1];
    const last = parts[parts.length - 1];
    if (isAggregationToken(last)) {
      const middle = parts.slice(2, -1);
      if (middle.length >= 1) {
        return {
          type: 'variable',
          contextKey: 'formData',
          path: [fieldName, ...middle],
          fieldName,
          keyValueSubField: middle.join('.'),
          aggregation: last,
        };
      }
      return {
        type: 'variable',
        contextKey: 'formData',
        path: [fieldName],
        fieldName,
        aggregation: last,
      };
    }
  }

  const path = parts.slice(1);
  const validKey = STORE_CONTEXT_KEYS.has(contextKey as DynamicContextKey);
  return {
    type: 'variable',
    contextKey: validKey ? contextKey : 'formData',
    path,
    fieldName: path[0],
  };
}

function compileVariableSegment(segment: Extract<FormulaSegment, { type: 'variable' }>): string {
  const { contextKey } = segment;

  if (contextKey === 'reference') {
    const fieldName = segment.fieldName ?? segment.path[0] ?? '';
    if (segment.propertyPath?.length && segment.aggregation) {
      return `{{reference.${fieldName}.${segment.propertyPath.join('.')}.${segment.aggregation}}}`;
    }
    if (segment.aggregation) {
      return `{{reference.${fieldName}.${segment.aggregation}}}`;
    }
    return `{{reference.${fieldName}}}`;
  }

  if (contextKey === 'relation') {
    const [otherSchemaId = '', relationTypeId = '', fieldName = ''] = segment.path;
    const parts = ['relation', otherSchemaId, relationTypeId, fieldName];
    if (segment.keyValueSubField) parts.push(segment.keyValueSubField);
    if (segment.aggregation) parts.push(segment.aggregation);
    return `{{${parts.join('.')}}}`;
  }

  if (contextKey === 'formData' && segment.keyValueSubField && segment.aggregation) {
    const fieldName = segment.fieldName ?? segment.path[0] ?? '';
    return `{{formData.${fieldName}.${segment.keyValueSubField}.${segment.aggregation}}}`;
  }

  if (contextKey === 'formData' && segment.aggregation && !segment.keyValueSubField) {
    const fieldName = segment.fieldName ?? segment.path[0] ?? '';
    return `{{formData.${fieldName}.${segment.aggregation}}}`;
  }

  const fullPath = [contextKey, ...segment.path].filter(Boolean).join('.');
  return `{{${fullPath}}}`;
}

export function compileFormulaSegments(items: FormulaListItem[]): string {
  return items
    .map((item) => {
      const seg = item.segment;
      switch (seg.type) {
        case 'number':
          return String(seg.value);
        case 'operator':
          return seg.op === '*' ? ' * ' : seg.op === '/' ? ' / ' : ` ${seg.op} `;
        case 'paren':
          return seg.side === 'open' ? '(' : ')';
        case 'function':
          return seg.name;
        case 'comma':
          return ', ';
        case 'variable':
          return compileVariableSegment(seg);
        default:
          return '';
      }
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

const VARIABLE_PATTERN = /\{\{([^}]+)\}\}/g;

export function parseFormulaString(formula: string): FormulaListItem[] {
  if (!formula || !formula.trim()) return [];

  const items: FormulaListItem[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const preserveCommas = formulaHasBuiltinFunction(formula);

  const pushTextTokens = (text: string) => {
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      if (ch === '(') {
        items.push({ id: createFormulaSegmentId(), segment: { type: 'paren', side: 'open' } });
        i += 1;
        continue;
      }
      if (ch === ')') {
        items.push({ id: createFormulaSegmentId(), segment: { type: 'paren', side: 'close' } });
        i += 1;
        continue;
      }
      if ('+-*/%^'.includes(ch)) {
        items.push({
          id: createFormulaSegmentId(),
          segment: { type: 'operator', op: ch as FormulaOperator },
        });
        i += 1;
        continue;
      }
      if (ch === ',' && preserveCommas) {
        items.push({ id: createFormulaSegmentId(), segment: { type: 'comma' } });
        i += 1;
        continue;
      }
      const functionMatch = text.slice(i).match(FORMULA_BUILTIN_FUNCTION_RE);
      if (functionMatch) {
        items.push({
          id: createFormulaSegmentId(),
          segment: { type: 'function', name: functionMatch[1].toUpperCase() },
        });
        i += functionMatch[1].length;
        continue;
      }
      const numMatch = text.slice(i).match(/^(\d+(?:\.\d+)?)/);
      if (numMatch) {
        items.push({
          id: createFormulaSegmentId(),
          segment: { type: 'number', value: parseFloat(numMatch[1]) },
        });
        i += numMatch[1].length;
        continue;
      }
      i += 1;
    }
  };

  VARIABLE_PATTERN.lastIndex = 0;
  while ((match = VARIABLE_PATTERN.exec(formula)) !== null) {
    if (match.index > lastIndex) {
      pushTextTokens(formula.slice(lastIndex, match.index));
    }
    items.push({
      id: createFormulaSegmentId(),
      segment: parseVariableInner(match[1]),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < formula.length) {
    pushTextTokens(formula.slice(lastIndex));
  }

  return items;
}

export function validateFormulaSegments(
  items: FormulaListItem[],
  options?: { currentFieldName?: string },
): string | null {
  if (items.length === 0) return 'Formula is empty.';

  let parenDepth = 0;
  for (const item of items) {
    if (item.segment.type === 'paren') {
      parenDepth += item.segment.side === 'open' ? 1 : -1;
      if (parenDepth < 0) return 'Unbalanced parentheses.';
    }
  }
  if (parenDepth !== 0) return 'Unbalanced parentheses.';

  for (const item of items) {
    if (item.segment.type === 'function' && !isBuiltinFormulaFunction(item.segment.name)) {
      return `Unsupported function: ${item.segment.name}`;
    }
  }

  for (const item of items) {
    const seg = item.segment;
    if (seg.type !== 'variable') continue;
    const fieldName = seg.fieldName ?? seg.path[0];
    if (
      options?.currentFieldName &&
      seg.contextKey === 'formData' &&
      fieldName === options.currentFieldName
    ) {
      return 'Formula cannot reference itself.';
    }
    if (seg.contextKey === 'relation') {
      if (!seg.path[0] || !seg.path[1]) return 'Relation token is incomplete.';
      if (!seg.aggregation) return 'Relation token needs an aggregation.';
    }
    if (
      seg.contextKey === 'formData' &&
      seg.aggregation &&
      !seg.keyValueSubField &&
      seg.path.length > 1
    ) {
      return 'Key-value field token needs a checklist row key.';
    }
  }

  return null;
}

export function isFormulaSegmentComplete(
  segment: FormulaSegment,
  meta?: { isKeyValueField?: boolean },
): boolean {
  if (segment.type !== 'variable') return true;
  if (segment.contextKey === 'relation') {
    return Boolean(segment.path[0] && segment.path[1] && segment.aggregation);
  }
  if (segment.contextKey === 'formData' && meta?.isKeyValueField) {
    if (segment.aggregation) return Boolean(segment.keyValueSubField);
  }
  return true;
}

export const FORMULA_OPERATOR_PALETTE: Array<{ id: string; op: FormulaOperator; label: string }> = [
  { id: 'op-plus', op: '+', label: '+' },
  { id: 'op-minus', op: '-', label: '−' },
  { id: 'op-multiply', op: '*', label: '×' },
  { id: 'op-divide', op: '/', label: '÷' },
  { id: 'op-mod', op: '%', label: '%' },
  { id: 'op-power', op: '^', label: '^' },
];

export const FORMULA_PAREN_PALETTE = [
  { id: 'paren-open', side: 'open' as const, label: '(' },
  { id: 'paren-close', side: 'close' as const, label: ')' },
];

export function formulaPaletteDragId(kind: string, id: string): string {
  return `formula-palette:${kind}:${id}`;
}

export function parseFormulaPaletteDragId(
  activeId: string,
): { kind: string; id: string } | null {
  if (!activeId.startsWith('formula-palette:')) return null;
  const rest = activeId.slice('formula-palette:'.length);
  const sep = rest.indexOf(':');
  if (sep === -1) return null;
  return { kind: rest.slice(0, sep), id: rest.slice(sep + 1) };
}

export const FORMULA_CANVAS_DROP_ID = 'formula-canvas-drop';
