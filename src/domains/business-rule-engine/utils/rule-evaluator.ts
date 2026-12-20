// Business Rule Evaluator
// Evaluates business rules against form values

import {
  BusinessRule,
  Condition,
  ConditionGroup,
  Property,
  RuleEvaluationTrace,
  RuleNodeValidationResult,
} from '../types';
import {
  extractCalendarDayOfMonth,
  parseDynamicDateExpression,
  resolveDynamicDateExpression,
} from './business-rule-dynamic-calculations';
import { safeGetByPath } from '@/gradian-ui/shared/utils/security-utils';

/**
 * Get property value from form values
 */
function getPropertyValue(property: Property | null, formValues: Record<string, any>): any {
  if (!property) return undefined;

  // Try fieldId first (most specific)
  if (property.fieldId && formValues[property.fieldId] !== undefined) {
    return formValues[property.fieldId];
  }

  // Try name (camelCase field name)
  if (property.name && formValues[property.name] !== undefined) {
    return formValues[property.name];
  }

  // Try path (dot notation like "user.profile.email")
  if (property.path) {
    // SECURITY: Use safe path access to prevent prototype pollution.
    const value = safeGetByPath(formValues, property.path);
    if (value !== undefined) {
      return value;
    }

    // Common form payload shape stores field values at root level (e.g. `completeDate`)
    // while business-rule property paths are schema-prefixed (e.g. `Task.completeDate`).
    const dotIndex = property.path.indexOf('.');
    if (dotIndex > 0 && dotIndex < property.path.length - 1) {
      const pathWithoutRoot = property.path.slice(dotIndex + 1);
      const fallbackRootValue = safeGetByPath(formValues, pathWithoutRoot);
      if (fallbackRootValue !== undefined) {
        return fallbackRootValue;
      }
    }
  }

  return undefined;
}

/**
 * Normalize value for comparison (handle arrays from select components)
 */
function normalizeValue(value: any): any {
  // Handle arrays from select components (NormalizedOption[])
  if (Array.isArray(value) && value.length > 0) {
    // If it's an array of objects with id/label/value, extract the id or value
    if (typeof value[0] === 'object' && value[0] !== null) {
      return normalizeCollectionItem(value[0]);
    }
    // Otherwise return first element
    return value[0];
  }
  return value;
}

function normalizeOperatorName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function normalizeCollectionItem(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object') {
    if ('value' in value && value.value != null) return value.value;
    if ('id' in value && value.id != null) {
      const idAsString = String(value.id);
      const looksLikeGeneratedListItemId = /^item-\d+(?:-[a-z0-9]+)+$/i.test(idAsString);
      if (looksLikeGeneratedListItemId) {
        if ('content' in value && value.content != null) return value.content;
        if ('label' in value && value.label != null) return value.label;
        if ('name' in value && value.name != null) return value.name;
        if ('title' in value && value.title != null) return value.title;
        if ('text' in value && value.text != null) return value.text;
      }
      return value.id;
    }
    if ('content' in value && value.content != null) return value.content;
    if ('label' in value && value.label != null) return value.label;
    if ('name' in value && value.name != null) return value.name;
    if ('title' in value && value.title != null) return value.title;
    if ('text' in value && value.text != null) return value.text;
  }
  return value;
}

function normalizeAsArray(value: any): any[] {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCollectionItem(item));
  }
  return [normalizeCollectionItem(value)];
}

function toComparableString(value: any): string {
  const normalized = normalizeCollectionItem(value);
  if (normalized === null || normalized === undefined) return '';
  const str = String(normalized).trim();
  if (
    (str.startsWith("'") && str.endsWith("'")) ||
    (str.startsWith('"') && str.endsWith('"'))
  ) {
    return str.slice(1, -1).trim();
  }
  return str;
}

