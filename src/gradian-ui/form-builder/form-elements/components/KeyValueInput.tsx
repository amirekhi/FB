'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Braces, GripVertical, RefreshCw, Settings2, Trash2 } from 'lucide-react';
import { ulid } from 'ulid';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useKeyValueDesignComponents } from '@/gradian-ui/schema-manager/hooks/use-form-components';
import { DND_POINTER_SENSOR_OPTIONS } from '@/gradian-ui/shared/utils/dnd-kit-sensors';
import { getDefaultLanguage, isRTL, resolveDisplayLabel, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { baseInputClasses, getLabelClasses } from '../utils/field-styles';
import {
  normalizeKeyValueSelectOptions,
  type KeyValueAiRow,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-ai-yaml.util';
import {
  generateKeyValueRandomRowKey,
  keySlugToProperCaseLabel,
  sanitizeEditModeKey,
} from '../utils/key-value-input-utils';
import { minimizeKeyValueRowsMapForStorage, preservePickerDisplayValue } from '@/gradian-ui/shared/utils/picker-field-storage.util';
import { buildKeyValueSingleInstanceEmit, normalizeKeyValueFieldToInstances } from '@/gradian-ui/shared/utils/key-value-normalize.util';
import { KeyValueAiButton } from './KeyValueAiButton';
import { KeyValueAiDialog } from './KeyValueAiDialog';
import { buildKeyValueAiContext } from '../utils/key-value-ai-context.util';
import type { KeyValueAiContextPayload } from '../hooks/useKeyValueAi';
export {
  KEY_VALUE_REPEATING_GRID_COLUMNS,
  getKeyValueRepeatingFieldColSpanClass,
  KEY_VALUE_REPEATING_FIELDS_GRID_CLASS,
  KEY_VALUE_INPUT_DESIGN_ADD_BUTTON_CLASS,
  KEY_VALUE_INPUT_DESIGN_EMPTY_STATE_CLASS,
  KEY_VALUE_INPUT_DESIGN_FOOTER_CLASS,
  KEY_VALUE_INPUT_DESIGN_PANEL_CLASS,
  KEY_VALUE_INPUT_DESIGN_TABLE_HEADER_CLASS,
  KEY_VALUE_INPUT_PANEL_CLASS,
  KEY_VALUE_INPUT_PANEL_ERROR_CLASS,
  KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
  KEY_VALUE_INPUT_TABLE_HEADER_CLASS,
  KEY_VALUE_INPUT_ROW_CLASS,
  KEY_VALUE_INPUT_ROW_INACTIVE_CLASS,
  KEY_VALUE_INPUT_ROW_DIVIDER_CLASS,
  KEY_VALUE_INPUT_ROW_DRAGGING_CLASS,
  KEY_VALUE_INPUT_FOOTER_CLASS,
  KEY_VALUE_INPUT_DATA_SHELL_CLASS,
  KEY_VALUE_INPUT_FIELD_CARD_BODY_CLASS,
  KEY_VALUE_INPUT_FIELD_CARD_CLASS,
  KEY_VALUE_INPUT_FIELD_CELL_CLASS,
  KEY_VALUE_INPUT_EMPTY_STATE_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS,
  KEY_VALUE_INPUT_ADD_BUTTON_CLASS,
} from '../utils/key-value-repeating-layout';
import {
  KEY_VALUE_INPUT_EMPTY_STATE_CLASS,
  KEY_VALUE_INPUT_FIELD_CARD_BODY_CLASS,
  KEY_VALUE_INPUT_FIELD_CARD_CLASS,
  KEY_VALUE_INPUT_FIELD_CELL_CLASS,
  KEY_VALUE_INPUT_FOOTER_CLASS,
  KEY_VALUE_INPUT_DESIGN_ADD_BUTTON_CLASS,
  KEY_VALUE_INPUT_DESIGN_EMPTY_STATE_CLASS,
  KEY_VALUE_INPUT_DESIGN_FOOTER_CLASS,
  KEY_VALUE_INPUT_DESIGN_PANEL_CLASS,
  KEY_VALUE_INPUT_DESIGN_TABLE_HEADER_CLASS,
  KEY_VALUE_INPUT_PANEL_CLASS,
  KEY_VALUE_INPUT_PANEL_ERROR_CLASS,
  KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
  KEY_VALUE_INPUT_ROW_CLASS,
  KEY_VALUE_INPUT_ROW_DIVIDER_CLASS,
  KEY_VALUE_INPUT_ROW_DRAGGING_CLASS,
  KEY_VALUE_INPUT_ROW_INACTIVE_CLASS,
  KEY_VALUE_INPUT_TABLE_HEADER_CLASS,
  KEY_VALUE_INPUT_ADD_BUTTON_CLASS,
  KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS,
  KEY_VALUE_REPEATING_FIELDS_GRID_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS,
  getKeyValueRepeatingFieldColSpanClass,
} from '../utils/key-value-repeating-layout';
import { KeyValueChecklistEmptyState } from './KeyValueChecklistEmptyState';
import { KeyValueInputChecklistLoadingSkeleton } from './KeyValueInputChecklistLoadingSkeleton';
export { KeyValueChecklistEmptyState } from './KeyValueChecklistEmptyState';
export { KeyValueInputChecklistLoadingSkeleton } from './KeyValueInputChecklistLoadingSkeleton';
import type { FormElementProps, FormElementRef } from '../types';
import { FormElementFactory } from './FormElementFactory';
import { Select } from './Select';
import { Switch as FormSwitch } from './Switch';
import { TextInput } from './TextInput';
import { AddButtonFull } from './AddButtonFull';
import { getIndexedDbItem, setIndexedDbItem } from '@/gradian-ui/shared/utils/indexdb-utils';
import {
  buildChecklistGroupIndexedDbKey,
  extractPickerOrIdField,
  unwrapKeyValueChecklistStoredValue,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-checklist-utils';
import { isRatingChecklistGroup } from '@/gradian-ui/shared/constants/rating.constants';
import {
  fetchRatingParameterDefinitions,
  resolveRatingLookupFromParentSchema,
} from '@/gradian-ui/form-builder/form-elements/utils/fetch-rating-parameter-definitions';
import {
  resolveKeyValueAllowReorder,
  resolveKeyValueUseRandomKey,
  resolveKeyValueAllowedComponentTypes,
  filterKeyValueDesignComponents,
  coerceKeyValueComponentType,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-field-config';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  createKeyValueNotApplicableValue,
  hasKeyValueFieldRecords,
  isKeyValueNotApplicableValue,
  stripKeyValueNotApplicableWrapper,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-not-applicable-utils';
import { KeyValueNotApplicableSwitch } from './KeyValueNotApplicableSwitch';
import { KeyValueFieldEditorDialog } from '@/gradian-ui/schema-manager/components/KeyValueFieldEditorDialog';
import { KeyValueInputRepeating } from './KeyValueInputRepeating';
import {
  buildKeyValueRowElementValidation,
  formFieldToKeyValueRowPatch,
  keyValueRowToFormField,
  mergeKeyValueDefinitionFieldConfigFromPrevious,
  resolveKeyValueRowComponentType,
  resolveKeyValueRowFullWidth,
  resolveKeyValueRowLabelScope,
  resolveKeyValueRowAutoFillInCopy,
  resolveKeyValueRowIncludeInCopy,
  resolveKeyValueRowRequired,
  resolveKeyValueRowUnique,
  sanitizeKeyValueRowFieldConfig,
  type KeyValueLabelScope,
  type KeyValueRowFieldConfig,
} from '@/gradian-ui/schema-manager/utils/field-data-source-utils';

export type KeyValueInputViewMode = 'free-mode' | 'data-entry' | 'edit' | 'view';

export type KeyValueInputItem = {
  id: string;
  enabled: boolean;
  key: string;
  label?: any;
  value: any;
  componentType?: string;
  required?: boolean;
  inactive?: boolean;
  /** When false, field value is omitted when duplicating a repeating checklist instance. Default: true. */
  includeInCopy?: boolean;
  /**
   * When false, this target-schema column is not expanded/locked by mustCopyDataFirst.
   * Default: true (legacy: all target-schema selects/pickers expand).
   */
  autoFillInCopy?: boolean;
  /** When true, values for this column must be unique across repeating checklist instances. Default: false. */
  unique?: boolean;
  /** When true, this row spans all HMI/label grid columns. Default: false. */
  fullWidth?: boolean;
  /**
   * When true, this field's value is the Excel worksheet name.
   * If that value is set, it is also used in the export file name.
   */
  excelSheet?: boolean;
  /**
   * Where this HMI line appears across content-repeat panels.
   * `all` = every panel, `main` = first only, `repeat` = panels after the first.
   */
  labelScope?: KeyValueLabelScope;
  /** @deprecated Prefer `labelScope: 'main'`. */
  hideInRepeats?: boolean;
  /** Placeholder, validation, data source, and other field settings for design-mode rows. */
  fieldConfig?: KeyValueRowFieldConfig;
};

export interface KeyValueInputProps extends Omit<FormElementProps, 'value' | 'onChange' | 'config'> {
  config?: any;
  /**
   * Design / free-mode rows, a flat values map, or repeating checklist instances
   * (`{ id, values }` / `{ id, values, checklistGroupId }`).
   */
  value?:
    | KeyValueInputItem[]
    | Record<string, unknown>
    | Array<{
        id?: string;
        values?: Record<string, unknown>;
        checklistGroupId?: string;
        [key: string]: unknown;
      }>;
  onChange?: (value: any) => void;
  title?: string;
  description?: string;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addButtonText?: string;
  emptyStateText?: string;
  showActiveToggle?: boolean;
  showColumnHeader?: boolean;
  /**
   * Free-mode only: show an include switch column using `includeInCopy`.
   * Default: false. (Edit-mode include column is driven by checklist formData.)
   */
  freeModeIncludeInCopyColumn?: boolean;
  /** Header label for the free-mode include column. Default: "Include". */
  freeModeIncludeInCopyColumnLabel?: string;
  /** Default `includeInCopy` for newly added free-mode rows when the column is shown. Default: true. */
  defaultIncludeInCopy?: boolean;
  /**
   * Free-mode only: show a full-width switch column using `fullWidth`.
   * Default: false.
   */
  freeModeFullWidthColumn?: boolean;
  /** Header label for the free-mode full-width column. Default: "Full width". */
  freeModeFullWidthColumnLabel?: string;
  /** Default `fullWidth` for newly added free-mode rows when the column is shown. Default: false. */
  defaultFullWidth?: boolean;
  /**
   * Free-mode only: show an Excel-sheet switch column using `excelSheet`.
   * Default: false.
   */
  freeModeExcelSheetColumn?: boolean;
  /** Header label for the free-mode Excel-sheet column. Default: "Excel sheet". */
  freeModeExcelSheetColumnLabel?: string;
  /** Default `excelSheet` for newly added free-mode rows when the column is shown. Default: false. */
  defaultExcelSheet?: boolean;
  /**
   * Free-mode only: show a label-scope select using `labelScope`.
   * Default: false.
   */
  freeModeLabelScopeColumn?: boolean;
  /** Header / chip label for the free-mode label-scope select. Default: "Labels". */
  freeModeLabelScopeColumnLabel?: string;
  /** Options for the label-scope select. Defaults to All / Main / Repeat. */
  freeModeLabelScopeOptions?: Array<{ value: KeyValueLabelScope; label: string }>;
  /** Default `labelScope` for newly added free-mode rows when the column is shown. Default: `all`. */
  defaultLabelScope?: KeyValueLabelScope;
  /**
   * @deprecated Use `freeModeLabelScopeColumn`.
   */
  freeModeHideInRepeatsColumn?: boolean;
  /** @deprecated Use `freeModeLabelScopeColumnLabel`. */
  freeModeHideInRepeatsColumnLabel?: string;
  /** @deprecated Use `defaultLabelScope`. */
  defaultHideInRepeats?: boolean;
  defaultViewMode?: KeyValueInputViewMode;
  viewMode?: KeyValueInputViewMode;
  onViewModeChange?: (viewMode: KeyValueInputViewMode) => void;
  enableChangeMode?: boolean;
  showViewModeSelect?: boolean;
  referenceEntityId?: string;
  targetSchema?: string;
  /**
   * Field on the referenced record that stores row definitions.
   * Default: `checklist` (checklist groups). Service templates use `serviceActivities`.
   */
  definitionField?: string;
  /**
   * When true with a referenced checklist, persist as `[{ checklistGroupId, values }]` using the picker id from `checklistGroupField`.
   * Default: true when `referenceEntityId` resolves (referenced checklist); set false to persist a flat values map instead.
   */
  persistChecklistAsInstance?: boolean;
  /** FormData key for checklist group id. Default: `checklistGroup`. */
  checklistGroupField?: string;
  /**
   * When true, renders as a repeating list ({@link ListInput}) or structured checklist instances
   * when `referenceEntityId` is set. Default: false (key-value map / design modes).
   */
  isRepeating?: boolean;
  /**
   * When true, rows/instances can be drag-reordered (free-mode, edit mode, and repeating mode).
   * Default: false.
   */
  allowReorder?: boolean;
  /**
   * Design (edit) mode: assign a random read-only key per row.
   * Also read from `validation.useRandomKey` / `validation.userRandomKey`.
   */
  useRandomKey?: boolean;
  /**
   * Design mode: component types shown in the row picker.
   * Also read from `validation.allowedComponentTypes` (array or comma-separated string).
   * Omit to offer every registered component.
   */
  allowedComponentTypes?: string[];
  /**
   * When true, show the data-entry "Generate with AI" footer button.
   * Also read from `validation.showAiGenerate` / `config.showAiGenerate`.
   * Default: false (opt-in).
   */
  showAiGenerate?: boolean;
}

export function createKeyValueInputItem(
  partial: Partial<KeyValueInputItem> & { options?: unknown } = {},
): KeyValueInputItem {
  const fieldConfigBase =
    partial.fieldConfig && typeof partial.fieldConfig === 'object'
      ? { ...partial.fieldConfig }
      : ({} as KeyValueRowFieldConfig);

  // Lift checklist top-level `options` into fieldConfig (Select reads config.options).
  const rawOptions =
    (fieldConfigBase as { options?: unknown }).options ?? partial.options;
  const normalizedOptions = normalizeKeyValueSelectOptions(rawOptions);
  if (normalizedOptions) {
    (fieldConfigBase as { options?: unknown }).options = normalizedOptions;
  }

  const hasFieldConfig = Object.keys(fieldConfigBase).length > 0;

  return sanitizeKeyValueRowFieldConfig({
    id: partial.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    enabled: partial.enabled ?? true,
    key: partial.key ?? '',
    label: partial.label,
    value: partial.value ?? '',
    componentType: resolveKeyValueRowComponentType(partial),
    required: resolveKeyValueRowRequired(partial),
    inactive: partial.inactive ?? false,
    includeInCopy: resolveKeyValueRowIncludeInCopy(partial),
    autoFillInCopy: resolveKeyValueRowAutoFillInCopy(partial),
    unique: resolveKeyValueRowUnique(partial),
    fullWidth: resolveKeyValueRowFullWidth(partial),
    ...(partial.excelSheet !== undefined ? { excelSheet: partial.excelSheet === true } : {}),
    labelScope: resolveKeyValueRowLabelScope(partial),
    fieldConfig: hasFieldConfig ? fieldConfigBase : undefined,
  });
}

function normalizeRows(value: KeyValueInputItem[] | undefined): KeyValueInputItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((row) => createKeyValueInputItem(row));
}

function sanitizeRowsForStorage(rows: KeyValueInputItem[]): KeyValueInputItem[] {
  return rows.map((row) => sanitizeKeyValueRowFieldConfig(row));
}

function isKeyValueDataObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function createRowsFromDataObject(value: unknown): KeyValueInputItem[] {
  if (!isKeyValueDataObject(value)) return [];

  return Object.entries(value).map(([key, entryValue]) =>
    createKeyValueInputItem({
      id: `kv-${key}`,
      key,
      label: key,
      value: entryValue,
    })
  );
}

function applyDataObjectToRows(rows: KeyValueInputItem[], value: unknown): KeyValueInputItem[] {
  if (!isKeyValueDataObject(value)) return rows;

    return rows.map((row) => {
      const key = row.key.trim();
      if (!key || !Object.prototype.hasOwnProperty.call(value, key)) return row;
      const incoming = value[key];
      return {
        ...row,
        value: preservePickerDisplayValue(row.value, incoming, row.componentType),
      };
    });
}

function applyValueToDefinitionRows(rows: KeyValueInputItem[], value: unknown): KeyValueInputItem[] {
  if (Array.isArray(value)) {
    const valuesByKey = new Map(
      normalizeRows(value)
        .map((row) => [row.key.trim(), row.value] as const)
        .filter(([key]) => key)
    );

    return rows.map((row) => {
      const key = row.key.trim();
      if (!key || !valuesByKey.has(key)) return row;
      const incoming = valuesByKey.get(key);
      return {
        ...row,
        value: preservePickerDisplayValue(row.value, incoming, row.componentType),
      };
    });
  }

  return applyDataObjectToRows(rows, value);
}

function rowsToDataObject(rows: KeyValueInputItem[]): Record<string, unknown> {
  return minimizeKeyValueRowsMapForStorage(rows.filter(isRowVisible));
}

function areRowsEquivalent(a: KeyValueInputItem[], b: KeyValueInputItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((row, index) => {
    const other = b[index];
    return (
      other &&
      row.id === other.id &&
      row.enabled === other.enabled &&
      row.key === other.key &&
      JSON.stringify(row.label ?? null) === JSON.stringify(other.label ?? null) &&
      row.value === other.value &&
      row.componentType === other.componentType &&
      row.required === other.required &&
      row.inactive === other.inactive &&
      row.includeInCopy === other.includeInCopy &&
      row.autoFillInCopy === other.autoFillInCopy &&
      row.unique === other.unique &&
      row.fullWidth === other.fullWidth &&
      row.excelSheet === other.excelSheet &&
      row.labelScope === other.labelScope &&
      JSON.stringify(row.fieldConfig ?? null) === JSON.stringify(other.fieldConfig ?? null)
    );
  });
}

/** Keep locally edited fieldConfig when refreshing definitions from cache/API. */
function mergeFieldConfigFromPrevious(
  nextRows: KeyValueInputItem[],
  previousRows: KeyValueInputItem[],
): KeyValueInputItem[] {
  return mergeKeyValueDefinitionFieldConfigFromPrevious(nextRows, previousRows);
}

function isValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function isRowVisible(row: KeyValueInputItem): boolean {
  return row.enabled !== false && row.inactive !== true;
}

function isRowRequired(row: KeyValueInputItem): boolean {
  return isRowVisible(row) && row.required !== false;
}

function KeyValueFieldLabel({
  label,
  required,
  error,
  htmlFor,
}: {
  label: ReactNode;
  required?: boolean;
  error?: boolean;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={getLabelClasses({ error: Boolean(error) })} dir="auto">
      {label}
      {required ? (
        <span className="text-red-500 ms-1 dark:text-red-400" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  );
}

function normalizeKeyForComparison(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function hasDuplicateKeys(rows: KeyValueInputItem[]): boolean {
  const seenKeys = new Set<string>();

  for (const row of rows) {
    const key = normalizeKeyForComparison(row.key);
    if (!key) continue;
    if (seenKeys.has(key)) return true;
    seenKeys.add(key);
  }

  return false;
}

function isDuplicateKeyForRow(rows: KeyValueInputItem[], rowId: string, key: string): boolean {
  const normalizedKey = normalizeKeyForComparison(key);
  if (!normalizedKey) return false;

  return rows.some((row) => row.id !== rowId && normalizeKeyForComparison(row.key) === normalizedKey);
}

/** Primary free-mode columns: drag | key | value | inactive | delete */
function freeModePrimaryGridClass(showDragHandle = false): string {
  if (showDragHandle) {
    return 'md:grid-cols-[2rem_minmax(7rem,1fr)_minmax(9rem,1.35fr)_4.75rem_2.25rem]';
  }
  return 'md:grid-cols-[minmax(7rem,1fr)_minmax(9rem,1.35fr)_4.75rem_2.25rem]';
}

/** Match Select trigger: h-10 + rounded-xl. */
const FREE_MODE_CONTROL_CLASS =
  'font-estedad h-10 w-full rounded-xl text-xs';

function FreeModeOptionSwitch({
  fieldName,
  rowId,
  field,
  label,
  checked,
  disabled,
  onCheckedChange,
}: {
  fieldName: string;
  rowId: string;
  field: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        'inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground',
        disabled && 'cursor-not-allowed opacity-50'
      )}
    >
      <FormSwitch
        config={{ name: `${fieldName}.${rowId}.${field}`, label: '' }}
        checked={checked}
        onChange={(next) => onCheckedChange(Boolean(next))}
        disabled={disabled}
        compact
      />
      <span className="min-w-0 leading-none" dir="auto">
        {label}
      </span>
    </label>
  );
}

/** Design-mode table: drag | key | label | component | config | required | [unique] | [includeInCopy|autoFillInCopy] | inactive */
const KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_CLASS =
  'md:grid md:grid-cols-[2rem_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_UNIQUE_CLASS =
  'md:grid md:grid-cols-[2rem_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.25rem,5.75rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_INCLUDE_COPY_CLASS =
  'md:grid md:grid-cols-[2rem_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_UNIQUE_INCLUDE_COPY_CLASS =
  'md:grid md:grid-cols-[2rem_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.25rem,5.75rem)_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_CLASS =
  'md:grid md:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_UNIQUE_CLASS =
  'md:grid md:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.25rem,5.75rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_INCLUDE_COPY_CLASS =
  'md:grid md:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_UNIQUE_INCLUDE_COPY_CLASS =
  'md:grid md:grid-cols-[minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(10rem,12rem)_2.75rem_minmax(5.75rem,6.25rem)_minmax(5.25rem,5.75rem)_minmax(5.75rem,6.25rem)_minmax(5.75rem,6.25rem)] md:items-center';

const KEY_VALUE_EDIT_MODE_TABLE_MIN_WIDTH = 'min-w-[52rem]';
const KEY_VALUE_EDIT_MODE_TABLE_MIN_WIDTH_WIDE = 'min-w-[60rem]';

interface SortableEditRowProps {
  row: KeyValueInputItem;
  children: ReactNode;
  isSortable: boolean;
  showDragHandle: boolean;
  isDragSessionActive: boolean;
  gridClassName?: string;
}

interface SortableDataEntryFieldProps {
  row: KeyValueInputItem;
  children: ReactNode;
  isSortable: boolean;
  isDragSessionActive: boolean;
}

function SortableDataEntryField({ row, children, isSortable, isDragSessionActive }: SortableDataEntryFieldProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
    disabled: !isSortable,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragSessionActive ? transition : undefined,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm ring-1 ring-slate-900/[0.03] dark:border-slate-700/80 dark:bg-slate-900/50 dark:ring-white/[0.04]',
        isDragging && KEY_VALUE_INPUT_ROW_DRAGGING_CLASS,
      )}
    >
      {isSortable ? (
        <div className="flex items-start gap-2">
          <button
            type="button"
            className="mt-0.5 flex h-8 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            disabled={!isSortable}
            aria-label={`Reorder ${row.key || 'field'}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function SortableEditRow({
  row,
  children,
  isSortable,
  showDragHandle,
  isDragSessionActive,
  gridClassName,
}: SortableEditRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
    disabled: !isSortable,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragSessionActive ? transition : undefined,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'grid gap-2 px-4 py-2.5',
        KEY_VALUE_INPUT_ROW_CLASS,
        showDragHandle
          ? (gridClassName ?? KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_CLASS)
          : (gridClassName ?? KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_CLASS),
        isDragging && KEY_VALUE_INPUT_ROW_DRAGGING_CLASS
      )}
    >
      {showDragHandle ? (
        <button
          type="button"
          className="flex h-9 touch-none cursor-grab items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          disabled={!isSortable}
          aria-label={`Reorder ${row.key || 'row'}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {children}
    </div>
  );
}

interface FreeModeMappingRowProps {
  row: KeyValueInputItem;
  fieldName: string;
  enableSort: boolean;
  isDragSessionActive: boolean;
  isLocked: boolean;
  /** Non-repeating free-mode: show translated label instead of editable key when available. */
  showTranslatedLabel?: boolean;
  includeInCopyColumn: boolean;
  includeInCopyColumnLabel: string;
  fullWidthColumn: boolean;
  fullWidthColumnLabel: string;
  excelSheetColumn: boolean;
  excelSheetColumnLabel: string;
  labelScopeColumn: boolean;
  labelScopeColumnLabel: string;
  labelScopeOptions: Array<{ value: KeyValueLabelScope; label: string }>;
  keyLabel: string;
  valueLabel: string;
  inactiveLabel: string;
  reorderLabel: string;
  deleteLabel: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  onUpdate: (id: string, patch: Partial<KeyValueInputItem>) => void;
  onDelete: (id: string) => void;
}

/** Free-mode row: key/value primary line + optional labeled switch chips. */
function FreeModeMappingRow({
  row,
  fieldName,
  enableSort,
  isDragSessionActive,
  isLocked,
  showTranslatedLabel = false,
  includeInCopyColumn,
  includeInCopyColumnLabel,
  fullWidthColumn,
  fullWidthColumnLabel,
  excelSheetColumn,
  excelSheetColumnLabel,
  labelScopeColumn,
  labelScopeColumnLabel,
  labelScopeOptions,
  keyLabel,
  valueLabel,
  inactiveLabel,
  reorderLabel,
  deleteLabel,
  keyPlaceholder,
  valuePlaceholder,
  onUpdate,
  onDelete,
}: FreeModeMappingRowProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const hasLabelField =
    row.label != null &&
    row.label !== '' &&
    !(Array.isArray(row.label) && row.label.length === 0);
  const translatedLabel =
    resolveDisplayLabel(row.label ?? row.key, language, defaultLang).trim() ||
    row.key ||
    '';
  // Non-repeating free-mode: show translated label (not raw key) when the row has a label.
  const useLabelDisplay = showTranslatedLabel && hasLabelField;
  const rowNameForAria = useLabelDisplay ? translatedLabel : row.key || '';

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
    disabled: !enableSort || isLocked,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragSessionActive ? transition : undefined,
    opacity: isDragging ? 0.6 : 1,
  };

  const dragButtonClass =
    'touch-none cursor-grab items-center justify-center rounded-lg text-muted-foreground/80 transition-colors hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200';

  const hasOptionSwitches = includeInCopyColumn || fullWidthColumn || excelSheetColumn;
  const hasOptionControls = hasOptionSwitches || labelScopeColumn;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex flex-col gap-2 px-4 py-3',
        KEY_VALUE_INPUT_ROW_CLASS,
        row.inactive && KEY_VALUE_INPUT_ROW_INACTIVE_CLASS,
        isDragging && KEY_VALUE_INPUT_ROW_DRAGGING_CLASS
      )}
    >
      <div className="flex items-center justify-between gap-2 md:hidden">
        {enableSort ? (
          <button
            type="button"
            className={cn(dragButtonClass, 'inline-flex h-10 gap-2 px-2.5')}
            disabled={isLocked}
            aria-label={`${reorderLabel} ${rowNameForAria}`.trim()}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4 shrink-0" />
            <span className="text-xs font-medium">{reorderLabel}</span>
          </button>
        ) : (
          <span />
        )}
        {!isLocked ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onDelete(row.id)}
            className="h-10 w-10 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
            aria-label={`${deleteLabel} ${rowNameForAria}`.trim()}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>

      <div
        className={cn(
          'flex flex-col gap-2',
          'md:grid md:items-center md:gap-2',
          freeModePrimaryGridClass(enableSort)
        )}
      >
        {enableSort ? (
          <button
            type="button"
            className={cn(dragButtonClass, 'hidden h-10 w-full md:flex')}
            disabled={isLocked}
            aria-label={`${reorderLabel} ${rowNameForAria}`.trim()}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        ) : null}

        <div className="min-w-0 space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground md:hidden">{keyLabel}</Label>
          {useLabelDisplay ? (
            <div
              className={cn(
                FREE_MODE_CONTROL_CLASS,
                baseInputClasses,
                'flex items-center truncate bg-muted/40 text-sm font-medium text-foreground',
              )}
              dir="auto"
              title={translatedLabel}
            >
              {translatedLabel}
            </div>
          ) : (
            <TextInput
              config={{ name: `${fieldName}.${row.id}.key`, label: '' }}
              value={row.key}
              onChange={(key) => onUpdate(row.id, { key: String(key ?? '') })}
              placeholder={keyPlaceholder}
              className={FREE_MODE_CONTROL_CLASS}
              disabled={isLocked}
            />
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground md:hidden">{valueLabel}</Label>
          <TextInput
            config={{ name: `${fieldName}.${row.id}.value`, label: '' }}
            value={row.value ?? ''}
            onChange={(value) => onUpdate(row.id, { value })}
            placeholder={valuePlaceholder}
            className={FREE_MODE_CONTROL_CLASS}
            disabled={isLocked}
          />
        </div>

        <div className="flex h-10 items-center justify-between gap-3 md:justify-center">
          <Label className="text-[11px] font-medium text-muted-foreground md:hidden">{inactiveLabel}</Label>
          <FormSwitch
            config={{ name: `${fieldName}.${row.id}.inactive`, label: '' }}
            checked={row.inactive === true}
            onChange={(checked) => onUpdate(row.id, { inactive: Boolean(checked) })}
            disabled={isLocked}
            compact
          />
        </div>

        {!isLocked ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onDelete(row.id)}
            className="hidden h-10 w-10 justify-self-center text-muted-foreground hover:text-red-600 dark:hover:text-red-400 md:inline-flex"
            aria-label={`${deleteLabel} ${rowNameForAria}`.trim()}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <span className="hidden md:block" aria-hidden />
        )}
      </div>

      {hasOptionControls ? (
        <div
          className={cn(
            'flex flex-col gap-2',
            'md:grid md:items-center md:gap-2',
            freeModePrimaryGridClass(enableSort)
          )}
        >
          {enableSort ? <span className="hidden md:block" aria-hidden /> : null}
          <div className="flex min-w-0 flex-wrap items-center gap-2 md:col-span-2">
            {labelScopeColumn ? (
              <div className="min-w-[11rem] flex-1 basis-[11rem] sm:min-w-[13rem] sm:basis-[13rem]">
                <Label className="mb-1 block text-[11px] font-medium text-muted-foreground md:hidden">
                  {labelScopeColumnLabel}
                </Label>
                <Select
                  value={resolveKeyValueRowLabelScope(row)}
                  onValueChange={(next) => {
                    const scope =
                      next === 'main' || next === 'repeat' || next === 'all' ? next : 'all';
                    onUpdate(row.id, { labelScope: scope, hideInRepeats: undefined });
                  }}
                  options={labelScopeOptions}
                  allowClear={false}
                  disabled={isLocked}
                  placeholder={labelScopeColumnLabel}
                  className="w-full"
                />
              </div>
            ) : null}
            {includeInCopyColumn ? (
              <FreeModeOptionSwitch
                fieldName={fieldName}
                rowId={row.id}
                field="includeInCopy"
                label={includeInCopyColumnLabel}
                checked={row.includeInCopy === true}
                disabled={isLocked}
                onCheckedChange={(checked) => onUpdate(row.id, { includeInCopy: checked })}
              />
            ) : null}
            {fullWidthColumn ? (
              <FreeModeOptionSwitch
                fieldName={fieldName}
                rowId={row.id}
                field="fullWidth"
                label={fullWidthColumnLabel}
                checked={row.fullWidth === true}
                disabled={isLocked}
                onCheckedChange={(checked) => onUpdate(row.id, { fullWidth: checked })}
              />
            ) : null}
            {excelSheetColumn ? (
              <FreeModeOptionSwitch
                fieldName={fieldName}
                rowId={row.id}
                field="excelSheet"
                label={excelSheetColumnLabel}
                checked={row.excelSheet === true}
                disabled={isLocked}
                onCheckedChange={(checked) => onUpdate(row.id, { excelSheet: checked })}
              />
            ) : null}
          </div>
          <span className="hidden md:block" aria-hidden />
          <span className="hidden md:block" aria-hidden />
        </div>
      ) : null}
    </div>
  );
}

