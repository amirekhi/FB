'use client';

import React from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { coerceIndicatorNumber } from '../../utils/yaml-front-matter-template.utils';
import {
  resolveYamlFrontMatterBadgeVariant,
  resolveYamlFrontMatterIndicatorClasses,
} from '../../utils/yaml-front-matter-color.tokens';
import type { ResolvedYamlFrontMatterField } from '../../utils/yaml-front-matter-template.types';

export function YamlFrontMatterBadgeField({ field }: { field: ResolvedYamlFrontMatterField }) {
  const { template, displayValue } = field;
  const variant = resolveYamlFrontMatterBadgeVariant(template.color, displayValue);

  return (
    <Badge
      variant={variant}
      className={cn(template.format === 'mono' && 'font-mono text-[0.65rem]')}
    >
      {displayValue}
    </Badge>
  );
}

export function YamlFrontMatterIndicatorField({ field }: { field: ResolvedYamlFrontMatterField }) {
  const { template, displayValue, label } = field;
  const toneClass = resolveYamlFrontMatterIndicatorClasses(template.color);

  const numericValue =
    template.format === 'duration'
      ? displayValue
      : coerceIndicatorNumber(field.rawValue);

  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2.5 ring-1',
        toneClass,
      )}
    >
      {template.icon ? (
        <IconRenderer iconName={template.icon} className="h-4 w-4 shrink-0 opacity-80" />
      ) : null}
      <div className="min-w-0">
        <div className="text-lg font-semibold leading-none tabular-nums">{numericValue}</div>
        <div className="mt-1 text-[0.65rem] font-medium uppercase tracking-wide opacity-80">
          {label}
        </div>
      </div>
    </div>
  );
}

export function YamlFrontMatterTextField({ field }: { field: ResolvedYamlFrontMatterField }) {
  const { template, displayValue, label } = field;
  const mono = template.format === 'mono';

  return (
    <div className="grid gap-1 sm:grid-cols-[minmax(7rem,9rem)_1fr] sm:items-start sm:gap-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd
        className={cn(
          'min-w-0 text-sm text-slate-800 dark:text-slate-200 wrap-break-word overflow-wrap-anywhere',
          mono && 'font-mono text-[0.8rem]',
        )}
      >
        <span className={cn('inline-flex items-start gap-1.5', mono && 'items-center')}>
          {template.icon ? (
            <IconRenderer
              iconName={template.icon}
              className={cn(
                'h-3.5 w-3.5 shrink-0 text-slate-400',
                !mono && 'mt-0.5',
              )}
            />
          ) : null}
          {displayValue}
        </span>
      </dd>
    </div>
  );
}

export function YamlFrontMatterUrlField({ field }: { field: ResolvedYamlFrontMatterField }) {
  const { template, rawValue, label } = field;
  const href = typeof rawValue === 'string' ? rawValue : '';

  if (!href) return null;

  return (
    <div className="grid gap-1 sm:grid-cols-[minmax(7rem,9rem)_1fr] sm:items-start sm:gap-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="min-w-0 text-sm">
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 font-medium text-violet-600 hover:underline dark:text-violet-400"
        >
          {template.linkLabel ?? displayValueFromUrl(href)}
          {template.icon ? (
            <IconRenderer iconName={template.icon} className="h-3.5 w-3.5 shrink-0" />
          ) : null}
        </Link>
      </dd>
    </div>
  );
}

function displayValueFromUrl(href: string): string {
  try {
    return new URL(href, 'http://local').pathname;
  } catch {
    return href;
  }
}

export function YamlFrontMatterFieldRenderer({
  field,
}: {
  field: ResolvedYamlFrontMatterField;
}) {
  const { template, isEmpty } = field;
  if (template.hideWhenEmpty && isEmpty) {
    return null;
  }

  switch (template.component) {
    case 'badge':
      return <YamlFrontMatterBadgeField field={field} />;
    case 'indicator':
      return <YamlFrontMatterIndicatorField field={field} />;
    case 'url':
      return <YamlFrontMatterUrlField field={field} />;
    case 'text':
    default:
      return <YamlFrontMatterTextField field={field} />;
  }
}

YamlFrontMatterFieldRenderer.displayName = 'YamlFrontMatterFieldRenderer';
