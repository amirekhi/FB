import React from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { getValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { joinBrowserTabTitle } from '@/gradian-ui/layout/utils/browser-tab-title.util';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveEntityCodeDisplayValue } from '../utils/entity-code-display.util';
import { getPrimaryDisplayString, hasDisplayValue } from '../utils/value-display';

/**
 * Get subtitle with icon for MainLayout.
 * When language and defaultLang are provided, entityName is treated as the schema singular name and translated.
 * `entityName` may be MultilingualText `{ en, fa }` from the API — always coerce before render.
 */
export const getPageSubtitle = (
  schema: FormSchema,
  entityName: string | Record<string, string> | unknown,
  language?: string,
  defaultLang?: string,
): React.ReactNode => {
  const displayName =
    language != null && defaultLang != null
      ? getSchemaTranslatedSingularName(schema, language, entityName)
      : resolveDisplayLabel(entityName, language) || 'Entity';

  if (!schema?.icon) {
    return displayName;
  }

  return (
    <span className="flex items-center gap-1.5">
      <IconRenderer
        iconName={schema.icon}
        className="h-4 w-4 text-violet-600 dark:text-violet-300"
      />
      <span>{displayName}</span>
    </span>
  );
};

/**
 * Get page title for MainLayout based on schema and data
 * Priority: 1) Field with role "title", 2) First text field (excluding code, subtitle, description), 3) id
 */
export const getPageTitle = (schema: FormSchema, data: any, dataId?: string): string => {
  if (!data) return dataId || 'Loading...';
  if (schema == null) return dataId || String(data?.id ?? '') || 'Details';

  // 1. Check if role "title" exists in schema
  const hasTitleRole = schema?.fields?.some((field) => field.role === 'title') || false;

  if (hasTitleRole) {
    // Use title role value
    const titleByRole = getValueByRole(schema, data, 'title');
    if (titleByRole && titleByRole.trim() !== '') {
      const entityId = String(data.id ?? dataId ?? '').trim();
      if (schema.id === 'external_nodes') {
        const labelValue =
          data.label != null && String(data.label).trim() !== ''
            ? String(data.label).trim()
            : '';
        const titleTrimmed = titleByRole.trim();
        const looksTechnical =
          titleTrimmed === entityId ||
          /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(titleTrimmed);
        if (labelValue && looksTechnical) {
          return labelValue;
        }
      }
      return titleByRole;
    }
  }

  // 2. Try to find first text field that doesn't have excluded roles (sorted by order)
  if (schema?.fields) {
    const excludedRoles = ['code', 'subtitle', 'description'];
    const textFields = schema.fields
      .filter(
        (field) =>
          field.component === 'text' &&
          (!field.role || !excludedRoles.includes(field.role)) &&
          hasDisplayValue(data[field.name]),
      )
      .sort((a, b) => (a.order || 999) - (b.order || 999)); // Sort by order field

    if (textFields.length > 0) {
      const firstTextField = textFields[0];
      const value = data[firstTextField.name];
      const primary = getPrimaryDisplayString(value);
      if (primary) {
        return primary;
      }
      if (value && String(value).trim() !== '') {
        return String(value);
      }
    }
  }

  // 3. Fallback to id
  return dataId || data.id || 'Details';
};

/** Keep browser tabs readable when title/role fields are long. */
const DETAIL_TAB_TITLE_MAX = 72;

function truncateDetailTabSegment(value: string, max = DETAIL_TAB_TITLE_MAX): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function looksLikeUlidRecordId(value: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{26}$/i.test(value.trim());
}

/** Drop a leading `CODE |` / `CODE ·` prefix so tabs do not repeat the entity code. */
function stripLeadingCodeFromTitle(title: string, code: string): string {
  const trimmedTitle = title.trim();
  const trimmedCode = code.trim();
  if (!trimmedTitle || !trimmedCode) return trimmedTitle;
  if (trimmedTitle.toLowerCase() === trimmedCode.toLowerCase()) return '';
  if (!trimmedTitle.toLowerCase().startsWith(trimmedCode.toLowerCase())) {
    return trimmedTitle;
  }
  return trimmedTitle.slice(trimmedCode.length).replace(/^\s*[|·\-–—:]\s*/, '').trim();
}

/**
 * Browser tab title for `/page/{schema-id}/{data-id}`.
 * Same general structure as purchase-requests / dashboard tabs:
 * `CODE | Title | Gradian` (via joinBrowserTabTitle segments).
 * While data is loading, falls back to the schema singular name (not the raw id).
 */
export const resolveDetailPageBrowserTabTitle = (
  schema: FormSchema | null | undefined,
  data: any,
  dataId?: string,
): string => {
  const singular = getSchemaTranslatedSingularName(schema, undefined, 'Entity').trim();
  const rawTitle = data
    ? getPageTitle(schema as FormSchema, data, dataId).trim()
    : singular;
  const title =
    !rawTitle ||
    rawTitle === 'Loading...' ||
    rawTitle === 'Details' ||
    looksLikeUlidRecordId(rawTitle)
      ? singular
      : rawTitle;
  const code =
    schema && data != null ? resolveEntityCodeDisplayValue(schema, data).trim() : '';

  if (code) {
    const cleanedTitle = truncateDetailTabSegment(
      stripLeadingCodeFromTitle(title, code),
    );
    return joinBrowserTabTitle(code, cleanedTitle);
  }

  return joinBrowserTabTitle(
    truncateDetailTabSegment(title) || singular || 'Details',
  );
};