const KeyValueInputStandard = forwardRef<FormElementRef, KeyValueInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      required = false,
      className,
      title,
      description,
      keyPlaceholder,
      valuePlaceholder,
      addButtonText,
      emptyStateText,
      showColumnHeader = true,
      freeModeIncludeInCopyColumn = false,
      freeModeIncludeInCopyColumnLabel,
      defaultIncludeInCopy,
      freeModeFullWidthColumn = false,
      freeModeFullWidthColumnLabel,
      defaultFullWidth,
      freeModeExcelSheetColumn = false,
      freeModeExcelSheetColumnLabel,
      defaultExcelSheet,
      freeModeLabelScopeColumn = false,
      freeModeLabelScopeColumnLabel,
      freeModeLabelScopeOptions,
      defaultLabelScope,
      freeModeHideInRepeatsColumn = false,
      freeModeHideInRepeatsColumnLabel,
      defaultHideInRepeats,
      defaultViewMode,
      viewMode,
      onViewModeChange,
      enableChangeMode,
      showViewModeSelect,
      referenceEntityId,
      targetSchema,
      definitionField,
      persistChecklistAsInstance,
      checklistGroupField,
      allowReorder,
      useRandomKey,
      allowedComponentTypes,
      showAiGenerate,
    },
    ref
  ) => {
    const validationConfigEarly =
      config?.validation && typeof config.validation === 'object' ? config.validation : {};

    const [referenceLoading, setReferenceLoading] = useState(false);
    const [referenceError, setReferenceError] = useState<string | null>(null);
    const [jsonDialogOpen, setJsonDialogOpen] = useState(false);
    const [jsonDialogMode, setJsonDialogMode] = useState<'data' | 'configuration'>('data');
    const [fieldConfigRowId, setFieldConfigRowId] = useState<string | null>(null);
    const [pendingFocusRowId, setPendingFocusRowId] = useState<string | null>(null);
    const [addHintErrorKey, setAddHintErrorKey] = useState<string | null>(null);
    const [addHintErrorRaw, setAddHintErrorRaw] = useState<string | null>(null);
    const [aiDialogOpen, setAiDialogOpen] = useState(false);
    const [aiContext, setAiContext] = useState<KeyValueAiContextPayload | null>(null);
    const [aiContextLoading, setAiContextLoading] = useState(false);
    const [storedRowDefinitions, setStoredRowDefinitions] = useState<KeyValueInputItem[]>(() => {
      const vm = unwrapKeyValueChecklistStoredValue(value).valueForMerge;
      return normalizeRows(Array.isArray(vm) ? vm : []);
    });
    const keyInputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
    const formSchema = useDynamicFormContextStore((state) => state.formSchema);
    const parentFormSchema = useDynamicFormContextStore((state) => state.parentFormSchema);
    const formData = useDynamicFormContextStore((state) => state.formDataDebounced);
    const referenceData = useDynamicFormContextStore((state) => state.referenceData);
    const dynamicContext = useMemo(
      () => ({ formSchema, parentFormSchema, formData, referenceData }),
      [formSchema, parentFormSchema, formData, referenceData],
    );
    const validationConfig = config?.validation && typeof config.validation === 'object' ? config.validation : {};
    const resolvedDefaultViewMode = defaultViewMode ?? validationConfig.defaultViewMode ?? config?.defaultViewMode ?? 'free-mode';
    const resolvedEnableChangeMode =
      enableChangeMode ?? validationConfig.enableChangeMode ?? config?.enableChangeMode ?? false;
    const resolvedUseRandomKey =
      useRandomKey ??
      resolveKeyValueUseRandomKey(validationConfig, config as Record<string, unknown> | undefined);
    const resolvedAllowedComponentTypes =
      allowedComponentTypes ??
      resolveKeyValueAllowedComponentTypes(
        validationConfig,
        config as Record<string, unknown> | undefined,
      );
    const defaultDesignComponentType = coerceKeyValueComponentType(
      'text',
      resolvedAllowedComponentTypes,
    );
    const resolvedShowViewModeSelect = showViewModeSelect ?? resolvedEnableChangeMode;
    const resolvedReferenceEntityId =
      referenceEntityId ?? validationConfig.referenceEntityId ?? config?.referenceEntityId;
    const resolvedTargetSchema =
      targetSchema ?? validationConfig.targetSchema ?? config?.targetSchema ?? (resolvedReferenceEntityId ? 'checklist-groups' : undefined);
    const dynamicReferenceEntityId = useMemo(
      () => (resolvedReferenceEntityId ? replaceDynamicContext(String(resolvedReferenceEntityId), dynamicContext) : undefined),
      [dynamicContext, resolvedReferenceEntityId]
    );
    const dynamicTargetSchema = useMemo(
      () => (resolvedTargetSchema ? replaceDynamicContext(String(resolvedTargetSchema), dynamicContext) : undefined),
      [dynamicContext, resolvedTargetSchema]
    );
    const resolvedShowAiGenerate =
      (showAiGenerate ??
        (validationConfig.showAiGenerate as boolean | undefined) ??
        (config?.showAiGenerate as boolean | undefined)) === true;
    const resolvedDefinitionField = useMemo(() => {
      const raw =
        definitionField ??
        (validationConfig.definitionField as string | undefined) ??
        (config?.definitionField as string | undefined) ??
        'checklist';
      const name = String(raw).trim();
      return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : 'checklist';
    }, [config?.definitionField, definitionField, validationConfig.definitionField]);
    const isReferenced = Boolean(dynamicReferenceEntityId);
    const explicitPersist =
      persistChecklistAsInstance ??
      validationConfig.persistChecklistAsInstance ??
      config?.persistChecklistAsInstance;
    const resolvedPersistChecklistAsInstance =
      typeof explicitPersist === 'boolean' ? explicitPersist : isReferenced;
    const resolvedChecklistGroupField =
      checklistGroupField ?? validationConfig.checklistGroupField ?? config?.checklistGroupField ?? 'checklistGroup';
    const normalizeSelectableViewMode = useCallback(
      (mode: KeyValueInputViewMode): KeyValueInputViewMode =>
        resolvedShowViewModeSelect && !resolvedEnableChangeMode && mode !== 'data-entry' && mode !== 'view'
          ? 'data-entry'
          : mode,
      [resolvedEnableChangeMode, resolvedShowViewModeSelect]
    );
    const [currentViewMode, setCurrentViewMode] = useState<KeyValueInputViewMode>(
      normalizeSelectableViewMode(viewMode ?? config?.viewMode ?? resolvedDefaultViewMode)
    );
    const { availableComponents, componentsLoading, componentsError } = useKeyValueDesignComponents({
      enabled: currentViewMode === 'edit',
    });
    const designComponents = useMemo(
      () => filterKeyValueDesignComponents(availableComponents, resolvedAllowedComponentTypes),
      [availableComponents, resolvedAllowedComponentTypes],
    );
    const componentSelectOptions = useMemo(
      () => designComponents.map((comp) => ({ value: comp.value, label: comp.label })),
      [designComponents],
    );
    const resolvedAllowReorder = useMemo(
      () =>
        resolveKeyValueAllowReorder(
          allowReorder,
          validationConfig,
          config,
          currentViewMode === 'edit',
        ),
      [allowReorder, config, currentViewMode, validationConfig],
    );
    const resolvedShowNotApplicable =
      validationConfig.showNotApplicable === true || config?.showNotApplicable === true;
    const isNotApplicable = isKeyValueNotApplicableValue(value);

    const shouldEmitDataObject =
      (currentViewMode === 'data-entry' || currentViewMode === 'view') &&
      (!resolvedEnableChangeMode || isReferenced);
    const valueForMerge = useMemo(() => {
      const raw = stripKeyValueNotApplicableWrapper(value);
      return unwrapKeyValueChecklistStoredValue(raw).valueForMerge;
    }, [value]);
    const rows = useMemo(() => {
      if (dynamicReferenceEntityId && storedRowDefinitions.length > 0) {
        return applyValueToDefinitionRows(storedRowDefinitions, valueForMerge);
      }

      // Design mode: local definitions are source of truth so reorder/config edits are not
      // overwritten by a parent value round-trip that may omit fieldConfig.
      if (currentViewMode === 'edit' && storedRowDefinitions.length > 0 && !dynamicReferenceEntityId) {
        return storedRowDefinitions;
      }

      if (Array.isArray(valueForMerge)) {
        return normalizeRows(valueForMerge);
      }

      const definitionRows =
        storedRowDefinitions.length > 0 ? storedRowDefinitions : createRowsFromDataObject(valueForMerge);
      return applyDataObjectToRows(definitionRows, valueForMerge);
    }, [currentViewMode, dynamicReferenceEntityId, storedRowDefinitions, valueForMerge]);
    const fieldName = config?.name || 'keyValueInput';
    const fieldLabel = config?.label;
    const showUniqueColumn = useMemo(
      () => formSchema?.id === 'checklist-groups' && fieldName === 'checklist',
      [fieldName, formSchema?.id],
    );
    const showIncludeInCopyColumn = useMemo(() => {
      if (formSchema?.id !== 'checklist-groups' || fieldName !== 'checklist') return false;
      if (formData?.mustCopyDataFirst === true) return false;
      return formData?.allowCopy === true;
    }, [fieldName, formData?.allowCopy, formData?.mustCopyDataFirst, formSchema?.id]);
    /** mustCopyDataFirst: choose which target-schema columns expand (e.g. parameter yes, result no). */
    const showAutoFillInCopyColumn = useMemo(() => {
      if (formSchema?.id !== 'checklist-groups' || fieldName !== 'checklist') return false;
      return formData?.mustCopyDataFirst === true;
    }, [fieldName, formData?.mustCopyDataFirst, formSchema?.id]);
    const showCopyOptionColumn = showIncludeInCopyColumn || showAutoFillInCopyColumn;
    const editModeGridWithDragClass = showUniqueColumn
      ? showCopyOptionColumn
        ? KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_UNIQUE_INCLUDE_COPY_CLASS
        : KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_UNIQUE_CLASS
      : showCopyOptionColumn
        ? KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_INCLUDE_COPY_CLASS
        : KEY_VALUE_EDIT_MODE_GRID_WITH_DRAG_CLASS;
    const editModeGridNoDragClass = showUniqueColumn
      ? showCopyOptionColumn
        ? KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_UNIQUE_INCLUDE_COPY_CLASS
        : KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_UNIQUE_CLASS
      : showCopyOptionColumn
        ? KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_INCLUDE_COPY_CLASS
        : KEY_VALUE_EDIT_MODE_GRID_NO_DRAG_CLASS;
    const editModeTableMinWidth =
      showUniqueColumn || showCopyOptionColumn
        ? KEY_VALUE_EDIT_MODE_TABLE_MIN_WIDTH_WIDE
        : KEY_VALUE_EDIT_MODE_TABLE_MIN_WIDTH;
    const isLocked = disabled || readOnly || isNotApplicable;
    const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const isRtl = isRTL(language);
    const resolvedTitle = title ?? config?.title;
    const resolvedDescription = description ?? config?.description;
    const resolvedHeaderLabel =
      resolveDisplayLabel(fieldLabel ?? resolvedTitle, language, defaultLang) ||
      (typeof fieldLabel === 'string' ? fieldLabel : undefined) ||
      (typeof resolvedTitle === 'string' ? resolvedTitle : undefined);
    const resolvedHeaderHelper =
      resolveDisplayLabel(config?.placeholder ?? config?.caption, language, defaultLang) || resolvedDescription;
    const resolvedKeyLabel = getT(TRANSLATION_KEYS.KEY_VALUE_LABEL_KEY, language, defaultLang);
    const resolvedFieldLabel = getT(TRANSLATION_KEYS.FIELD_LABEL_LABEL, language, defaultLang);
    const resolvedValueLabel = getT(TRANSLATION_KEYS.LABEL_VALUE, language, defaultLang);
    const resolvedInactiveLabel = getT(TRANSLATION_KEYS.KEY_VALUE_LABEL_INACTIVE, language, defaultLang);
    const resolvedReorderLabel = getT(TRANSLATION_KEYS.BUTTON_REORDER, language, defaultLang);
    const resolvedDeleteLabel = getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
    // Non-repeating free-mode shows translated labels instead of raw keys when present.
    const freeModeNameColumnLabel = resolvedFieldLabel;
    const resolvedKeyPlaceholder =
      keyPlaceholder ?? config?.keyPlaceholder ?? resolvedKeyLabel;
    const resolvedValuePlaceholder =
      valuePlaceholder ?? config?.valuePlaceholder ?? resolvedValueLabel;
    const resolvedAddButtonText =
      addButtonText ?? config?.addButtonText ?? getT(TRANSLATION_KEYS.KEY_VALUE_ADD_ROW, language, defaultLang);
    const resolvedEmptyStateText =
      emptyStateText ??
      config?.emptyStateText ??
      getT(TRANSLATION_KEYS.KEY_VALUE_INPUT_EMPTY, language, defaultLang);
    const addHintError =
      addHintErrorRaw ??
      (addHintErrorKey ? getT(addHintErrorKey, language, defaultLang) : null);
    const keyValueData = useMemo(() => rowsToDataObject(rows), [rows]);
    const keyValueJsonCode = useMemo(() => {
      try {
        return JSON.stringify(keyValueData, null, 2);
      } catch {
        return '{}';
      }
    }, [keyValueData]);
    const configurationJsonCode = useMemo(() => {
      const configurationFields = rows.map((row, index) => keyValueRowToFormField(row, index));

      try {
        return JSON.stringify(configurationFields, null, 2);
      } catch {
        return '[]';
      }
    }, [rows]);
    const activeJsonCode = jsonDialogMode === 'configuration' ? configurationJsonCode : keyValueJsonCode;
    const hasFieldContent = useMemo(
      () =>
        hasKeyValueFieldRecords(value, {
          isRepeating: false,
          referenceEntityId: dynamicReferenceEntityId,
        }),
      [dynamicReferenceEntityId, value],
    );

    const handleNAEnable = useCallback(() => {
      onChange?.(createKeyValueNotApplicableValue());
    }, [onChange]);

    const handleNADisable = useCallback(() => {
      if (shouldEmitDataObject) {
        onChange?.([]);
        return;
      }
      onChange?.([]);
    }, [onChange, shouldEmitDataObject]);

    useEffect(() => {
      const nextMode = normalizeSelectableViewMode(viewMode ?? config?.viewMode ?? resolvedDefaultViewMode);
      setCurrentViewMode((previousMode) => (previousMode === nextMode ? previousMode : nextMode));
    }, [config?.viewMode, normalizeSelectableViewMode, resolvedDefaultViewMode, viewMode]);

    const fetchReferenceChecklist = useCallback(async () => {
      if (!dynamicReferenceEntityId || !dynamicTargetSchema) return;

      const idbKey =
        resolvedDefinitionField === 'checklist'
          ? buildChecklistGroupIndexedDbKey(dynamicReferenceEntityId)
          : `${buildChecklistGroupIndexedDbKey(dynamicReferenceEntityId)}:${resolvedDefinitionField}`;

      try {
        setReferenceLoading(true);
        setReferenceError(null);

        const cached = await getIndexedDbItem<{ checklist?: KeyValueInputItem[] }>(idbKey, {
          encryptData: true,
          namespace: 'data',
        });
        if (cached?.checklist && Array.isArray(cached.checklist)) {
          const cachedRows = normalizeRows(cached.checklist);
          setStoredRowDefinitions((previousRows) => {
            const merged = mergeFieldConfigFromPrevious(cachedRows, previousRows);
            return areRowsEquivalent(previousRows, merged) ? previousRows : merged;
          });
        }

        const result = await apiRequest<{
          checklist?: KeyValueInputItem[];
          checklistGroupType?: unknown;
        }>(
          `/api/data/${encodeURIComponent(dynamicTargetSchema)}/${encodeURIComponent(dynamicReferenceEntityId)}`,
          { disableCache: true, callerName: 'KeyValueInput.fetchReferenceChecklist' },
        );

        if (!result.success) {
          const message =
            (typeof result.message === 'string' && result.message.trim()) ||
            (typeof result.error === 'string' && result.error.trim()) ||
            'Failed to load referenced checklist';
          throw new Error(message);
        }

        const groupData = (result.data ?? {}) as {
          checklist?: KeyValueInputItem[];
          checklistGroupType?: unknown;
        } & Record<string, unknown>;
        const checklistGroupType = groupData.checklistGroupType;

        if (
          isRatingChecklistGroup({
            checklistGroupId: dynamicReferenceEntityId,
            checklistGroupType,
          })
        ) {
          const ratingLookup = resolveRatingLookupFromParentSchema(parentFormSchema);
          if (!ratingLookup.parameterGroupId && !ratingLookup.targetSchemaId) {
            throw new Error('Parent schema has no rating group configured');
          }
          const ratingResult = await fetchRatingParameterDefinitions({
            ...ratingLookup,
            language,
            defaultLang,
            existingRatingMetrics: referenceData?.ratingMetrics,
          });
          setStoredRowDefinitions((previousRows) => {
            const merged = mergeFieldConfigFromPrevious(ratingResult.definitions, previousRows);
            return areRowsEquivalent(previousRows, merged) ? previousRows : merged;
          });
          return;
        }

        const definitionSource = Object.prototype.hasOwnProperty.call(groupData, resolvedDefinitionField)
          ? groupData[resolvedDefinitionField]
          : groupData.checklist;
        const checklistRows = normalizeRows(
          Array.isArray(definitionSource) ? (definitionSource as KeyValueInputItem[]) : undefined,
        );
        setStoredRowDefinitions((previousRows) => {
          const merged = mergeFieldConfigFromPrevious(checklistRows, previousRows);
          return areRowsEquivalent(previousRows, merged) ? previousRows : merged;
        });

        await setIndexedDbItem(idbKey, { checklist: checklistRows }, { encryptData: true, namespace: 'data' });
      } catch (error) {
        setReferenceError(error instanceof Error ? error.message : 'Failed to load referenced checklist');
      } finally {
        setReferenceLoading(false);
      }
    }, [dynamicReferenceEntityId, dynamicTargetSchema, parentFormSchema, referenceData, language, defaultLang, resolvedDefinitionField]);

    useEffect(() => {
      fetchReferenceChecklist();
    }, [fetchReferenceChecklist]);

    useEffect(() => {
      if (Array.isArray(valueForMerge) && !dynamicReferenceEntityId) {
        const nextRows = normalizeRows(valueForMerge);
        setStoredRowDefinitions((previousRows) => {
          const merged =
            currentViewMode === 'edit'
              ? mergeFieldConfigFromPrevious(nextRows, previousRows)
              : nextRows;
          return areRowsEquivalent(previousRows, merged) ? previousRows : merged;
        });
      }
    }, [currentViewMode, dynamicReferenceEntityId, valueForMerge]);

    const emitRowsChange = useCallback(
      (nextRows: KeyValueInputItem[]) => {
        const sanitizedRows = sanitizeRowsForStorage(nextRows);

        if (shouldEmitDataObject) {
          setStoredRowDefinitions(sanitizedRows);
          const map = rowsToDataObject(sanitizedRows);
          if (resolvedPersistChecklistAsInstance && isReferenced) {
            const gid = extractPickerOrIdField((formData as Record<string, unknown>)?.[resolvedChecklistGroupField]);
            onChange?.(
              buildKeyValueSingleInstanceEmit({
                valuesMap: map,
                existingValue: value,
                checklistGroupId: gid,
              }),
            );
          } else {
            onChange?.(
              buildKeyValueSingleInstanceEmit({
                valuesMap: map,
                existingValue: value,
              }),
            );
          }
          return;
        }

        if (currentViewMode === 'edit') {
          setStoredRowDefinitions(sanitizedRows);
        }

        if (isReferenced) {
          return;
        }

        onChange?.(sanitizedRows);
      },
      [
        currentViewMode,
        formData,
        isReferenced,
        onChange,
        resolvedChecklistGroupField,
        resolvedPersistChecklistAsInstance,
        shouldEmitDataObject,
      ]
    );

    useImperativeHandle(ref, () => ({
      focus: () => undefined,
      blur: () => undefined,
      validate: () => {
        if (resolvedShowNotApplicable) {
          if (isKeyValueNotApplicableValue(value)) return true;
          return hasKeyValueFieldRecords(value, {
            isRepeating: false,
            referenceEntityId: dynamicReferenceEntityId,
          });
        }
        if (currentViewMode === 'data-entry') {
          return rows.filter(isRowRequired).every((row) => !isValueEmpty(row.value));
        }
        if (currentViewMode === 'free-mode') {
          if (!required && !config?.validation?.required) return true;
          if (hasDuplicateKeys(rows)) return false;
          return rows.some((row) => row.key.trim() || !isValueEmpty(row.value));
        }
        if (currentViewMode === 'edit' && hasDuplicateKeys(rows)) return false;
        if (!required && !config?.validation?.required) return true;
        return rows.some((row) => row.key.trim() || !isValueEmpty(row.value));
      },
      reset: () => {
        if (resolvedShowNotApplicable && isNotApplicable) {
          onChange?.(createKeyValueNotApplicableValue());
          return;
        }
        if (shouldEmitDataObject) {
          if (resolvedPersistChecklistAsInstance && isReferenced) {
            const gid = extractPickerOrIdField((formData as Record<string, unknown>)?.[resolvedChecklistGroupField]);
            onChange?.(
              buildKeyValueSingleInstanceEmit({
                valuesMap: {},
                existingValue: value,
                checklistGroupId: gid,
              }),
            );
          } else {
            onChange?.([]);
          }
          return;
        }
        onChange?.([]);
      },
      getValue: () => {
        if (isNotApplicable) {
          return createKeyValueNotApplicableValue();
        }
        if (!shouldEmitDataObject) return rows;
        const map = rowsToDataObject(rows);
        if (resolvedPersistChecklistAsInstance && isReferenced) {
          const gid = extractPickerOrIdField((formData as Record<string, unknown>)?.[resolvedChecklistGroupField]);
          return buildKeyValueSingleInstanceEmit({
            valuesMap: map,
            existingValue: value,
            checklistGroupId: gid,
          });
        }
        return buildKeyValueSingleInstanceEmit({ valuesMap: map, existingValue: value });
      },
      setValue: (newValue) => {
        if (shouldEmitDataObject) {
          if (resolvedPersistChecklistAsInstance && isReferenced) {
            onChange?.(newValue ?? []);
          } else {
            const instances = normalizeKeyValueFieldToInstances(newValue);
            onChange?.(instances.length ? instances : []);
          }
          return;
        }
        onChange?.(normalizeRows(Array.isArray(newValue) ? newValue : []));
      },
    }));

    const assignMissingRandomKeys = useCallback(
      (inputRows: KeyValueInputItem[]): KeyValueInputItem[] => {
        if (!resolvedUseRandomKey || currentViewMode !== 'edit') return inputRows;
        const keysInUse = new Set(inputRows.map((row) => row.key.trim()).filter(Boolean));
        let changed = false;
        const nextRows = inputRows.map((row) => {
          if (row.key.trim()) return row;
          changed = true;
          const key = generateKeyValueRandomRowKey(keysInUse);
          keysInUse.add(key);
          return { ...row, key };
        });
        return changed ? nextRows : inputRows;
      },
      [currentViewMode, resolvedUseRandomKey],
    );

    const updateRow = (id: string, patch: Partial<KeyValueInputItem>) => {
      if (isLocked) return;
      if (resolvedUseRandomKey && currentViewMode === 'edit' && typeof patch.key === 'string') {
        const { key: _ignoredKey, ...rest } = patch;
        if (Object.keys(rest).length === 0) return;
        patch = rest;
      }
      const nextRows = rows.map((row) => (row.id === id ? { ...row, ...patch } : row));
      if (
        typeof patch.key === 'string' &&
        (currentViewMode === 'edit' || currentViewMode === 'free-mode') &&
        isDuplicateKeyForRow(nextRows, id, patch.key)
      ) {
        setAddHintErrorRaw(null);
        setAddHintErrorKey(TRANSLATION_KEYS.KEY_VALUE_KEYS_MUST_BE_UNIQUE);
      } else if (addHintErrorKey === TRANSLATION_KEYS.KEY_VALUE_KEYS_MUST_BE_UNIQUE) {
        setAddHintErrorKey(null);
      }
      emitRowsChange(nextRows);
    };

    const addRow = () => {
      if (isLocked) return;
      if (currentViewMode === 'edit') {
        if (hasDuplicateKeys(rows)) {
          setAddHintErrorRaw(null);
          setAddHintErrorKey(TRANSLATION_KEYS.KEY_VALUE_KEYS_UNIQUE_BEFORE_ADD);
          return;
        }
        const hasIncompleteEditRow = rows.some((row) => {
          if (!resolveDisplayLabel(row.label, language, defaultLang).trim()) return true;
          return !resolvedUseRandomKey && !row.key.trim();
        });
        if (hasIncompleteEditRow) {
          setAddHintErrorRaw(null);
          setAddHintErrorKey(
            resolvedUseRandomKey
              ? TRANSLATION_KEYS.KEY_VALUE_COMPLETE_LABEL
              : TRANSLATION_KEYS.KEY_VALUE_COMPLETE_KEY_LABEL,
          );
          return;
        }
      }
      if (currentViewMode === 'free-mode') {
        if (hasDuplicateKeys(rows)) {
          setAddHintErrorRaw(null);
          setAddHintErrorKey(TRANSLATION_KEYS.KEY_VALUE_KEYS_UNIQUE_BEFORE_ADD);
          return;
        }
        const hasIncompleteFreeRow = rows.some((row) => !row.key.trim() || isValueEmpty(row.value));
        if (hasIncompleteFreeRow) {
          setAddHintErrorRaw(null);
          setAddHintErrorKey(TRANSLATION_KEYS.KEY_VALUE_COMPLETE_KEY_VALUE);
          return;
        }
      }
      setAddHintErrorRaw(null);
      setAddHintErrorKey(null);
      const randomKey =
        currentViewMode === 'edit' && resolvedUseRandomKey
          ? generateKeyValueRandomRowKey(rows.map((row) => row.key))
          : '';
      const nextRow = createKeyValueInputItem({
        ...(currentViewMode === 'edit' ? { id: `kv-${ulid()}` } : {}),
        ...(randomKey ? { key: randomKey } : {}),
        componentType: defaultDesignComponentType,
        required: true,
        inactive: false,
        ...(currentViewMode === 'free-mode' && freeModeIncludeInCopyColumn
          ? { includeInCopy: defaultIncludeInCopy ?? true }
          : {}),
        ...(currentViewMode === 'free-mode' && freeModeFullWidthColumn
          ? { fullWidth: defaultFullWidth ?? false }
          : {}),
        ...(currentViewMode === 'free-mode' && freeModeExcelSheetColumn
          ? { excelSheet: defaultExcelSheet ?? false }
          : {}),
        ...(currentViewMode === 'free-mode' &&
        (freeModeLabelScopeColumn || freeModeHideInRepeatsColumn)
          ? {
              labelScope:
                defaultLabelScope ??
                (defaultHideInRepeats === true ? 'main' : 'all'),
            }
          : {}),
      });
      if (currentViewMode === 'edit' && !resolvedUseRandomKey) {
        setPendingFocusRowId(nextRow.id);
      }
      emitRowsChange([...rows, nextRow]);
    };

    const handleRowUpdate = (id: string, patch: Partial<KeyValueInputItem>) => {
      updateRow(id, patch);
      if (
        addHintErrorRaw ||
        (addHintErrorKey && addHintErrorKey !== TRANSLATION_KEYS.KEY_VALUE_KEYS_MUST_BE_UNIQUE)
      ) {
        setAddHintErrorRaw(null);
        setAddHintErrorKey(null);
      }
    };

    const deleteRow = (id: string) => {
      if (isLocked) return;
      emitRowsChange(rows.filter((row) => row.id !== id));
    };

    const [isDraggingRow, setIsDraggingRow] = useState(false);

    const sensors = useSensors(
      useSensor(PointerSensor, DND_POINTER_SENSOR_OPTIONS),
      useSensor(KeyboardSensor, {
        coordinateGetter: sortableKeyboardCoordinates,
      })
    );

    const handleDragStart = useCallback(() => {
      setIsDraggingRow(true);
    }, []);

    const handleDragCancel = useCallback(() => {
      setIsDraggingRow(false);
    }, []);

    const handleDragEnd = useCallback(
      (event: DragEndEvent) => {
        setIsDraggingRow(false);
        if (isLocked) return;
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        const oldIndex = rows.findIndex((row) => row.id === active.id);
        const newIndex = rows.findIndex((row) => row.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;

        emitRowsChange(arrayMove(rows, oldIndex, newIndex));
      },
      [emitRowsChange, isLocked, rows]
    );

    const openAiDialog = useCallback(async () => {
      if (isLocked || currentViewMode !== 'data-entry') return;
      setAiContextLoading(true);
      try {
        const context = await buildKeyValueAiContext({
          referenceEntityId: dynamicReferenceEntityId,
          targetSchema: dynamicTargetSchema,
          checklistDefinitions: storedRowDefinitions.length > 0 ? storedRowDefinitions : rows,
          currentRows: rows,
        });
        setAiContext(context);
        setAiDialogOpen(true);
      } catch (error) {
        setAddHintErrorKey(null);
        setAddHintErrorRaw(error instanceof Error ? error.message : 'Failed to prepare AI context');
      } finally {
        setAiContextLoading(false);
      }
    }, [
      currentViewMode,
      dynamicReferenceEntityId,
      dynamicTargetSchema,
      isLocked,
      rows,
      storedRowDefinitions,
    ]);

    const handleAiApply = useCallback(
      (nextRows: KeyValueAiRow[]) => {
        emitRowsChange(nextRows as KeyValueInputItem[]);
        setAiDialogOpen(false);
      },
      [emitRowsChange],
    );

    const showDataEntryAi =
      resolvedShowAiGenerate &&
      currentViewMode === 'data-entry' &&
      !isLocked &&
      !isNotApplicable;

    const handleViewModeChange = (nextMode: string) => {
      const normalized = normalizeSelectableViewMode((nextMode || 'data-entry') as KeyValueInputViewMode);
      setCurrentViewMode(normalized);
      onViewModeChange?.(normalized);
    };

    useEffect(() => {
      if (!pendingFocusRowId || currentViewMode !== 'edit' || resolvedUseRandomKey) return;
      const input = keyInputRefs.current.get(pendingFocusRowId);
      if (!input) return;
      input.focus();
      input.select();
      setPendingFocusRowId(null);
    }, [currentViewMode, pendingFocusRowId, resolvedUseRandomKey, rows]);

    useEffect(() => {
      if (!resolvedUseRandomKey || currentViewMode !== 'edit' || isLocked) return;
      const withKeys = assignMissingRandomKeys(rows);
      if (withKeys !== rows) {
        emitRowsChange(withKeys);
      }
    }, [assignMissingRandomKeys, currentViewMode, emitRowsChange, isLocked, resolvedUseRandomKey, rows]);

    const fieldConfigDialogRow = useMemo(
      () => (fieldConfigRowId ? rows.find((row) => row.id === fieldConfigRowId) : undefined),
      [fieldConfigRowId, rows],
    );

    const renderEditModeRowFields = (row: KeyValueInputItem) => (
      <>
        <input
          ref={(node) => {
            if (resolvedUseRandomKey) return;
            if (node) {
              keyInputRefs.current.set(row.id, node);
            } else {
              keyInputRefs.current.delete(row.id);
            }
          }}
          value={row.key}
          onChange={(event) => {
            if (resolvedUseRandomKey) return;
            const nextKey = event.target.value;
            handleRowUpdate(row.id, {
              key: nextKey,
              label: keySlugToProperCaseLabel(nextKey),
            });
          }}
          onBlur={(event) => {
            if (resolvedUseRandomKey) return;
            const sanitizedKey = sanitizeEditModeKey(event.target.value);
            if (sanitizedKey !== event.target.value) {
              handleRowUpdate(row.id, {
                key: sanitizedKey,
                label: keySlugToProperCaseLabel(sanitizedKey),
              });
            }
          }}
          onKeyDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          placeholder={resolvedUseRandomKey ? 'Auto-generated' : resolvedKeyPlaceholder}
          readOnly={resolvedUseRandomKey}
          title={resolvedUseRandomKey ? 'Auto-generated key' : undefined}
          className={cn(
            baseInputClasses,
            'direction-auto text-xs font-mono',
            resolvedUseRandomKey && 'cursor-default bg-slate-50 text-slate-500 dark:bg-slate-900/60 dark:text-slate-400',
          )}
          disabled={isLocked || resolvedUseRandomKey}
        />
        <TextInput
          config={{ name: `${fieldName}.${row.id}.label`, label: '' }}
          value={row.label ?? ''}
          onChange={(label) => handleRowUpdate(row.id, { label })}
          disabled={isLocked}
          allowTranslation
        />
        <div className="space-y-1">
          <Select
            value={row.componentType ?? defaultDesignComponentType}
            onValueChange={(componentType) =>
              handleRowUpdate(row.id, {
                componentType: coerceKeyValueComponentType(
                  componentType || defaultDesignComponentType,
                  resolvedAllowedComponentTypes,
                ),
              })
            }
            options={componentSelectOptions}
            sortType="ASC"
            enableSearch
            disabled={isLocked || componentsLoading || Boolean(componentsError)}
            allowClear={false}
          />
          {componentsError && <p className="text-xs text-red-600 dark:text-red-400">{componentsError}</p>}
        </div>
        <div className="flex items-center justify-center self-center">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 shrink-0 rounded-lg p-0 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            disabled={isLocked}
            title="Field settings (default value, validation, configuration)"
            onClick={() => setFieldConfigRowId(row.id)}
          >
            <Settings2 className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="flex justify-center">
          <FormSwitch
            config={{ name: `${fieldName}.${row.id}.required`, label: '' }}
            checked={row.required !== false}
            onChange={(checked) => handleRowUpdate(row.id, { required: Boolean(checked) })}
            disabled={isLocked}
            compact
          />
        </div>
        {showUniqueColumn ? (
          <div className="flex justify-center">
            <FormSwitch
              config={{ name: `${fieldName}.${row.id}.unique`, label: '' }}
              checked={row.unique === true}
              onChange={(checked) => handleRowUpdate(row.id, { unique: Boolean(checked) })}
              disabled={isLocked}
              compact
            />
          </div>
        ) : null}
        {showIncludeInCopyColumn ? (
          <div className="flex justify-center">
            <FormSwitch
              config={{ name: `${fieldName}.${row.id}.includeInCopy`, label: '' }}
              checked={row.includeInCopy !== false}
              onChange={(checked) => handleRowUpdate(row.id, { includeInCopy: Boolean(checked) })}
              disabled={isLocked}
              compact
            />
          </div>
        ) : null}
        {showAutoFillInCopyColumn ? (
          <div className="flex justify-center">
            <FormSwitch
              config={{ name: `${fieldName}.${row.id}.autoFillInCopy`, label: '' }}
              checked={row.autoFillInCopy !== false}
              onChange={(checked) => handleRowUpdate(row.id, { autoFillInCopy: Boolean(checked) })}
              disabled={isLocked}
              compact
            />
          </div>
        ) : null}
        <div className="flex justify-center">
          <FormSwitch
            config={{ name: `${fieldName}.${row.id}.inactive`, label: '' }}
            checked={row.inactive === true}
            onChange={(checked) => handleRowUpdate(row.id, { inactive: Boolean(checked) })}
            disabled={isLocked}
            compact
          />
        </div>
      </>
    );

    const renderFormValue = (row: KeyValueInputItem, mode: 'data-entry' | 'view') => {
      const componentType = row.componentType || 'text';
      const rowRequired = isRowRequired(row);
      const label = resolveDisplayLabel(row.label ?? row.key, language, defaultLang) || row.key || 'Untitled';
      const readOnlyValue = mode === 'view' || isLocked;
      const { validation: fieldConfigValidation, ...fieldConfigRest } = row.fieldConfig ?? {};
      const fieldDisabled = readOnlyValue || row.fieldConfig?.disabled === true;
      const fieldReadOnly = readOnlyValue || row.fieldConfig?.readonly === true;

      return (
        <div key={row.id} className={KEY_VALUE_INPUT_FIELD_CELL_CLASS}>
          <KeyValueFieldLabel label={label} required={rowRequired} />
          <FormElementFactory
            config={{
              name: `${fieldName}.${row.key || row.id}`,
              component: componentType,
              type: componentType,
              label: '',
              ...fieldConfigRest,
              validation: buildKeyValueRowElementValidation(rowRequired, fieldConfigValidation),
            }}
            value={row.value}
            checked={typeof row.value === 'boolean' ? row.value : undefined}
            onChange={mode === 'data-entry' ? (nextValue) => updateRow(row.id, { value: nextValue }) : undefined}
            disabled={fieldDisabled}
            readOnly={fieldReadOnly}
            required={rowRequired}
          />
        </div>
      );
    };

    const visibleRows = useMemo(() => rows.filter(isRowVisible), [rows]);
    const dataEntryReorderEnabled =
      resolvedAllowReorder && currentViewMode === 'data-entry' && !isLocked && visibleRows.length > 1;

    const renderDataEntryFields = () => {
      if (dataEntryReorderEnabled) {
        return (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragCancel={handleDragCancel}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={visibleRows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
              <div className={cn('space-y-3', isDraggingRow && 'overflow-x-clip')}>
                {visibleRows.map((row) => (
                  <SortableDataEntryField
                    key={row.id}
                    row={row}
                    isSortable={!isLocked}
                    isDragSessionActive={isDraggingRow}
                  >
                    {renderFormValue(row, 'data-entry')}
                  </SortableDataEntryField>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        );
      }

      return (
        <div className={KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS}>
          <div className={KEY_VALUE_REPEATING_FIELDS_GRID_CLASS}>
            {visibleRows.map((row) => {
              const colSpanClass = getKeyValueRepeatingFieldColSpanClass(row);
              return (
                <div key={row.id} className={cn(colSpanClass)}>
                  {renderFormValue(row, currentViewMode === 'view' ? 'view' : 'data-entry')}
                </div>
              );
            })}
          </div>
        </div>
      );
    };

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className={cn('w-full min-w-0 max-w-full space-y-2', className, isDraggingRow && 'overflow-x-clip')}
        onBlur={onBlur}
        onFocus={onFocus}
      >
        {(resolvedHeaderLabel ||
          resolvedHeaderHelper ||
          !isLocked ||
          resolvedShowViewModeSelect ||
          resolvedShowNotApplicable ||
          dynamicReferenceEntityId) && (
          <div className="space-y-0.5">
            <div className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {resolvedHeaderLabel && (
                  <KeyValueFieldLabel
                    htmlFor={fieldName}
                    label={resolvedHeaderLabel}
                    required={required}
                    error={Boolean(error)}
                  />
                )}
              </div>
              <div className="ms-auto flex shrink-0 flex-row flex-nowrap items-center justify-end gap-2">
                {(resolvedShowNotApplicable || dynamicReferenceEntityId) && (
                  <div className="flex shrink-0 flex-nowrap items-center gap-1">
                    {resolvedShowNotApplicable && (
                      <KeyValueNotApplicableSwitch
                        id={`na-switch-${fieldName}`}
                        checked={isNotApplicable}
                        disabled={disabled}
                        hasContent={hasFieldContent}
                        onEnable={handleNAEnable}
                        onDisable={handleNADisable}
                      />
                    )}
                    {dynamicReferenceEntityId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={fetchReferenceChecklist}
                        disabled={referenceLoading || isNotApplicable}
                        title="Refresh referenced checklist"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <RefreshCw className={cn('h-3.5 w-3.5', referenceLoading && 'animate-spin')} />
                      </Button>
                    )}
                  </div>
                )}
                {resolvedEnableChangeMode && (currentViewMode === 'data-entry' || currentViewMode === 'edit') && (
                  <Button
                    type="button"
                    variant="square"
                    size="sm"
                    onClick={() => {
                      setJsonDialogMode(currentViewMode === 'edit' ? 'configuration' : 'data');
                      setJsonDialogOpen(true);
                    }}
                    title={currentViewMode === 'edit' ? 'Show configuration JSON' : 'Show key-value JSON'}
                    className="shrink-0"
                  >
                    <Braces className="h-4 w-4" />
                  </Button>
                )}
                {resolvedShowViewModeSelect && (
                  <Select
                    value={currentViewMode}
                    onValueChange={handleViewModeChange}
                    options={
                      resolvedEnableChangeMode
                        ? [
                            { value: 'free-mode', label: 'Free Mode' },
                            { value: 'data-entry', label: 'Data Entry' },
                            { value: 'edit', label: 'Design Mode' },
                            { value: 'view', label: 'View' },
                          ]
                        : [
                            { value: 'data-entry', label: 'Data Entry' },
                            { value: 'view', label: 'View' },
                          ]
                    }
                    allowClear={false}
                    disabled={disabled}
                    className="w-40 shrink-0"
                  />
                )}
              </div>
            </div>
            {resolvedHeaderHelper && <p className="text-xs text-muted-foreground">{resolvedHeaderHelper}</p>}
          </div>
        )}

        {currentViewMode === 'free-mode' ? (
          <div
            className={cn(
              KEY_VALUE_INPUT_PANEL_CLASS,
              error && KEY_VALUE_INPUT_PANEL_ERROR_CLASS,
              isLocked && KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
              isNotApplicable && 'opacity-50',
            )}
          >
            {showColumnHeader && (
              <div
                className={cn(
                  'hidden md:grid',
                  KEY_VALUE_INPUT_TABLE_HEADER_CLASS,
                  'gap-2',
                  freeModePrimaryGridClass(resolvedAllowReorder)
                )}
              >
                {resolvedAllowReorder ? <span aria-hidden className="block" /> : null}
                <span className="inline-flex min-w-0 items-center gap-1">
                  {freeModeNameColumnLabel}
                </span>
                <span className="min-w-0">{resolvedValueLabel}</span>
                <span className="text-center">{resolvedInactiveLabel}</span>
                <span aria-hidden className="block" />
              </div>
            )}

            {rows.length === 0 ? (
              <div
                className={cn(
                  'm-2.5 flex items-center justify-center gap-2',
                  KEY_VALUE_INPUT_EMPTY_STATE_CLASS,
                )}
                role="status"
              >
                <span className="text-xs leading-relaxed">{resolvedEmptyStateText}</span>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
                  <div className={cn('divide-y', KEY_VALUE_INPUT_ROW_DIVIDER_CLASS)}>
                    {rows.map((row) => (
                      <FreeModeMappingRow
                        key={row.id}
                        row={row}
                        fieldName={fieldName}
                        enableSort={resolvedAllowReorder && !isLocked}
                        isDragSessionActive={isDraggingRow}
                        isLocked={isLocked}
                        showTranslatedLabel
                        includeInCopyColumn={freeModeIncludeInCopyColumn}
                        includeInCopyColumnLabel={freeModeIncludeInCopyColumnLabel || 'Include'}
                        fullWidthColumn={freeModeFullWidthColumn}
                        fullWidthColumnLabel={freeModeFullWidthColumnLabel || 'Full width'}
                        excelSheetColumn={freeModeExcelSheetColumn}
                        excelSheetColumnLabel={freeModeExcelSheetColumnLabel || 'Excel sheet'}
                        labelScopeColumn={
                          freeModeLabelScopeColumn || freeModeHideInRepeatsColumn
                        }
                        labelScopeColumnLabel={
                          freeModeLabelScopeColumnLabel ||
                          freeModeHideInRepeatsColumnLabel ||
                          'Labels'
                        }
                        labelScopeOptions={
                          freeModeLabelScopeOptions ?? [
                            { value: 'all', label: 'All Labels' },
                            { value: 'main', label: 'Main Label' },
                            { value: 'repeat', label: 'Repeat Labels' },
                          ]
                        }
                        keyLabel={freeModeNameColumnLabel}
                        valueLabel={resolvedValueLabel}
                        inactiveLabel={resolvedInactiveLabel}
                        reorderLabel={resolvedReorderLabel}
                        deleteLabel={resolvedDeleteLabel}
                        keyPlaceholder={resolvedKeyPlaceholder}
                        valuePlaceholder={resolvedValuePlaceholder}
                        onUpdate={handleRowUpdate}
                        onDelete={deleteRow}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
            <div className={KEY_VALUE_INPUT_FOOTER_CLASS}>
              <AddButtonFull
                label={resolvedAddButtonText}
                onClick={addRow}
                disabled={isLocked}
                className={KEY_VALUE_INPUT_ADD_BUTTON_CLASS}
              />
            </div>
          </div>
        ) : currentViewMode === 'edit' ? (
          <div
            className={cn(
              KEY_VALUE_INPUT_DESIGN_PANEL_CLASS,
              error && KEY_VALUE_INPUT_PANEL_ERROR_CLASS,
              isLocked && KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
              isNotApplicable && 'opacity-50',
              isDraggingRow && 'overflow-x-clip',
            )}
          >
            <div className={cn('min-w-0 overflow-x-auto', isDraggingRow && 'overflow-x-clip')}>
              {showColumnHeader && (
                <div
                  className={cn(
                    'hidden',
                    KEY_VALUE_INPUT_DESIGN_TABLE_HEADER_CLASS,
                    resolvedAllowReorder
                      ? editModeGridWithDragClass
                      : editModeGridNoDragClass,
                    editModeTableMinWidth,
                  )}
                >
                  {resolvedAllowReorder ? <span aria-hidden /> : null}
                  <span className="truncate">{resolvedKeyLabel}</span>
                  <span className="truncate">Label</span>
                  <span className="truncate">Component Type</span>
                  <span className="text-center" title="Field configuration">
                    <Settings2 className="mx-auto h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">Config</span>
                  </span>
                  <span className="text-center whitespace-nowrap">Required</span>
                  {showUniqueColumn ? (
                    <span className="text-center whitespace-nowrap" title="Values must be unique across checklist instances">
                      Unique
                    </span>
                  ) : null}
                  {showIncludeInCopyColumn ? (
                    <span className="text-center whitespace-nowrap">Include in copy</span>
                  ) : null}
                  {showAutoFillInCopyColumn ? (
                    <span
                      className="text-center whitespace-nowrap"
                      title="When must-copy is on, only these target-schema columns expand and lock; others stay user-editable"
                    >
                      Auto fill in copy
                    </span>
                  ) : null}
                  <span className="text-center whitespace-nowrap">{resolvedInactiveLabel}</span>
                </div>
              )}

            {rows.length === 0 ? (
              <div
                className={cn(
                  'm-2.5 flex items-center justify-center gap-2',
                  KEY_VALUE_INPUT_DESIGN_EMPTY_STATE_CLASS,
                )}
                role="status"
              >
                <span className="text-xs leading-relaxed">{resolvedEmptyStateText}</span>
              </div>
            ) : resolvedAllowReorder ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragCancel={handleDragCancel}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
                  <div className={cn('divide-y', KEY_VALUE_INPUT_ROW_DIVIDER_CLASS, editModeTableMinWidth)}>
                    {rows.map((row) => (
                      <SortableEditRow
                        key={row.id}
                        row={row}
                        isSortable={!isLocked}
                        showDragHandle
                        isDragSessionActive={isDraggingRow}
                        gridClassName={editModeGridWithDragClass}
                      >
                        {renderEditModeRowFields(row)}
                      </SortableEditRow>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            ) : (
              <div className={cn('divide-y', KEY_VALUE_INPUT_ROW_DIVIDER_CLASS, editModeTableMinWidth)}>
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className={cn(
                      'grid gap-2 px-4 py-2.5',
                      KEY_VALUE_INPUT_ROW_CLASS,
                      editModeGridNoDragClass,
                    )}
                  >
                    {renderEditModeRowFields(row)}
                  </div>
                ))}
              </div>
            )}
            </div>
            <div className={KEY_VALUE_INPUT_DESIGN_FOOTER_CLASS}>
              <AddButtonFull
                label={resolvedAddButtonText}
                onClick={addRow}
                disabled={isLocked}
                className={KEY_VALUE_INPUT_DESIGN_ADD_BUTTON_CLASS}
              />
            </div>
          </div>
        ) : referenceLoading && visibleRows.length === 0 ? (
          <div
            className={cn(
              KEY_VALUE_INPUT_FIELD_CARD_CLASS,
              error && KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS,
              isLocked && KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
            )}
          >
            <div className={cn(KEY_VALUE_INPUT_FIELD_CARD_BODY_CLASS, 'py-3')}>
              <KeyValueInputChecklistLoadingSkeleton />
            </div>
          </div>
        ) : (
          <>
            {visibleRows.length === 0 ? (
              <KeyValueChecklistEmptyState message={resolvedEmptyStateText} />
            ) : (
              <div
                className={cn(
                  KEY_VALUE_INPUT_FIELD_CARD_CLASS,
                  error && KEY_VALUE_REPEATING_INSTANCE_CARD_ERROR_CLASS,
                  isLocked && KEY_VALUE_INPUT_PANEL_LOCKED_CLASS,
                  isNotApplicable && 'opacity-50',
                  isDraggingRow && 'overflow-x-clip',
                )}
              >
                <div className={cn(KEY_VALUE_INPUT_FIELD_CARD_BODY_CLASS, 'py-3', isDraggingRow && 'overflow-x-clip')}>
                  {renderDataEntryFields()}
                </div>
              </div>
            )}
            {showDataEntryAi && (
              <div className={cn(KEY_VALUE_INPUT_FOOTER_CLASS, 'justify-end border-0 bg-transparent px-0 pt-1')}>
                <KeyValueAiButton disabled={aiContextLoading} onClick={() => void openAiDialog()} />
              </div>
            )}
          </>
        )}

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        {referenceError && (
          <p className="text-xs text-red-600 dark:text-red-400" role="alert">
            {referenceError}
          </p>
        )}
        {addHintError && (
          <p className="text-xs text-amber-600 dark:text-amber-400" role="alert" dir="auto">
            {addHintError}
          </p>
        )}

        {fieldConfigDialogRow && (
          <KeyValueFieldEditorDialog
            open={Boolean(fieldConfigRowId)}
            onOpenChange={(open) => {
              if (!open) setFieldConfigRowId(null);
            }}
            field={keyValueRowToFormField(
              fieldConfigDialogRow,
              Math.max(0, rows.findIndex((row) => row.id === fieldConfigDialogRow.id)),
            )}
            componentType={fieldConfigDialogRow.componentType || 'text'}
            componentOptions={designComponents}
            componentsLoading={componentsLoading}
            componentsError={componentsError}
            title={`Configure: ${fieldConfigDialogRow.key || 'field'}`}
            onSave={(updates) => {
              if (!fieldConfigRowId) return;
              const existingRow = rows.find((row) => row.id === fieldConfigRowId);
              if (!existingRow) return;
              const patch = formFieldToKeyValueRowPatch(updates, existingRow);
              emitRowsChange(
                rows.map((row) => {
                  if (row.id !== fieldConfigRowId) return row;
                  return sanitizeKeyValueRowFieldConfig({ ...row, ...patch });
                }),
              );
            }}
          />
        )}

        {aiDialogOpen && aiContext && (
          <KeyValueAiDialog
            isOpen={aiDialogOpen}
            onClose={() => setAiDialogOpen(false)}
            context={aiContext}
            existingRows={rows}
            applyOptions={{
              useRandomKey: resolvedUseRandomKey,
              allowedComponentTypes: resolvedAllowedComponentTypes,
            }}
            onApply={handleAiApply}
          />
        )}

        <Dialog open={jsonDialogOpen} onOpenChange={setJsonDialogOpen}>
          <DialogContent
            elevated
            elevatedStack={4}
            className="flex max-h-[90vh] w-[96vw] max-w-[96vw] flex-col overflow-hidden sm:max-w-[96vw] lg:max-w-4xl"
          >
            <DialogHeader>
              <DialogTitle>{jsonDialogMode === 'configuration' ? 'Key Value Configuration JSON' : 'Key Value JSON'}</DialogTitle>
            </DialogHeader>
            <div className="w-full flex-1 overflow-auto">
              <CodeViewer
                code={activeJsonCode}
                programmingLanguage="json"
                title={jsonDialogMode === 'configuration' ? 'Configuration fields' : 'Key-value data'}
                className="w-full"
                initialLineNumbers={12}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }
);

KeyValueInputStandard.displayName = 'KeyValueInputStandard';

export const KeyValueInput = forwardRef<FormElementRef, KeyValueInputProps>((props, ref) => {
  // Do not default `isRepeating` to false in destructuring — that shadows validation.isRepeating
  // via `false ?? validation…` (nullish coalescing does not fall through on false).
  const { config, isRepeating, allowReorder } = props;
  const validationConfigEarly =
    config?.validation && typeof config.validation === 'object' ? config.validation : {};
  const resolvedIsRepeating = Boolean(
    isRepeating ?? validationConfigEarly.isRepeating ?? config?.isRepeating ?? false,
  );
  const resolvedAllowReorder = resolveKeyValueAllowReorder(
    allowReorder,
    validationConfigEarly,
    config,
  );

  if (resolvedIsRepeating) {
    const {
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      readOnly = false,
      required = false,
      className,
      referenceEntityId,
      targetSchema,
    } = props;

    return (
      <KeyValueInputRepeating
        ref={ref}
        config={config}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        onFocus={onFocus}
        error={error}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        className={cn('min-w-0 max-w-full overflow-x-clip', className)}
        referenceEntityId={referenceEntityId}
        targetSchema={targetSchema}
        allowReorder={resolvedAllowReorder}
      />
    );
  }

  return <KeyValueInputStandard ref={ref} {...props} />;
});

KeyValueInput.displayName = 'KeyValueInput';
