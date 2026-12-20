'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FormField, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getFieldsByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import {
  getDefaultLanguage,
  getT,
  resolveDisplayLabel,
  resolveSchemaFieldLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';
import { getPrimaryDisplayString } from '@/gradian-ui/data-display/utils/value-display';

export type UrlRoleEntry = {
  field: FormField;
  href: string;
  label: string;
};

/** Normalize a stored URL/path into an openable href, or null when empty/invalid. */
export function normalizeUrlRoleHref(raw: unknown): string | null {
  const primary = getPrimaryDisplayString(raw);
  const text =
    (typeof primary === 'string' && primary.trim()) ||
    (typeof raw === 'string' && raw.trim()) ||
    '';
  if (!text) return null;

  if (text.startsWith('//')) {
    return `https:${text}`;
  }
  if (text.startsWith('/')) {
    if (typeof window !== 'undefined' && window.location?.origin) {
      try {
        return new URL(text, window.location.origin).href;
      } catch {
        return text;
      }
    }
    return text;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) {
    return text;
  }
  return `https://${text}`;
}

export function resolveUrlRoleButtonLabel(
  field: Pick<FormField, 'label' | 'name' | 'validation'> | null | undefined,
  language: string,
  defaultLang: string = getDefaultLanguage(),
): string {
  const validationLabel =
    field?.validation &&
    typeof (field.validation as { label?: unknown }).label === 'string'
      ? String((field.validation as { label?: string }).label).trim()
      : '';
  if (validationLabel) return validationLabel;

  const fieldLabel = resolveSchemaFieldLabel(field as FormField, language, defaultLang)?.trim();
  if (fieldLabel) return fieldLabel;

  return getT(TRANSLATION_KEYS.ACTION_OPEN_URL, language, defaultLang);
}

export function getUrlRoleEntries(
  schema: FormSchema | null | undefined,
  data: Record<string, unknown> | null | undefined,
  language: string,
  defaultLang: string = getDefaultLanguage(),
): UrlRoleEntry[] {
  if (!schema || !data) return [];
  const fields = getFieldsByRole(schema, 'url');
  const entries: UrlRoleEntry[] = [];

  for (const field of fields) {
    const href = normalizeUrlRoleHref(data[field.name]);
    if (!href) continue;
    entries.push({
      field,
      href,
      label: resolveUrlRoleButtonLabel(field, language, defaultLang),
    });
  }
  return entries;
}

export type UrlRoleButtonsProps = {
  schema?: FormSchema | null;
  data?: Record<string, unknown> | null;
  language?: string;
  defaultLang?: string;
  /** Visual size for card/hierarchy/table surfaces. */
  size?: 'sm' | 'xs';
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  className?: string;
  buttonClassName?: string;
  /** When true, only render the icon (aria-label still set). */
  iconOnly?: boolean;
};

/**
 * Renders Open URL buttons for every schema field with role `url` that has a value.
 * Stops click/mousedown propagation so card/hierarchy row navigation is not triggered.
 */
export function UrlRoleButtons({
  schema,
  data,
  language,
  defaultLang = getDefaultLanguage(),
  size = 'sm',
  variant = 'outline',
  className,
  buttonClassName,
  iconOnly = false,
}: UrlRoleButtonsProps) {
  const lang = language || getDefaultLanguage();
  const entries = getUrlRoleEntries(schema, data, lang, defaultLang);
  if (entries.length === 0) return null;

  const buttonSizeClass =
    size === 'xs' ? 'h-7 gap-1 px-2 text-[11px]' : 'h-8 gap-1.5 px-2.5 text-xs';

  return (
    <div
      className={cn('inline-flex flex-wrap items-center gap-1.5', className)}
      data-inhibit-dynamic-card-view
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {entries.map(({ field, href, label }) => (
        <Button
          key={field.id || field.name}
          asChild
          variant={variant}
          size="sm"
          className={cn('shrink-0 shadow-sm', buttonSizeClass, buttonClassName)}
        >
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title={label}
            aria-label={label}
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className={cn(size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5')} aria-hidden />
            {!iconOnly ? <span className="max-w-[10rem] truncate">{label}</span> : null}
          </a>
        </Button>
      ))}
    </div>
  );
}

/** Single-field URL button used by table/detail formatters. */
export function UrlRoleFieldButton({
  field,
  value,
  language,
  defaultLang = getDefaultLanguage(),
  size = 'sm',
  variant = 'outline',
  className,
}: {
  field?: FormField | null;
  value: unknown;
  language?: string;
  defaultLang?: string;
  size?: 'sm' | 'xs';
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  className?: string;
}) {
  const lang = language || getDefaultLanguage();
  const href = normalizeUrlRoleHref(value);
  if (!href) {
    const empty = resolveDisplayLabel(value, lang, defaultLang);
    return empty ? <span dir="auto">{empty}</span> : <span>—</span>;
  }
  const label = resolveUrlRoleButtonLabel(field ?? undefined, lang, defaultLang);
  const buttonSizeClass =
    size === 'xs' ? 'h-7 gap-1 px-2 text-[11px]' : 'h-8 gap-1.5 px-2.5 text-xs';

  return (
    <span
      className="inline-flex"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <Button
        asChild
        variant={variant}
        size="sm"
        className={cn('shrink-0 shadow-sm', buttonSizeClass, className)}
      >
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={href}
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          <span className="max-w-[12rem] truncate">{label}</span>
        </a>
      </Button>
    </span>
  );
}
