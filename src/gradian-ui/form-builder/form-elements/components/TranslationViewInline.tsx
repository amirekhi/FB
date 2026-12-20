'use client';

import React, { useState } from 'react';
import { TranslationButton } from '@/gradian-ui/form-builder/form-elements/components/TranslationButton';
import { TranslationDialog } from '@/gradian-ui/form-builder/form-elements/components/TranslationDialog';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveDisplayLabel,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { cn } from '@/gradian-ui/shared/utils';

type FieldForLabel = {
  label?: string | Array<Record<string, string>>;
  translations?: Array<Record<string, string>>;
};

function isIdOnlyObjectArray(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        !Array.isArray(item) &&
        Object.keys(item).length === 1 &&
        Object.prototype.hasOwnProperty.call(item, 'id'),
    )
  );
}

/** True when value is a real i18n translation array (not picker `{id}` stubs). */
export function isLocaleTranslationArray(value: unknown): value is Array<Record<string, string>> {
  return isTranslationArray(value) && !isIdOnlyObjectArray(value);
}

/**
 * Whether to show the view-mode translation button (same rule as table cells).
 * `field` accepts FormField-like objects; showTranslationView is read if present.
 */
export function shouldShowTranslationView(
  rawValue: unknown,
  field?: object | null,
): rawValue is Array<Record<string, string>> {
  const showTranslationView =
    field != null && 'showTranslationView' in field
      ? Boolean((field as { showTranslationView?: unknown }).showTranslationView)
      : false;
  return (
    isLocaleTranslationArray(rawValue) &&
    (showTranslationView || rawValue.length > 1)
  );
}

export interface TranslationViewInlineProps {
  rawValue: Array<Record<string, string>>;
  fieldLabel?: string | Array<Record<string, string>>;
  field?: FieldForLabel | null;
  isTextarea?: boolean;
  className?: string;
  iconClassName?: string;
}

/**
 * View-mode languages button + TranslationDialog (read-only).
 * Pair with resolved display text elsewhere (table/card/hierarchy titles).
 */
export function TranslationViewInline({
  rawValue,
  fieldLabel,
  field,
  isTextarea = false,
  className,
  iconClassName = 'h-3.5 w-3.5',
}: TranslationViewInlineProps) {
  const [open, setOpen] = useState(false);
  const defaultLang = getDefaultLanguage();
  const language = useLanguageStore((s) => s.language);
  const resolvedTitle = field
    ? resolveSchemaFieldLabel(field, language, defaultLang)
    : resolveDisplayLabel(fieldLabel);
  const title = resolvedTitle || resolveDisplayLabel(fieldLabel) || '';

  return (
    <span
      className={cn('inline-flex shrink-0 items-center', className)}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <TranslationButton
        onClick={() => setOpen(true)}
        mode="view"
        iconClassName={iconClassName}
      />
      <TranslationDialog
        open={open}
        onOpenChange={setOpen}
        value={rawValue}
        isTextarea={isTextarea}
        title={title}
        defaultLanguage={defaultLang}
        viewMode
      />
    </span>
  );
}
