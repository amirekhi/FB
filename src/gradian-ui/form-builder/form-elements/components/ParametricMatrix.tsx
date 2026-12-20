'use client';

import React, { useCallback, useMemo } from 'react';
import { KeyValueInput } from './KeyValueInput';
import type { KeyValueInputItem } from './KeyValueInput';
import { BarcodeScannerInput } from './BarcodeScannerInput';
import { replaceDynamicContext } from '../../utils/dynamic-context-replacer';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';

export interface ParametricMatrixProps {
  config?: Record<string, unknown>;
  value?: unknown;
  onChange?: (value: unknown) => void;
  label?: string;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string;
  className?: string;
}

/** Columnar production readings — config-driven wrapper over KeyValueInput + checklist patterns. */
export function ParametricMatrix({
  config = {},
  value,
  onChange,
  label,
  disabled,
  readOnly,
  error,
  className,
}: ParametricMatrixProps) {
  const formData = useDynamicFormContextStore((s) => s.formData);
  const userData = useDynamicFormContextStore((s) => s.userData);

  const dynamicContext = useMemo(
    () => ({ formData, userData }),
    [formData, userData],
  );

  const metadata = (config.metadata ?? config) as Record<string, unknown>;
  const layoutMode = String(
    replaceDynamicContext(String(metadata.layoutMode ?? 'columnar'), dynamicContext) || 'columnar',
  );
  const pivotColumns = String(
    replaceDynamicContext(String(metadata.pivotColumns ?? 'dayIndex'), dynamicContext) || 'dayIndex',
  );
  const copySetpointsOnOpen = metadata.copySetpointsOnOpen === true;
  const enableBarcodeEquipment = metadata.enableBarcodeEquipment === true;

  const resolvedReferenceEntityId = metadata.referenceEntityId
    ? replaceDynamicContext(String(metadata.referenceEntityId), dynamicContext)
  : undefined;

  const items = useMemo(() => {
    if (Array.isArray(value)) return value as KeyValueInputItem[];
    if (value && typeof value === 'object' && Array.isArray((value as { rows?: unknown }).rows)) {
      return (value as { rows: KeyValueInputItem[] }).rows;
    }
    return [];
  }, [value]);

  const handleChange = useCallback(
    (next: KeyValueInputItem[]) => {
      let rows = next;
      if (copySetpointsOnOpen && rows.length > 0) {
        const setpoints = rows.filter((r) => String((r as Record<string, unknown>).rowType) === 'setpoint');
        if (setpoints.length > 0) {
          rows = rows.map((row) => {
            const rt = String((row as Record<string, unknown>).rowType ?? '');
            if (rt && rt !== 'setpoint' && rt !== 'measurement') return row;
            const day = (row as Record<string, unknown>).dayIndex;
            if (day == null) return row;
            const match = setpoints.find((s) => (s as Record<string, unknown>).dayIndex === day);
            return match
              ? { ...row, ...match, rowType: (row as Record<string, unknown>).rowType ?? 'measurement' }
              : row;
          });
        }
      }
      onChange?.(rows);
    },
    [copySetpointsOnOpen, onChange],
  );

  return (
    <div className={className} data-layout={layoutMode} data-pivot={pivotColumns}>
      {label ? (
        <div className="mb-2 text-sm font-medium text-foreground">{label}</div>
      ) : null}
      {enableBarcodeEquipment && !readOnly && !disabled ? (
        <div className="mb-2">
          <BarcodeScannerInput
            config={{ name: 'equipment-barcode', label: 'Scan equipment barcode' }}
            onChange={(scanned) => {
              const code =
                typeof scanned === 'string'
                  ? scanned
                  : Array.isArray(scanned) && scanned[0] && typeof scanned[0] === 'object'
                    ? String((scanned[0] as { rawValue?: string }).rawValue ?? '')
                    : '';
              if (!code || items.length === 0) return;
              const next = [...items];
              const last = { ...(next[next.length - 1] as Record<string, unknown>) };
              last.equipment = code;
              last.equipmentBarcode = code;
              next[next.length - 1] = last as KeyValueInputItem;
              handleChange(next);
            }}
          />
        </div>
      ) : null}
      <KeyValueInput
        config={{
          ...config,
          label: undefined,
          referenceEntityId: resolvedReferenceEntityId || (config.referenceEntityId as string | undefined),
        }}
        value={items}
        onChange={handleChange}
        disabled={disabled}
        readOnly={readOnly}
        showColumnHeader
        defaultViewMode={readOnly || disabled ? 'view' : 'data-entry'}
        enableChangeMode={!readOnly && !disabled}
        emptyStateText="Add parameter readings"
        addButtonText="Add reading"
      />
      {error ? <p className="mt-1 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
