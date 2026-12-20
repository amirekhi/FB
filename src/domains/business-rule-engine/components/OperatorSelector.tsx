'use client';

import { useMemo } from 'react';
import { Operator, Property } from '../types';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import {
  getOperatorsForPropertyType,
  groupOperatorsByCategory,
} from '../utils/operator-utils';
import { cn } from '@/gradian-ui/shared/utils';

interface OperatorSelectorProps {
  operators: Operator[];
  value: Operator | null;
  onChange: (operator: Operator | null) => void;
  property: Property | null;
  error?: string;
  required?: boolean;
  compact?: boolean;
}

export function OperatorSelector({
  operators,
  value,
  onChange,
  property,
  error,
  required = false,
  compact = false,
}: OperatorSelectorProps) {
  const symbolLooksLikeIconName = (symbol: string): boolean =>
    /^[A-Z][A-Za-z0-9]+$/.test(symbol) && !/[=<>!]/.test(symbol);

  const getOperatorDisplayPrefix = (operator: Operator): string => {
    const name = operator.name.toLowerCase();
    const rawSymbol = String(operator.symbol || '').trim();

    // If backend symbol looks like an icon identifier (e.g., "ChevronLast"),
    // ignore it and use human-friendly operator prefixes.
    const looksLikeIconName = symbolLooksLikeIconName(rawSymbol);
    if (!looksLikeIconName && rawSymbol) {
      return rawSymbol;
    }

    if (['eq', 'equals'].includes(name)) return '=';
    if (['neq', 'not_equals'].includes(name)) return '!=';
    if (['gt', 'greater_than'].includes(name)) return '>';
    if (['gte', 'greater_than_or_equal'].includes(name)) return '>=';
    if (['lt', 'less_than'].includes(name)) return '<';
    if (['lte', 'less_than_or_equal'].includes(name)) return '<=';
    if (name === 'in') return 'IN';
    if (name === 'not_in') return 'NOT IN';
    return '';
  };

  const getOperatorIcon = (operatorName: string): string => {
    const name = operatorName.toLowerCase();
    if (['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'equals', 'not_equals'].includes(name)) {
      return 'Scale';
    }
    if (['contains', 'not_contains', 'starts_with', 'ends_with', 'regex'].includes(name)) {
      return 'Search';
    }
    if (['in', 'not_in'].includes(name)) {
      return 'ListFilter';
    }
    if (['is_null', 'is_not_null', 'is_blank', 'is_not_blank'].includes(name)) {
      return 'CircleOff';
    }
    return 'Waypoints';
  };

  // Filter operators by property type
  const filteredOperators = useMemo(() => {
    return getOperatorsForPropertyType(operators, property?.type || null);
  }, [operators, property]);

  // Group operators by category
  const groupedOperators = useMemo(
    () => groupOperatorsByCategory(filteredOperators),
    [filteredOperators]
  );

  const handleChange = (selectedId: string) => {
    const selected = operators.find((o) => o.id === selectedId);
    onChange(selected || null);
  };

  const operatorValue = value?.id || '';
  const options = useMemo(
    () =>
      Object.entries(groupedOperators).flatMap(([, ops]) =>
        ops.map((op) => ({
          id: op.id,
          value: op.id,
          label: op.title,
          icon:
            (typeof op.symbol === 'string' && symbolLooksLikeIconName(op.symbol)
              ? op.symbol
              : undefined) ||
            op.icon ||
            getOperatorIcon(op.name),
        }))
      ),
    [groupedOperators]
  );

  return (
    <div className="space-y-2">
      {!compact && (
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Operator {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <Select
        options={options}
        value={operatorValue}
        onValueChange={handleChange}
        disabled={!property}
        allowClear={false}
        placeholder={property ? 'Select operator...' : 'Select property first'}
        config={{ name: `operator-${property?.id || 'none'}`, label: '' }}
        size={compact ? 'sm' : 'md'}
        className={cn(error ? 'border-red-500' : '', !property ? 'opacity-50' : '')}
      />
      {value && !compact && (
        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {value.sqlEquivalent && (
            <span className="me-2">SQL: {value.sqlEquivalent}</span>
          )}
        </div>
      )}
      {error && <div className="text-xs text-red-500">{error}</div>}
    </div>
  );
}

