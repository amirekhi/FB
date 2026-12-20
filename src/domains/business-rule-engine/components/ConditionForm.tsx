'use client';

import React from 'react';
import { Condition, Property, Operator } from '../types';
import { SchemaFieldSelector } from './SchemaFieldSelector';
import { OperatorSelector } from './OperatorSelector';
import { ValueInput } from './ValueInput';
import { Button } from '@/components/ui/button';
import { X, Check } from 'lucide-react';
import { ButtonMinimal } from '@/gradian-ui/form-builder/form-elements/components/ButtonMinimal';
import { Input } from '@/gradian-ui/form-builder/form-elements/components/Input';

interface ConditionFormProps {
  condition: Condition;
  properties: Property[];
  operators: Operator[];
  onChange: (updates: Partial<Condition>) => void;
  onCancel?: () => void;
  onSave?: () => void;
  errors?: { field: string; message: string }[];
  showDelete?: boolean;
  compact?: boolean;
  defaultSchemaId?: string;
  lockedSchemaId?: string;
}

export function ConditionForm({
  condition,
  properties,
  operators,
  onChange,
  onCancel,
  onSave,
  errors = [],
  showDelete = true,
  compact = true,
  defaultSchemaId,
  lockedSchemaId,
}: ConditionFormProps) {
  const propertyError = errors.find((e) => e.field === 'property')?.message;
  const operatorError = errors.find((e) => e.field === 'operator')?.message;
  const valueError = errors.find((e) => e.field === 'value')?.message;


  if (compact) {
    return (
      <div className="rounded-2xl border-2 border-slate-300 bg-slate-50/80 p-2 shadow-xs dark:border-slate-600 dark:bg-slate-900/50 sm:p-3">
        <div className="flex flex-col gap-2 items-start">
          <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
            <div className="col-span-1 md:col-span-3">
              <SchemaFieldSelector
                value={condition.property}
                onChange={(property) => onChange({ property })}
                defaultSchemaId={defaultSchemaId}
                lockedSchemaId={lockedSchemaId}
                error={propertyError}
                required
                compact
                stackFieldBelowSchema
              />
            </div>
            <div className="col-span-1 md:col-span-3">
              <OperatorSelector
                operators={operators}
                value={condition.operator}
                onChange={(operator) => onChange({ operator })}
                property={condition.property}
                error={operatorError}
                required
                compact
              />
            </div>
            <div className="col-span-1 md:col-span-5">
              <ValueInput
                condition={condition}
                properties={properties}
                onChange={onChange}
                error={valueError}
                compact
                hideLabel={true}
                lockedSchemaId={lockedSchemaId}
              />
            </div>
            <div className="col-span-1 md:col-span-1 flex justify-end gap-1">
              {onSave && (
                <ButtonMinimal
                  icon={Check}
                  title="Apply condition"
                  color="green"
                  size="sm"
                  className="transition-transform duration-150 hover:scale-105"
                  onClick={onSave}
                />
              )}
              {showDelete && onCancel && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onCancel}
                  className="h-7 w-7 p-0 text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full form (non-compact)
  return (
    <div className="space-y-3 rounded-2xl border-2 border-slate-300 bg-slate-50/80 p-4 shadow-xs dark:border-slate-600 dark:bg-slate-900/50">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-medium">Condition</h4>
        {showDelete && onCancel && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="h-7 w-7 p-0 text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <SchemaFieldSelector
          value={condition.property}
          onChange={(property) => onChange({ property })}
          defaultSchemaId={defaultSchemaId}
          lockedSchemaId={lockedSchemaId}
          error={propertyError}
          required
        />
        <OperatorSelector
          operators={operators}
          value={condition.operator}
          onChange={(operator) => onChange({ operator })}
          property={condition.property}
          error={operatorError}
          required
        />
      </div>
             <ValueInput
               condition={condition}
               properties={properties}
               onChange={onChange}
               error={valueError}
               hideLabel={false}
               lockedSchemaId={lockedSchemaId}
             />
      <div>
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 block">
          Description (Optional)
        </label>
        <Input
          value={condition.description || ''}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="Add description..."
          className="text-sm"
        />
      </div>
    </div>
  );
}