function normalizeMembershipComparisonArray(value: any): any[] {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCollectionItem(item));
  }

  if (typeof value === 'string') {
    const normalized = toComparableString(value);
    if (normalized.length === 0) {
      return [];
    }

    // Support persisted fixed values saved as comma/semicolon/newline separated text.
    const parts = normalized
      .split(/[,;\n]/)
      .map((part) => toComparableString(part))
      .filter((part) => part.length > 0);

    if (parts.length > 1) {
      return parts;
    }

    return [normalized];
  }

  return [normalizeCollectionItem(value)];
}

function isBlankValue(value: any): boolean {
  if (value === null || value === undefined) return true;

  if (typeof value === 'string') {
    return value.trim() === '';
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return false;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime());
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    // Consider array blank only when all items are blank.
    return value.every((item) => isBlankValue(item));
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, any>;

    // Common normalized option/list item shapes.
    const preferredKeys = ['value', 'label', 'name', 'title', 'text', 'id'];
    for (const key of preferredKeys) {
      if (key in obj && !isBlankValue(obj[key])) {
        return false;
      }
    }

    const keys = Object.keys(obj);
    if (keys.length === 0) return true;

    return keys.every((key) => isBlankValue(obj[key]));
  }

  return String(value).trim() === '';
}

/**
 * True when the form snapshot has at least one non-blank field value (shallow over top-level keys;
 * nested objects/arrays are handled by {@link isBlankValue}).
 * Simulation UIs use this so an empty form does not show every rule as “passed”: empty condition
 * groups still evaluate to true in {@link evaluateRule}.
 */
export function formValuesContainNonBlankInput(values: Record<string, any> | null | undefined): boolean {
  if (values == null || typeof values !== 'object') return false;
  return Object.values(values).some((v) => !isBlankValue(v));
}

function toComparableNumber(value: any): number {
  // Date-like values should compare by timestamp, not Number("Apr 28, 2026") => NaN.
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      const parsed = Date.parse(trimmed);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
  }
  return Number(value);
}

/**
 * Evaluate a single condition
 */
function resolveComparisonValue(condition: Condition, formValues: Record<string, any>): { ok: boolean; value: any } {
  if (condition.valueType === 'fixed') {
    return { ok: true, value: condition.fixedValue };
  }
  if (condition.valueType === 'property' && condition.propertyReference) {
    return { ok: true, value: normalizeValue(getPropertyValue(condition.propertyReference, formValues)) };
  }
  if (condition.valueType === 'dynamic') {
    return { ok: true, value: resolveDynamicDateExpression(condition.fixedValue) };
  }
  return { ok: false, value: undefined };
}

function evaluateDayOfMonthDynamic(
  condition: Condition,
  propertyValue: any,
  operatorName: string
): { isValid: boolean; formValue: any; ruleValue: any } | null {
  if (condition.valueType !== 'dynamic' || condition.property?.type !== 'date') {
    return null;
  }
  const parsed = parseDynamicDateExpression(condition.fixedValue);
  if (!parsed.isDynamic || parsed.kind !== 'dayOfMonth') {
    return null;
  }

  const day = extractCalendarDayOfMonth(propertyValue, parsed.calendar);
  const inRange = day !== null && day >= parsed.minDay && day <= parsed.maxDay;
  const ruleValue = `dom:${parsed.calendar}:${parsed.minDay}:${parsed.maxDay}`;

  let isValid = false;
  switch (operatorName) {
    case 'equals':
    case 'eq':
      isValid = inRange;
      break;
    case 'not_equals':
    case 'neq':
      // Missing day is not treated as “not in range” for membership-style negation.
      if (day === null) {
        isValid = false;
        break;
      }
      isValid = !inRange;
      break;
    case 'greater_than':
    case 'gt':
      isValid = day !== null && day > parsed.maxDay;
      break;
    case 'greater_than_or_equal':
    case 'gte':
      isValid = day !== null && day >= parsed.minDay;
      break;
    case 'less_than':
    case 'lt':
      isValid = day !== null && day < parsed.minDay;
      break;
    case 'less_than_or_equal':
    case 'lte':
      isValid = day !== null && day <= parsed.maxDay;
      break;
    default:
      isValid = false;
      break;
  }

  return {
    isValid,
    formValue: propertyValue,
    ruleValue,
  };
}

