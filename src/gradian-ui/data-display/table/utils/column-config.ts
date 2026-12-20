import { ColumnWidthConfig, ColumnWidthMap } from '../types';

export const DEFAULT_COLUMN_WIDTHS: ColumnWidthMap = {
  text: { minWidth: 200, maxWidth: 800 },
  textarea: { minWidth: 480, maxWidth: 1400 },
  email: { minWidth: 200, maxWidth: 400 },
  url: { minWidth: 220, maxWidth: 350 },
  phone: { minWidth: 150, maxWidth: 300 },
  tel: { minWidth: 150, maxWidth: 200 },
  number: { minWidth: 100, maxWidth: 150 },
  currency: { minWidth: 120, maxWidth: 180 },
  percentage: { minWidth: 100, maxWidth: 130 },
  date: { minWidth: 120, maxWidth: 150 },
  'datetime-local': { minWidth: 180, maxWidth: 220 },
  datetime: { minWidth: 180, maxWidth: 220 },
  select: { minWidth: 150, maxWidth: 250 },
  picker: { minWidth: 180, maxWidth: 420 },
  'popup-picker': { minWidth: 180, maxWidth: 420 },
  'multi-select': { minWidth: 180, maxWidth: 420 },
  multiselect: { minWidth: 180, maxWidth: 420 },
  radio: { minWidth: 120, maxWidth: 200 },
  checkbox: { minWidth: 100, maxWidth: 150 },
  'checkbox-list': { minWidth: 180, maxWidth: 420 },
  'list-input': { minWidth: 260, maxWidth: 700 },
  checklist: { minWidth: 260, maxWidth: 700 },
  file: { minWidth: 150, maxWidth: 250 },
  avatar: { minWidth: 80, maxWidth: 120 },
  'image-text': { minWidth: 200, maxWidth: 350 },
  icon: { minWidth: 80, maxWidth: 120 },
  'icon-input': { minWidth: 100, maxWidth: 150 },
  'color-picker': { minWidth: 100, maxWidth: 150 },
  rating: { minWidth: 100, maxWidth: 150 },
  badge: { minWidth: 140, maxWidth: 360 },
  countdown: { minWidth: 200, maxWidth: 280 },
  duedate: { minWidth: 220, maxWidth: 300 },
  button: { minWidth: 100, maxWidth: 200 },
  input: { minWidth: 120, maxWidth: 300 },
  password: { minWidth: 120, maxWidth: 200 },
  default: { minWidth: 100, maxWidth: 300 },
};

export function resolveColumnWidth(
  field: any,
  columnWidths?: ColumnWidthMap
): ColumnWidthConfig {
  const widthConfig = columnWidths || DEFAULT_COLUMN_WIDTHS;
  // Check both 'type' and 'component' properties to identify field type
  const fieldType = field?.type || field?.component || 'default';
  let widthSettings = widthConfig[fieldType] || widthConfig.default || {};
  
  // Special handling for textarea: ensure wider width
  if (fieldType === 'textarea' || field?.component === 'textarea') {
    widthSettings = { minWidth: 480, maxWidth: 1400, ...widthSettings };
  }
  // Wider columns for list components (bullets / checklist) so content isn't cramped
  if (
    fieldType === 'list-input' ||
    field?.component === 'list' ||
    field?.component === 'list-input' ||
    fieldType === 'checklist' ||
    field?.component === 'checklist' ||
    field?.component === 'key-value-input' ||
    field?.component === 'keyvalueinput' ||
    field?.component === 'keyValue' ||
    field?.component === 'key-value'
  ) {
    widthSettings = { minWidth: 300, maxWidth: 800, ...widthSettings };
  }

  const normalizedFieldName = typeof field?.name === 'string' ? field.name.toLowerCase() : '';

  // Handle address fields - if it's a textarea, use textarea width, otherwise use address width
  if (normalizedFieldName.includes('address') || field?.role === 'location') {
    // If it's a textarea component, don't override the textarea width settings
    if (fieldType !== 'textarea' && field?.component !== 'textarea') {
      widthSettings = { minWidth: 250, maxWidth: 500, ...widthSettings };
    } else {
      // For textarea address fields, ensure they get the full textarea width
      widthSettings = { minWidth: 480, maxWidth: 1400, ...widthSettings };
    }
  } else if (['city', 'state', 'zipcode', 'zip'].includes(normalizedFieldName)) {
    widthSettings = { maxWidth: 200, ...widthSettings };
  } else if (field?.role === 'badge') {
    widthSettings = { minWidth: 140, maxWidth: 360, ...widthSettings };
  } else if (field?.role === 'duedate' || normalizedFieldName === 'duedate') {
    widthSettings = { minWidth: 260, maxWidth: 320, ...widthSettings };
  }

  return widthSettings;
}

/** Picker / select / badge cells — long labels must wrap (RTL nowrap clips the start). */
export function isBadgeLikeTableField(field: any): boolean {
  const role = typeof field?.role === 'string' ? field.role.toLowerCase() : '';
  const component = typeof field?.component === 'string' ? field.component.toLowerCase() : '';
  return (
    role === 'badge' ||
    role === 'entitytype' ||
    role === 'entitycategory' ||
    component === 'select' ||
    component === 'checkbox-list' ||
    component === 'checkboxlist' ||
    component === 'picker' ||
    component === 'popup-picker' ||
    component === 'popuppicker' ||
    component === 'multi-select' ||
    component === 'multiselect'
  );
}

export function shouldAllowWrap(field: any, widthSettings: ColumnWidthConfig): boolean {
  const isNumericType = ['number', 'currency', 'percentage'].includes(field?.type);
  // Status / due-date stay single-line; badge/picker labels may be long and must wrap.
  const isStatusType = field?.role === 'status';
  const isDueDateType = field?.role === 'duedate';
  // Entity codes stay on one line (copy/open may clip in narrow cells).
  if (field?.role === 'code') {
    return false;
  }
  // Titles wrap inside the column so they never paint over adjacent badge cells.
  if (field?.role === 'title') {
    return true;
  }
  if (isBadgeLikeTableField(field) && !isStatusType && !isDueDateType) {
    return true;
  }
  const baseAllowWrap = widthSettings.maxWidth != null;

  return baseAllowWrap && !isNumericType && !isStatusType && !isDueDateType;
}


