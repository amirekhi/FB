'use client';

import { useEffect, useState } from 'react';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { firstPickerId } from '@/gradian-ui/form-builder/utils/resolve-system-lookup-source.util';
import { API_ENDPOINTS } from '@/gradian-ui/shared/constants';

export type SchemaLookupSourceMode = 'group' | 'targetSchema';

type SchemaLookupSourceFieldProps = {
  name: string;
  groupLabel: string;
  groupDescription: string;
  targetSchemaLabel: string;
  targetSchemaDescription: string;
  modeGroupLabel: string;
  modeTargetSchemaLabel: string;
  /** parameterType filter for parameter-groups picker */
  parameterType: string;
  /** Optional override sourceUrl for parameter-groups (e.g. force-group) */
  groupSourceUrl?: string;
  groupValue?: any[];
  targetSchemaValue?: any[];
  onGroupChange: (selections: any[] | undefined) => void;
  onTargetSchemaChange: (selections: any[] | undefined) => void;
  disabled?: boolean;
};

function normalizeSelection(selections: any[] | null | undefined): any[] | undefined {
  return selections && selections.length > 0 ? selections : undefined;
}

/**
 * Mutually exclusive Parameter-group vs Target-schema binding control for schema builder.
 */
export function SchemaLookupSourceField({
  name,
  groupLabel,
  groupDescription,
  targetSchemaLabel,
  targetSchemaDescription,
  modeGroupLabel,
  modeTargetSchemaLabel,
  parameterType,
  groupSourceUrl,
  groupValue,
  targetSchemaValue,
  onGroupChange,
  onTargetSchemaChange,
  disabled = false,
}: SchemaLookupSourceFieldProps) {
  const derivedMode: SchemaLookupSourceMode = firstPickerId(targetSchemaValue)
    ? 'targetSchema'
    : 'group';
  const [mode, setMode] = useState<SchemaLookupSourceMode>(derivedMode);

  useEffect(() => {
    if (firstPickerId(targetSchemaValue)) {
      setMode('targetSchema');
    } else if (firstPickerId(groupValue)) {
      setMode('group');
    }
  }, [groupValue, targetSchemaValue]);

  const handleModeChange = (next: string) => {
    if (next !== 'group' && next !== 'targetSchema') return;
    if (next === mode) return;
    setMode(next);
    if (next === 'targetSchema') {
      onGroupChange(undefined);
    } else {
      onTargetSchemaChange(undefined);
    }
  };

  return (
    <div className="space-y-2">
      <Tabs value={mode} onValueChange={handleModeChange} className="w-full">
        <TabsList className="grid h-8 w-full grid-cols-2">
          <TabsTrigger value="group" disabled={disabled} className="text-xs">
            {modeGroupLabel}
          </TabsTrigger>
          <TabsTrigger value="targetSchema" disabled={disabled} className="text-xs">
            {modeTargetSchemaLabel}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {mode === 'group' ? (
        <PickerInput
          config={{
            name: `${name}-group`,
            label: groupLabel,
            description: groupDescription,
            targetSchema: 'parameter-groups',
            ...(groupSourceUrl ? { sourceUrl: groupSourceUrl } : {}),
            queryParams: {
              parameterType,
            },
            metadata: {
              allowMultiselect: false,
            },
          }}
          value={groupValue || []}
          onChange={(selections) => {
            onGroupChange(normalizeSelection(selections));
            onTargetSchemaChange(undefined);
          }}
          disabled={disabled}
        />
      ) : (
        <PickerInput
          config={{
            name: `${name}-target-schema`,
            label: targetSchemaLabel,
            description: targetSchemaDescription,
            targetSchema: 'schemas',
            sourceUrl: API_ENDPOINTS.SCHEMAS_SUMMARY,
            metadata: {
              allowMultiselect: false,
            },
            columnMap: {
              response: { data: 'data' },
              item: {
                id: 'id',
                label: 'singular_name',
                icon: 'icon',
              },
            },
          }}
          value={targetSchemaValue || []}
          onChange={(selections) => {
            onTargetSchemaChange(normalizeSelection(selections));
            onGroupChange(undefined);
          }}
          disabled={disabled}
        />
      )}
    </div>
  );
}