function evaluateConditionWithDetails(
  condition: Condition,
  formValues: Record<string, any>
): { isValid: boolean; formValue: any; ruleValue: any } {
  if (!condition.property || !condition.operator) {
    return { isValid: false, formValue: undefined, ruleValue: undefined };
  }

  const rawPropertyValue = getPropertyValue(condition.property, formValues);
  const propertyValue = normalizeValue(rawPropertyValue);
  const operatorName = normalizeOperatorName(condition.operator.name);

  const domResult = evaluateDayOfMonthDynamic(condition, propertyValue, operatorName);
  if (domResult) {
    return domResult;
  }

  const comparison = resolveComparisonValue(condition, formValues);
  if (!comparison.ok) {
    return { isValid: false, formValue: propertyValue, ruleValue: undefined };
  }

  // Keep array payload intact for membership operators.
  const comparisonValue =
    operatorName === 'in' || operatorName === 'not_in'
      ? comparison.value
      : normalizeValue(comparison.value);

  let isValid = false;

  // Evaluate based on operator
  switch (operatorName) {
    case 'equals':
    case 'eq':
      // String comparison with type coercion
      isValid = toComparableString(propertyValue) === toComparableString(comparisonValue);
      break;

    case 'not_equals':
    case 'neq':
      // Do not treat null/undefined as “not equal” to a concrete value (three-valued / SQL-style).
      if (rawPropertyValue === null || rawPropertyValue === undefined) {
        isValid = false;
        break;
      }
      isValid = toComparableString(propertyValue) !== toComparableString(comparisonValue);
      break;

    case 'greater_than':
    case 'gt':
      isValid = toComparableNumber(propertyValue) > toComparableNumber(comparisonValue);
      break;

    case 'greater_than_or_equal':
    case 'gte':
      isValid = toComparableNumber(propertyValue) >= toComparableNumber(comparisonValue);
      break;

    case 'less_than':
    case 'lt':
      isValid = toComparableNumber(propertyValue) < toComparableNumber(comparisonValue);
      break;

    case 'less_than_or_equal':
    case 'lte':
      isValid = toComparableNumber(propertyValue) <= toComparableNumber(comparisonValue);
      break;

    case 'contains':
      if (Array.isArray(rawPropertyValue)) {
        const propArray = normalizeAsArray(rawPropertyValue).map((v) => toComparableString(v));
        const compValue = toComparableString(comparisonValue);
        isValid = propArray.some((item) => item.includes(compValue));
      } else {
        const propStr = toComparableString(propertyValue);
        const compStr = toComparableString(comparisonValue);
        isValid = propStr.includes(compStr);
      }
      break;

    case 'not_contains':
      if (Array.isArray(rawPropertyValue)) {
        const propArray = normalizeAsArray(rawPropertyValue).map((v) => toComparableString(v));
        const compValue = toComparableString(comparisonValue);
        isValid = propArray.every((item) => !item.includes(compValue));
      } else {
        const propStr2 = toComparableString(propertyValue);
        const compStr2 = toComparableString(comparisonValue);
        isValid = !propStr2.includes(compStr2);
      }
      break;

    case 'starts_with':
      isValid = toComparableString(propertyValue).startsWith(toComparableString(comparisonValue));
      break;

    case 'ends_with':
      isValid = toComparableString(propertyValue).endsWith(toComparableString(comparisonValue));
      break;

    case 'in':
      {
        const comparisonArray = normalizeMembershipComparisonArray(comparisonValue);
        const propertyArray = normalizeAsArray(rawPropertyValue);
        const comparisonSet = new Set(
          comparisonArray.map((item) => toComparableString(item))
        );
        isValid = propertyArray.some((item) => comparisonSet.has(toComparableString(item)));
      }
      break;

    case 'not_in':
      {
        const comparisonArray = normalizeMembershipComparisonArray(comparisonValue);
        const propertyArray = normalizeAsArray(rawPropertyValue);
        const comparisonSet = new Set(
          comparisonArray.map((item) => toComparableString(item))
        );
        isValid = propertyArray.every((item) => !comparisonSet.has(toComparableString(item)));
      }
      break;

    case 'is_null':
      isValid = propertyValue === null || propertyValue === undefined;
      break;

    case 'is_not_null':
      isValid = propertyValue !== null && propertyValue !== undefined;
      break;

    case 'is_blank':
      isValid = isBlankValue(rawPropertyValue);
      break;

    case 'is_not_blank':
      isValid = !isBlankValue(rawPropertyValue);
      break;

    default:
      console.warn(`Unknown operator: ${operatorName}`);
      isValid = false;
      break;
  }

  return {
    isValid,
    formValue: propertyValue,
    ruleValue: comparisonValue,
  };
}

