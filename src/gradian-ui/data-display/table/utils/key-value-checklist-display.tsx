'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import {
  buildChecklistGroupIndexedDbKey,
  resolveChecklistGroupIdFromRow,
  unwrapKeyValueChecklistStoredValue,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-checklist-utils';
import { fetchChecklistGroupDefinitions } from '@/gradian-ui/form-builder/form-elements/utils/fetch-checklist-group-definitions';
import {
  normalizeChecklistInstances,
  type ListInputChecklistInstance,
} from '@/gradian-ui/form-builder/form-elements/utils/list-input-checklist-utils';
import { keyValueRowToFormField } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import {
  KEY_VALUE_CHECKLIST_DISPLAY_CARD_BODY_CLASS,
  KEY_VALUE_CHECKLIST_DISPLAY_CARD_CLASS,
  KEY_VALUE_CHECKLIST_DISPLAY_CARDS_ROW_CLASS,
  KEY_VALUE_CHECKLIST_DISPLAY_INDEX_BADGE_CLASS,
} from '@/gradian-ui/form-builder/form-elements/utils/key-value-repeating-layout';
import { getIndexedDbItem } from '@/gradian-ui/shared/utils/indexdb-utils';
import { getDefaultLanguage, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

import type { FormatFieldValueOptions } from './field-formatter-options';
import { formatKeyValueSubFieldValue } from './key-value-subfield-format';

export type KeyValueChecklistDisplayDensity = 'table' | 'card';
export type KeyValueChecklistTableVariant = 'default' | 'minimal';

function isPlainValuesMap(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function isLegacyRowArray(v: unknown): v is KeyValueInputItem[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    typeof v[0] === 'object' &&
    v[0] !== null &&
    typeof (v[0] as KeyValueInputItem).key === 'string'
  );
}

type KeyValueDisplayLine = {
  key: string;
  label: unknown;
  subField: Record<string, unknown>;
  value: unknown;
};

function buildLinesFromDefinitions(
  definitions: KeyValueInputItem[],
  valuesMap: Record<string, unknown>,
): KeyValueDisplayLine[] {
  return definitions
    .filter((row) => row.enabled !== false && row.inactive !== true)
    .map((row, index) => {
      const key = row.key?.trim() ?? '';
      return {
        key,
        label: row.label ?? row.key,
        subField: keyValueRowToFormField(row, index) as Record<string, unknown>,
        value: key && Object.prototype.hasOwnProperty.call(valuesMap, key) ? valuesMap[key] : row.value,
      };
    });
}

function buildLinesFromValuesMap(valuesMap: Record<string, unknown>): KeyValueDisplayLine[] {
  return Object.entries(valuesMap).map(([key, value], index) => ({
    key,
    label: key,
    subField: {
      name: key,
      label: key,
      component: 'text',
      order: index + 1,
    },
    value,
  }));
}

export interface KeyValueChecklistDisplayProps {
  field: any;
  row: any;
  /** Prefer raw cell value (e.g. before translation resolution). */
  rawFieldValue?: unknown;
  density: KeyValueChecklistDisplayDensity;
  /** Row key for checklist group picker (default `checklistGroup`). */
  checklistGroupField?: string;
  /** When true, render each repeating instance with its checklist fields. */
  isRepeating?: boolean;
  schema?: any;
  formatFieldValueOptions?: FormatFieldValueOptions;
  className?: string;
}

/** Bordered shell — matches schema print section (`RENDER_PRINT_SECTION_SHELL_CLASS`). */
const KEY_VALUE_TABLE_SHELL_CLASS =
  'w-full min-w-0 overflow-x-auto rounded-lg border border-slate-200/90 dark:border-slate-500 print:border-slate-200 print:shadow-none';
const KEY_VALUE_TABLE_SHELL_FILLED_CLASS =
  'bg-slate-50/50 dark:bg-slate-900/20 print:bg-white';
const KEY_VALUE_TABLE_SHELL_MINIMAL_CLASS =
  'bg-slate-50/50 dark:bg-slate-900/20 print:bg-transparent';
// border-separate avoids RTL + border-collapse dropping vertical body dividers.
// Vertical dividers use border-s on non-first cells (same as TableBody) so they stay
// on the inline-start edge of the table direction — never put dir="auto" on th/td
// themselves or logical borders flip for numeric/LTR cell content.
const KEY_VALUE_TABLE_CLASS =
  'w-full border-separate border-spacing-0 text-sm print:text-[8px] [&_tbody>tr:last-child>td]:border-b-0 [&_tbody>tr:last-child>th]:border-b-0';
const KEY_VALUE_TABLE_CELL_DIVIDER_CLASS =
  '[&:not(:first-child)]:border-s [&:not(:first-child)]:border-slate-200/70 dark:[&:not(:first-child)]:border-slate-500';
const KEY_VALUE_TABLE_TH_CLASS = cn(
  'w-[40%] max-w-[16rem] px-4 py-2 !text-start text-xs font-semibold text-slate-600',
  'border-b border-slate-100/90 dark:border-slate-500 dark:text-slate-300',
  KEY_VALUE_TABLE_CELL_DIVIDER_CLASS,
  'print:px-2 print:py-1 print:!text-start print:text-[8px] print:text-slate-700',
);
/** Soft label rail — same tone as schema print label cells (`bg-slate-50/90`). */
const KEY_VALUE_TABLE_TH_FILLED_CLASS =
  'bg-slate-50/90 dark:bg-white/[0.04] print:bg-slate-50';
const KEY_VALUE_TABLE_TH_MINIMAL_CLASS = 'bg-transparent';
const KEY_VALUE_TABLE_TD_CLASS = cn(
  'border-b border-slate-100/90 bg-transparent px-4 py-2 align-top !text-start text-slate-900',
  'dark:border-slate-500 dark:text-slate-200',
  KEY_VALUE_TABLE_CELL_DIVIDER_CLASS,
  'print:px-2 print:py-1 print:!text-start',
);
const KEY_VALUE_TABLE_ROW_ZEBRA_CLASS =
  'bg-slate-50/60 dark:bg-white/[0.03]';
const KEY_VALUE_TABLE_SECTION_HEADER_CLASS = cn(
  'px-4 py-1.5 text-start text-[10px] font-semibold uppercase tracking-wider text-slate-500',
  'border-b border-slate-100/90 bg-slate-50/80 dark:border-slate-500 dark:bg-slate-900/80 dark:text-slate-400',
  'print:px-2 print:py-1 print:text-[8px]',
);

/**
 * Key-value table for info card / print: one row per field (label | value).
 * `minimal` uses transparent backgrounds and drops zebra striping.
 * When multiple data rows (repeating instances) are present, each instance is a
 * vertical block; optional `#` section headers separate them.
 */
function KeyValueChecklistTable({
  columns,
  dataRows,
  row,
  schema,
  formatFieldValueOptions,
  showIndex = false,
  tableVariant = 'default',
  isRtl = false,
  className,
}: {
  columns: KeyValueDisplayLine[];
  dataRows: KeyValueDisplayLine[][];
  row: any;
  schema?: any;
  formatFieldValueOptions?: FormatFieldValueOptions;
  showIndex?: boolean;
  tableVariant?: KeyValueChecklistTableVariant;
  isRtl?: boolean;
  className?: string;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isMinimal = tableVariant === 'minimal';
  const thClass = cn(
    KEY_VALUE_TABLE_TH_CLASS,
    isMinimal ? KEY_VALUE_TABLE_TH_MINIMAL_CLASS : KEY_VALUE_TABLE_TH_FILLED_CLASS,
  );
  const showSectionHeaders = showIndex && dataRows.length > 1;

  if (!columns.length) {
    return <span className={cn('text-slate-400', className)}>—</span>;
  }

  return (
    <div
      className={cn(
        KEY_VALUE_TABLE_SHELL_CLASS,
        isMinimal ? KEY_VALUE_TABLE_SHELL_MINIMAL_CLASS : KEY_VALUE_TABLE_SHELL_FILLED_CLASS,
        className,
      )}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <table className={KEY_VALUE_TABLE_CLASS}>
        <tbody>
          {dataRows.map((dataRow, rowIndex) => {
            const valueByKey = new Map(dataRow.map((line) => [line.key, line]));
            let fieldRowCounter = 0;
            return (
              <React.Fragment key={rowIndex}>
                {showSectionHeaders ? (
                  <tr>
                    <th scope="colgroup" colSpan={2} className={KEY_VALUE_TABLE_SECTION_HEADER_CLASS}>
                      #{rowIndex + 1}
                    </th>
                  </tr>
                ) : null}
                {columns.map((column) => {
                  const line = valueByKey.get(column.key);
                  const labelText =
                    resolveDisplayLabel(column.label, language, defaultLang) ||
                    column.key ||
                    '—';
                  const zebra =
                    !isMinimal && fieldRowCounter % 2 === 1
                      ? KEY_VALUE_TABLE_ROW_ZEBRA_CLASS
                      : undefined;
                  fieldRowCounter += 1;
                  return (
                    <tr key={`${rowIndex}-${column.key || labelText}`} className={zebra}>
                      <th scope="row" className={thClass}>
                        <span className="block text-start" dir="auto">
                          {labelText}
                        </span>
                      </th>
                      <td className={KEY_VALUE_TABLE_TD_CLASS}>
                        {line ? (
                          <div className="min-w-0 text-start" dir="auto">
                            {formatKeyValueSubFieldValue(
                              line.subField,
                              line.value,
                              row,
                              schema,
                              formatFieldValueOptions,
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function KeyValueChecklistLineList({
  lines,
  row,
  schema,
  formatFieldValueOptions,
  density,
  className,
  isRtl = false,
}: {
  lines: KeyValueDisplayLine[];
  row: any;
  schema?: any;
  formatFieldValueOptions?: FormatFieldValueOptions;
  density: KeyValueChecklistDisplayDensity;
  className?: string;
  isRtl?: boolean;
}) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isCard = density === 'card';
  const ulClass = isCard
    ? 'm-0 w-full min-w-0 list-none p-0 text-slate-600 dark:text-slate-300 space-y-2 text-xs sm:text-sm'
    : 'm-0 w-full min-w-0 list-none p-0 space-y-1.5 text-sm text-slate-700 dark:text-slate-300';

  if (!lines.length) {
    if (formatFieldValueOptions?.hideEmptyKeyValue) return null;
    return <span className={cn('text-slate-400', className)}>—</span>;
  }

  return (
    <ul className={cn(ulClass, className)} dir={isRtl ? 'rtl' : 'ltr'}>
      {lines.map((line) => {
        const labelText =
          resolveDisplayLabel(line.label, language, defaultLang) || line.key || '—';
        return (
          <li
            key={line.key || labelText}
            className={cn(
              'w-full min-w-0',
              isCard
                ? 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5'
                : 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:gap-x-3',
            )}
          >
            <span
              className={cn(
                'shrink-0 font-medium text-slate-700 dark:text-slate-200 text-start',
                isCard ? 'text-xs sm:text-sm' : 'text-xs text-muted-foreground',
              )}
              dir="auto"
            >
              {labelText}:
            </span>
            <div className="min-w-0 w-full text-start" dir="auto">
              {formatKeyValueSubFieldValue(
                line.subField,
                line.value,
                row,
                schema,
                formatFieldValueOptions,
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Renders referenced / compact key-value checklist data with labels from IndexedDB or API.
 * Shared by table cells and DynamicCardRenderer (`checklist` role).
 */
export function KeyValueChecklistDisplay({
  field,
  row,
  rawFieldValue,
  density,
  checklistGroupField = 'checklistGroup',
  isRepeating = false,
  schema,
  formatFieldValueOptions,
  className,
}: KeyValueChecklistDisplayProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const isRtl = isRTL(language);
  const raw = rawFieldValue !== undefined ? rawFieldValue : row?.[field?.name];
  const { valueForMerge, checklistGroupIdFromPayload } = useMemo(() => {
    const u = unwrapKeyValueChecklistStoredValue(raw);
    return { valueForMerge: u.valueForMerge, checklistGroupIdFromPayload: u.checklistGroupIdFromPayload };
  }, [raw]);

  const groupId = useMemo(
    () => resolveChecklistGroupIdFromRow(row, checklistGroupField, checklistGroupIdFromPayload, field),
    [checklistGroupField, checklistGroupIdFromPayload, field, row],
  );

  const [defs, setDefs] = useState<KeyValueInputItem[]>([]);
  const [defsResolved, setDefsResolved] = useState(false);

  const hydrate = useCallback(async () => {
    setDefsResolved(false);
    try {
      if (isLegacyRowArray(valueForMerge)) {
        setDefs(valueForMerge.map((r) => ({ ...r })));
        return;
      }

      const gid = groupId;
      if (!gid) {
        setDefs([]);
        return;
      }

      const idbKey = buildChecklistGroupIndexedDbKey(gid);
      let next: KeyValueInputItem[] = [];
      const cached = await getIndexedDbItem<{ checklist?: KeyValueInputItem[] }>(idbKey, {
        encryptData: true,
        namespace: 'data',
      });
      if (cached?.checklist?.length) {
        next = cached.checklist.map((r) => ({ ...r }));
      }

      try {
        const result = await fetchChecklistGroupDefinitions(gid, 'checklist-groups');
        if (result.definitions.length) {
          next = result.definitions.map((r) => ({ ...r }));
        }
      } catch {
        /* keep cache */
      }

      setDefs(next);
    } finally {
      setDefsResolved(true);
    }
  }, [groupId, valueForMerge]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const repeatingInstances = useMemo(() => {
    if (!isRepeating) return [] as ListInputChecklistInstance[];
    return normalizeChecklistInstances(raw);
  }, [isRepeating, raw]);

  const singleLines = useMemo(() => {
    if (isRepeating) return [] as KeyValueDisplayLine[];

    if (isLegacyRowArray(valueForMerge)) {
      return valueForMerge
        .filter((row) => row.enabled !== false && row.inactive !== true)
        .map((row, index) => ({
          key: row.key?.trim() ?? '',
          label: row.label ?? row.key,
          subField: keyValueRowToFormField(row, index) as Record<string, unknown>,
          value: row.value,
        }));
    }

    const needsDefsForPlainMap =
      isPlainValuesMap(valueForMerge) && !isLegacyRowArray(valueForMerge) && Boolean(groupId);

    if (needsDefsForPlainMap && !defsResolved) {
      return [];
    }

    if (defs.length && isPlainValuesMap(valueForMerge)) {
      return buildLinesFromDefinitions(defs, valueForMerge as Record<string, unknown>);
    }

    if (isPlainValuesMap(valueForMerge)) {
      return buildLinesFromValuesMap(valueForMerge);
    }

    return [];
  }, [defs, defsResolved, groupId, isRepeating, valueForMerge]);

  const repeatingSections = useMemo(() => {
    if (!isRepeating || repeatingInstances.length === 0) return [];

    const needsDefs = Boolean(groupId);
    if (needsDefs && !defsResolved) return [];

    return repeatingInstances.map((instance, index) => {
      const valuesMap = instance.values ?? {};
      const lines =
        defs.length > 0
          ? buildLinesFromDefinitions(defs, valuesMap)
          : buildLinesFromValuesMap(valuesMap);
      return { id: instance.id || `instance-${index}`, index, lines };
    });
  }, [defs, defsResolved, groupId, isRepeating, repeatingInstances]);

  const needsDefsForPlainMap =
    !isRepeating &&
    isPlainValuesMap(valueForMerge) &&
    !isLegacyRowArray(valueForMerge) &&
    Boolean(groupId);

  const isCard = density === 'card';

  if (isRepeating) {
    if (repeatingInstances.length === 0) {
      return <span className={cn('text-slate-400', className)}>—</span>;
    }

    if (Boolean(groupId) && !defsResolved) {
      return (
        <span className={cn('text-muted-foreground text-xs animate-pulse', className)} aria-busy>
          …
        </span>
      );
    }

    if (isCard) {
      return (
        <div
          className={cn(KEY_VALUE_CHECKLIST_DISPLAY_CARDS_ROW_CLASS, className)}
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          {repeatingSections.map((section) => (
            <div key={section.id} className={KEY_VALUE_CHECKLIST_DISPLAY_CARD_CLASS}>
              <div className={KEY_VALUE_CHECKLIST_DISPLAY_CARD_BODY_CLASS}>
                {repeatingSections.length > 1 ? (
                  <span className={KEY_VALUE_CHECKLIST_DISPLAY_INDEX_BADGE_CLASS}>
                    {section.index + 1}
                  </span>
                ) : null}
                <KeyValueChecklistLineList
                  lines={section.lines}
                  row={row}
                  schema={schema}
                  formatFieldValueOptions={formatFieldValueOptions}
                  density={density}
                  isRtl={isRtl}
                />
              </div>
            </div>
          ))}
        </div>
      );
    }

    const tableColumns =
      repeatingSections.find((section) => section.lines.length > 0)?.lines ??
      ([] as KeyValueDisplayLine[]);

    return (
      <KeyValueChecklistTable
        columns={tableColumns}
        dataRows={repeatingSections.map((section) => section.lines)}
        row={row}
        schema={schema}
        formatFieldValueOptions={formatFieldValueOptions}
        showIndex
        tableVariant={formatFieldValueOptions?.keyValueTableVariant ?? 'default'}
        isRtl={isRtl}
        className={className}
      />
    );
  }

  if (!singleLines.length) {
    if (needsDefsForPlainMap && !defsResolved) {
      return (
        <span className={cn('text-muted-foreground text-xs animate-pulse', className)} aria-busy>
          …
        </span>
      );
    }
    if (formatFieldValueOptions?.hideEmptyKeyValue) return null;
    return <span className={cn('text-slate-400', className)}>—</span>;
  }

  if (isCard) {
    return (
      <KeyValueChecklistLineList
        lines={singleLines}
        row={row}
        schema={schema}
        formatFieldValueOptions={formatFieldValueOptions}
        density={density}
        className={className}
        isRtl={isRtl}
      />
    );
  }

  return (
    <KeyValueChecklistTable
      columns={singleLines}
      dataRows={[singleLines]}
      row={row}
      schema={schema}
      formatFieldValueOptions={formatFieldValueOptions}
      tableVariant={formatFieldValueOptions?.keyValueTableVariant ?? 'default'}
      isRtl={isRtl}
      className={className}
    />
  );
}
