'use client';

import React from 'react';

import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { formatFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import {
  formatFieldValueTextForRoleDisplay,
  resolveRoleFieldLabel,
} from './role-field-display';

import {
  CARD_ROLE_FIELD_JOINER,
  isSwitchFieldComponent,
} from './field-resolver';

export {
  CARD_ROLE_FIELD_JOINER,
  getCardFieldTextSegment,
  getFieldsByRole,
  isSwitchFieldComponent,
} from './field-resolver';

export type BuildCardRoleRichSegmentsOptions = {
  fields: any[];
  schema: FormSchema;
  data: any;
  language: string;
  highlightQuery: string;
};

/**
 * Renders subtitle/description-style segments: bold translated label + ":" + value.
 * Switch fields use {@link formatFieldValue}; other fields use plain role display text.
 */
export function buildCardRoleRichSegments(options: BuildCardRoleRichSegmentsOptions): React.ReactNode | null {
  const { fields, schema, data, language, highlightQuery } = options;
  if (!fields.length) return null;

  const defaultLang = getDefaultLanguage();
  const segments: React.ReactNode[] = [];
  let hasEmitted = false;

  for (let idx = 0; idx < fields.length; idx++) {
    const field = fields[idx];
    const label = resolveRoleFieldLabel(field, language, defaultLang);
    const raw = data[field.name];

    if (isSwitchFieldComponent(field)) {
      segments.push(
        <span
          key={field.id ?? `${field.name}-switch-${idx}`}
          className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 align-middle"
        >
          {hasEmitted ? <span className="text-slate-400 dark:text-slate-500">{CARD_ROLE_FIELD_JOINER}</span> : null}
          <strong className="font-semibold text-slate-700 dark:text-slate-300">{label}</strong>
          <span className="text-slate-500 dark:text-slate-400">:</span>{' '}
          <span className="inline-flex items-center align-middle font-normal text-slate-600 dark:text-slate-400">
            {formatFieldValue(field, raw, data, false, highlightQuery, schema)}
          </span>
        </span>,
      );
      hasEmitted = true;
      continue;
    }

    const text = formatFieldValueTextForRoleDisplay(
      field,
      raw,
      data,
      schema,
      language,
      defaultLang,
      CARD_ROLE_FIELD_JOINER,
    );
    if (!text) continue;

    segments.push(
      <span key={field.id ?? `${field.name}-txt-${idx}`} className="inline-flex flex-wrap items-center align-middle">
        {hasEmitted ? <span className="text-slate-400 dark:text-slate-500">{CARD_ROLE_FIELD_JOINER}</span> : null}
        <strong className="font-semibold text-slate-700 dark:text-slate-300">{label}</strong>
        <span className="text-slate-500 dark:text-slate-400">:</span>{' '}
        {renderHighlightedText(text, highlightQuery)}
      </span>,
    );
    hasEmitted = true;
  }

  if (segments.length === 0) return null;
  return <span className="inline">{segments}</span>;
}
