/**
 * Bidirectional bridge between Business Rule ConditionGroup and list FilterGroup
 * (DataFilterDialog / FilterGroupEditor model).
 */

import type { FilterCondition, FilterGroup, FilterLogicalOperator } from '@/gradian-ui/data-display/types';
import { createEmptyFilterGroup, normalizeOperatorToGenora } from '@/gradian-ui/data-display/utils/filter-group.util';
import type { Condition, ConditionGroup, LogicalOperator, Operator, Property } from '../types';
import { parseDynamicDateExpression } from './business-rule-dynamic-calculations';
import { generateId } from './rule-operations';

function asLogicalOperator(value: unknown): LogicalOperator {
  const normalized = String(value ?? 'and').trim().toLowerCase();
  if (normalized === 'or' || normalized === 'not') return normalized;
  return 'and';
}

function asFilterLogicalOperator(value: unknown): FilterLogicalOperator {
  return asLogicalOperator(value) as FilterLogicalOperator;
}

function resolveColumn(property: Property | null | undefined): string {
  if (!property) return '';
  return String(property.fieldId || property.name || property.id || '').trim();
}

function findProperty(
  properties: Property[],
  column: string,
  preferredSchemaId?: string | null,
): Property | null {
  const key = String(column || '').trim().toLowerCase();
  if (!key) return null;

  const matches = properties.filter((property) => {
    const ids = [property.fieldId, property.name, property.id, property.path]
      .map((value) => String(value || '').trim().toLowerCase())
      .filter(Boolean);
    return ids.includes(key);
  });

  if (matches.length === 0) return null;
  if (preferredSchemaId) {
    const scoped = matches.find((property) => property.schemaId === preferredSchemaId);
    if (scoped) return scoped;
  }
  return matches[0] ?? null;
}

function findOperator(operators: Operator[], operatorName: string): Operator | null {
  const key = normalizeOperatorToGenora(String(operatorName || '').trim()).toLowerCase();
  if (!key) return null;
  return (
    operators.find((operator) => String(operator.name || '').trim().toLowerCase() === key) ||
    operators.find((operator) => String(operator.id || '').trim().toLowerCase() === key) ||
    null
  );
}

/** Preserve filter column identity when the property catalog has no match. */
function stubPropertyFromColumn(
  column: string,
  preferredSchemaId?: string | null,
  type: Property['type'] = 'string',
): Property {
  const key = String(column || '').trim();
  const schemaId = String(preferredSchemaId || '').trim() || undefined;
  return {
    id: schemaId ? `${schemaId}.${key}` : key,
    name: key,
    schemaName: schemaId || '',
    schemaId,
    type,
    path: key,
    fieldId: key,
  };
}

function stubOperatorFromName(operatorName: string): Operator {
  const key = normalizeOperatorToGenora(String(operatorName || '').trim()) || 'eq';
  return {
    id: key,
    name: key,
    title: key,
    symbol: key,
  };
}

function conditionToFilterCondition(condition: Condition): FilterCondition {
  const column = resolveColumn(condition.property);
  const operator = normalizeOperatorToGenora(condition.operator?.name || 'eq');

  if (condition.valueType === 'property') {
    return {
      id: condition.id,
      column,
      operator,
      valueType: 'property',
      value: resolveColumn(condition.propertyReference) || condition.propertyReference?.path || null,
    };
  }

  if (condition.valueType === 'dynamic') {
    return {
      id: condition.id,
      column,
      operator,
      valueType: 'dynamic',
      value: condition.fixedValue,
    };
  }

  return {
    id: condition.id,
    column,
    operator,
    valueType: 'fixed',
    value: condition.fixedValue,
  };
}

export function conditionGroupToFilterGroup(group: ConditionGroup): FilterGroup {
  return {
    id: group.id || generateId(),
    logicalOperator: asFilterLogicalOperator(group.logicalOperator),
    conditions: Array.isArray(group.conditions)
      ? group.conditions.map(conditionToFilterCondition)
      : [],
    groups: Array.isArray(group.groups) ? group.groups.map(conditionGroupToFilterGroup) : [],
  };
}

function filterConditionToCondition(
  condition: FilterCondition,
  properties: Property[],
  operators: Operator[],
  preferredSchemaId?: string | null,
): Condition {
  const valueTypeRaw = String(condition.valueType || 'fixed').trim().toLowerCase();
  const looksDynamic =
    valueTypeRaw === 'dynamic' || parseDynamicDateExpression(condition.value).isDynamic;
  const valueType =
    valueTypeRaw === 'property' ? 'property' : looksDynamic ? 'dynamic' : 'fixed';
  const column = String(condition.column || '').trim();
  const property =
    findProperty(properties, column, preferredSchemaId) ||
    (column
      ? stubPropertyFromColumn(column, preferredSchemaId, valueType === 'dynamic' ? 'date' : 'string')
      : null);
  const operator =
    findOperator(operators, condition.operator) || stubOperatorFromName(condition.operator);

  if (valueType === 'property') {
    const referenceColumn = String(condition.value ?? '').trim();
    const propertyReference =
      findProperty(properties, referenceColumn, preferredSchemaId) ||
      (referenceColumn ? stubPropertyFromColumn(referenceColumn, preferredSchemaId) : null);
    return {
      id: condition.id || generateId(),
      property,
      operator,
      valueType: 'property',
      fixedValue: null,
      propertyReference,
      description: '',
    };
  }

  return {
    id: condition.id || generateId(),
    property,
    operator,
    valueType: valueType === 'dynamic' ? 'dynamic' : 'fixed',
    fixedValue: condition.value ?? null,
    propertyReference: null,
    description: '',
  };
}

export function filterGroupToConditionGroup(
  group: FilterGroup,
  properties: Property[],
  operators: Operator[],
  preferredSchemaId?: string | null,
): ConditionGroup {
  return {
    id: group.id || generateId(),
    logicalOperator: asLogicalOperator(group.logicalOperator),
    conditions: Array.isArray(group.conditions)
      ? group.conditions.map((condition) =>
          filterConditionToCondition(condition, properties, operators, preferredSchemaId),
        )
      : [],
    groups: Array.isArray(group.groups)
      ? group.groups.map((child) =>
          filterGroupToConditionGroup(child, properties, operators, preferredSchemaId),
        )
      : [],
  };
}

/** Empty root with one nested AND group (matches business-rule + filter-dialog defaults). */
export function createEmptyBridgedFilterGroup(): FilterGroup {
  const root = createEmptyFilterGroup('and');
  root.groups = [createEmptyFilterGroup('and')];
  return root;
}
