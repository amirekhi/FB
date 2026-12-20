import { parseFormula, type FormulaContext } from './formula-parser';

export type FormulaFieldLike = {
  name?: string;
  component?: string;
  formula?: string | null;
};

/**
 * Evaluate a formula field against row/form data (same rules as form display).
 * Returns null when the field is not a formula or evaluation fails.
 */
export function evaluateFormulaFieldValue(
  field: FormulaFieldLike | null | undefined,
  row: Record<string, unknown> | null | undefined,
  formSchema?: unknown,
  referenceData?: Record<string, unknown>,
): number | string | null {
  if (!field || field.component !== 'formula') return null;
  const formula = typeof field.formula === 'string' ? field.formula.trim() : '';
  if (!formula || !row || typeof row !== 'object') return null;

  const formData: Record<string, unknown> = { ...row };
  if (field.name && Object.prototype.hasOwnProperty.call(formData, field.name)) {
    delete formData[field.name];
  }

  const context: FormulaContext = {
    formData,
    formSchema: formSchema ?? undefined,
    referenceData: referenceData ?? undefined,
  };

  try {
    const result = parseFormula(formula, context, referenceData as Record<string, any[]> | undefined);
    if (!result.success || result.value === null || result.value === undefined) {
      return null;
    }
    return result.value;
  } catch {
    return null;
  }
}

/** Coerce formula/sort values so numeric strings compare as numbers. */
export function coerceFormulaSortComparable(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return value;
    const n = Number(trimmed);
    if (Number.isFinite(n) && /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) {
      return n;
    }
  }
  return value;
}

/**
 * Build name → formula map from a schema (top-level + section fields).
 * Accepts FormSchema-like shapes; section `fields` are optional (FormSection may omit them).
 */
export function collectFormulaFieldsByName(
  schema: unknown,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!schema || typeof schema !== 'object') return out;

  const visit = (fields: unknown) => {
    if (!Array.isArray(fields)) return;
    for (const raw of fields) {
      if (!raw || typeof raw !== 'object') continue;
      const field = raw as FormulaFieldLike;
      if (field.component !== 'formula') continue;
      const name = typeof field.name === 'string' ? field.name.trim() : '';
      const formula = typeof field.formula === 'string' ? field.formula.trim() : '';
      if (name && formula) out[name] = formula;
    }
  };

  const root = schema as { fields?: unknown; sections?: unknown };
  visit(root.fields);
  if (Array.isArray(root.sections)) {
    for (const section of root.sections) {
      if (!section || typeof section !== 'object') continue;
      visit((section as { fields?: unknown }).fields);
    }
  }
  return out;
}
