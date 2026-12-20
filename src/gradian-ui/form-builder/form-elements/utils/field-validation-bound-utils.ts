import {
  replaceDynamicContext,
  type DynamicContextData,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { resolveDisplayLabel, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import type { ValidationRule } from '@/gradian-ui/shared/types';
import {
  isDynamicThresholdBound,
  resolveThresholdBound,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';

export type FieldValidationBound = number | string | null | undefined;

export { isDynamicThresholdBound as isDynamicValidationBound };

function getRawFormDataValue(formData: unknown, path: string): unknown {
  if (!formData || typeof formData !== 'object' || !path.trim()) return undefined;

  const parts = path.split('.').filter(Boolean);
  let current: unknown = formData;

  for (const part of parts) {
    if (current === null || current === undefined) return undefined;

    const arrayMatch = part.match(/^\[(\d+)\]$/);
    if (arrayMatch) {
      const index = parseInt(arrayMatch[1], 10);
      if (!Array.isArray(current) || index < 0 || index >= current.length) return undefined;
      current = current[index];
      continue;
    }

    if (Array.isArray(current)) {
      current = current[0];
      if (current === null || current === undefined) return undefined;
    }

    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

function isConditionValueTruthy(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 && trimmed !== '0' && trimmed !== 'false';
  }
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return true;
}

/** True when a validation condition (e.g. `equalWhen`) should allow the bound rule to run. */
export function isValidationConditionActive(
  raw: unknown,
  context?: DynamicContextData,
): boolean {
  if (raw === undefined || raw === null || raw === '') return true;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw !== 0;

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return true;
    if (!isDynamicThresholdBound(trimmed)) {
      if (trimmed === 'false' || trimmed === '0') return false;
      const n = Number(trimmed);
      if (Number.isFinite(n)) return n !== 0;
      return true;
    }

    const formDataMatch = trimmed.match(/^\{\{formData\.([^}]+)\}\}$/);
    if (formDataMatch) {
      return isConditionValueTruthy(getRawFormDataValue(context?.formData, formDataMatch[1].trim()));
    }

    const resolved = replaceDynamicContext(trimmed, context).trim();
    if (!resolved) return false;
    const n = Number(resolved);
    if (Number.isFinite(n)) return n !== 0;
    return resolved !== 'false' && resolved !== '0';
  }

  return true;
}

/** Resolve a numeric validation bound (static number or `{{formData.*}}` template). */
export function resolveValidationBound(
  raw: FieldValidationBound,
  context?: DynamicContextData,
): number | null {
  return resolveThresholdBound(raw, context);
}

/** Resolve translatable validation error caption with dynamic context placeholders. */
export function resolveValidationCaption(
  caption: unknown,
  context?: DynamicContextData,
): string {
  if (caption == null || caption === '') return '';
  const lang = useLanguageStore.getState?.()?.language ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const text = resolveDisplayLabel(caption, lang, defaultLang) || String(caption);
  if (!text.trim()) return '';
  return replaceDynamicContext(text, context);
}

export interface ResolvedNumericValidation {
  rules: ValidationRule;
  caption: string;
}

/**
 * Resolve `validation.min` / `max` / `equal` when they are numbers or dynamic templates.
 * Unresolvable template bounds are omitted so validation is skipped for that rule.
 */
export function resolveNumericValidationRules(
  rules: ValidationRule,
  context?: DynamicContextData,
): ResolvedNumericValidation {
  const resolved: ValidationRule = { ...rules };

  const resolveBoundKey = (key: 'min' | 'max' | 'equal') => {
    const raw = rules[key];
    if (raw === undefined || raw === null || raw === '') {
      delete resolved[key];
      return;
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      resolved[key] = raw;
      return;
    }
    if (typeof raw === 'string') {
      if (!isDynamicThresholdBound(raw)) {
        const n = Number(raw);
        if (Number.isFinite(n)) {
          resolved[key] = n;
          return;
        }
      }
      const n = resolveValidationBound(raw, context);
      if (n !== null) {
        resolved[key] = n;
      } else {
        delete resolved[key];
      }
      return;
    }
    delete resolved[key];
  };

  resolveBoundKey('min');
  resolveBoundKey('max');
  resolveBoundKey('equal');

  if (
    resolved.equal !== undefined &&
    rules.equalWhen !== undefined &&
    !isValidationConditionActive(rules.equalWhen, context)
  ) {
    delete resolved.equal;
  }

  delete resolved.equalWhen;

  const caption = resolveValidationCaption(rules.caption, context);
  return { rules: resolved, caption };
}

export function isNumericValueEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (typeof value === 'string' && value.trim() === '')
  );
}