function evaluateCondition(condition: Condition, formValues: Record<string, any>): boolean {
  return evaluateConditionWithDetails(condition, formValues).isValid;
}

function applyLogicalOperator(logicalOperator: ConditionGroup['logicalOperator'], results: boolean[]): boolean {
  if (results.length === 0) {
    return true;
  }

  switch (logicalOperator) {
    case 'and':
      return results.every((result) => result === true);
    case 'or':
      return results.some((result) => result === true);
    case 'not':
      return !results.every((result) => result === true);
    default:
      console.warn(`Unknown logical operator: ${logicalOperator}`);
      return false;
  }
}

/**
 * Evaluate a condition group recursively
 */
function evaluateGroup(group: ConditionGroup, formValues: Record<string, any>): boolean {
  // Evaluate all conditions in this group
  const conditionResults = group.conditions.map((condition) =>
    evaluateCondition(condition, formValues)
  );

  // Evaluate nested groups
  const groupResults = group.groups.map((nestedGroup) =>
    evaluateGroup(nestedGroup, formValues)
  );

  // Combine all results
  const allResults = [...conditionResults, ...groupResults];

  return applyLogicalOperator(group.logicalOperator, allResults);
}

function evaluateGroupWithTrace(
  group: ConditionGroup,
  formValues: Record<string, any>,
  trace: {
    groups: Record<string, RuleNodeValidationResult>;
    conditions: Record<string, RuleNodeValidationResult>;
  }
): boolean {
  const conditionResults = group.conditions.map((condition) => {
    const conditionEvaluation = evaluateConditionWithDetails(condition, formValues);
    const property = condition.property;
    trace.conditions[condition.id] = {
      isValid: conditionEvaluation.isValid,
      formValue: conditionEvaluation.formValue,
      ruleValue: conditionEvaluation.ruleValue,
      propertyName: property?.name ?? property?.fieldId ?? property?.path,
      propertyDescription: property?.description,
    };
    return conditionEvaluation.isValid;
  });

  const groupResults = group.groups.map((nestedGroup) =>
    evaluateGroupWithTrace(nestedGroup, formValues, trace)
  );

  const isValid = applyLogicalOperator(group.logicalOperator, [...conditionResults, ...groupResults]);
  trace.groups[group.id] = { isValid };
  return isValid;
}

/**
 * Evaluate a business rule against form values
 * @param rule The business rule to evaluate
 * @param formValues The current form values
 * @returns true if the rule passes, false otherwise
 */
export function evaluateRule(rule: BusinessRule, formValues: Record<string, any>): boolean {
  if (!rule || !rule.rootGroup) {
    return true; // No rule means always true
  }

  return evaluateGroup(rule.rootGroup, formValues);
}

export function evaluateRuleWithTrace(
  rule: BusinessRule,
  formValues: Record<string, any>
): RuleEvaluationTrace {
  if (!rule || !rule.rootGroup) {
    return { isValid: true, groups: {}, conditions: {} };
  }

  const trace: RuleEvaluationTrace = {
    isValid: true,
    groups: {},
    conditions: {},
  };

  trace.isValid = evaluateGroupWithTrace(rule.rootGroup, formValues, trace);
  return trace;
}

