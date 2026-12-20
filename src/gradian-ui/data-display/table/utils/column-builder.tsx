import React from 'react';
import { TableColumn } from '../types';
import {
  COMPACT_BARCODE_DISPLAY_OPTIONS,
  formatFieldValue,
  getFieldValue,
  type FormatFieldValueOptions,
} from './field-formatters';
import { ColumnWidthMap } from '../types';
import { resolveColumnWidth, shouldAllowWrap } from './column-config';
import { getT, resolveSchemaFieldLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import {
  entitySystemFieldKindFromName,
  resolveEntitySystemFieldLabel,
} from '@/gradian-ui/shared/utils/entity-system-field-label';
import {
  coerceFormulaSortComparable,
  evaluateFormulaFieldValue,
} from '@/gradian-ui/formula-engine/utils/evaluate-formula-field-value';

const SYSTEM_ROLE_LABEL_KEYS: Record<string, string> = {
  duedate: TRANSLATION_KEYS.LABEL_DUE_DATE,
  startdate: TRANSLATION_KEYS.LABEL_START_DATE,
};

function resolveTableFieldLabel(
  field: any,
  schema: any,
  effectiveLang: string,
  effectiveDefaultLang: string,
): string {
  const kind =
    entitySystemFieldKindFromName(field?.name) ??
    entitySystemFieldKindFromName(field?.role);
  if (kind) {
    return resolveEntitySystemFieldLabel(kind, schema, effectiveLang, effectiveDefaultLang);
  }
  const roleKey = field?.role
    ? SYSTEM_ROLE_LABEL_KEYS[String(field.role).toLowerCase()]
    : undefined;
  if (roleKey) {
    return getT(roleKey, effectiveLang, effectiveDefaultLang);
  }
  return (
    resolveSchemaFieldLabel(field, effectiveLang, effectiveDefaultLang) ||
    field.label ||
    field.name
  );
}

function buildFieldColumn(
  field: any,
  schema: any,
  columnWidths: ColumnWidthMap | undefined,
  effectiveLang: string,
  effectiveDefaultLang: string,
  cellFormatOptions: FormatFieldValueOptions,
): TableColumn {
  const widthSettings = resolveColumnWidth(field, columnWidths);
  const align =
    field?.component === 'number' ||
    field?.component === 'formula' ||
    field?.displayType === 'currency' ||
    field?.displayType === 'percentage'
      ? 'right'
      : 'left';

  const resolvedLabel = resolveTableFieldLabel(
    field,
    schema,
    effectiveLang,
    effectiveDefaultLang,
  );

  return {
    id: field.id,
    label: resolvedLabel,
    accessor: (row: any) => {
      if (field?.component === 'formula' && field?.formula) {
        const evaluated = evaluateFormulaFieldValue(field, row, schema);
        if (evaluated !== null) {
          return coerceFormulaSortComparable(evaluated);
        }
      }
      return getFieldValue(field, row);
    },
    sortable: true,
    align,
    minWidth: widthSettings.minWidth,
    maxWidth: widthSettings.maxWidth,
    width: widthSettings.width,
    allowWrap: shouldAllowWrap(field, widthSettings),
    render: (value: any, row: any) =>
      formatFieldValue(field, value, row, true, undefined, schema, cellFormatOptions),
    field,
  } as TableColumn;
}

function buildMergedTitleColumn(
  titleFields: any[],
  schema: any,
  columnWidths: ColumnWidthMap | undefined,
  effectiveLang: string,
  effectiveDefaultLang: string,
  cellFormatOptions: FormatFieldValueOptions,
): TableColumn {
  const primaryField = titleFields[0];
  const widthSettings = resolveColumnWidth(primaryField, columnWidths);
  const label =
    getSchemaTranslatedSingularName(
      schema,
      effectiveLang,
      primaryField.label || primaryField.name || 'Title',
    ) ||
    resolveSchemaFieldLabel(primaryField, effectiveLang, effectiveDefaultLang) ||
    primaryField.label ||
    primaryField.name;

  return {
    id: primaryField.id,
    label,
    accessor: (row: any) => getValueByRole(schema, row, 'title'),
    sortable: true,
    align: 'left',
    minWidth: widthSettings.minWidth,
    maxWidth: widthSettings.maxWidth,
    width: widthSettings.width,
    allowWrap: shouldAllowWrap(primaryField, widthSettings),
    render: (value: any, row: any) =>
      formatFieldValue(primaryField, value, row, true, undefined, schema, cellFormatOptions),
    field: primaryField,
  } as TableColumn;
}

export const buildTableColumns = (
  fields: any[],
  schema: any,
  columnWidths?: ColumnWidthMap,
  lang?: string,
  defaultLang?: string,
  formatFieldValueOptions?: FormatFieldValueOptions,
): TableColumn[] => {
  const cellFormatOptions = {
    ...COMPACT_BARCODE_DISPLAY_OPTIONS,
    ...formatFieldValueOptions,
  };
  const effectiveLang = lang ?? 'en';
  const effectiveDefaultLang = defaultLang ?? 'en';

  const titleFields = fields
    .filter((field) => field?.role === 'title' && !field?.inactive)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const shouldMergeTitleColumns = titleFields.length > 1;
  const titleFieldIds = new Set(titleFields.map((field) => field.id));

  const fieldsForColumns = (shouldMergeTitleColumns
    ? fields.filter((field) => !titleFieldIds.has(field.id))
    : fields
  ).filter((field) => !field?.inactive);

  const columns = fieldsForColumns.map((field) =>
    buildFieldColumn(
      field,
      schema,
      columnWidths,
      effectiveLang,
      effectiveDefaultLang,
      cellFormatOptions,
    ),
  );

  if (shouldMergeTitleColumns) {
    columns.unshift(
      buildMergedTitleColumn(
        titleFields,
        schema,
        columnWidths,
        effectiveLang,
        effectiveDefaultLang,
        cellFormatOptions,
      ),
    );
  }

  return columns;
};
