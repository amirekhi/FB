/**
 * Allowlist sanitizer for inline `style` attributes in markdown HTML.
 * Blocks executable CSS vectors while keeping layout/color styles used by
 * benchmark tables, duration bars, and badges.
 */

import type { CSSProperties } from 'react';

const ALLOWED_STYLE_PROPERTIES = new Set([
  'display',
  'flex',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'align-items',
  'align-self',
  'justify-content',
  'justify-items',
  'justify-self',
  'gap',
  'row-gap',
  'column-gap',
  'grid',
  'grid-template-columns',
  'grid-template-rows',
  'grid-column',
  'grid-row',
  'place-items',
  'place-content',
  'width',
  'height',
  'min-width',
  'max-width',
  'min-height',
  'max-height',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'margin-inline',
  'margin-inline-start',
  'margin-inline-end',
  'margin-block',
  'margin-block-start',
  'margin-block-end',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'padding-inline',
  'padding-inline-start',
  'padding-inline-end',
  'padding-block',
  'padding-block-start',
  'padding-block-end',
  'background',
  'background-color',
  'background-size',
  'background-repeat',
  'background-position',
  'color',
  'opacity',
  'border',
  'border-width',
  'border-style',
  'border-color',
  'border-radius',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'border-collapse',
  'border-spacing',
  'box-sizing',
  'box-shadow',
  'font',
  'font-size',
  'font-weight',
  'font-family',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-decoration',
  'text-transform',
  'white-space',
  'word-break',
  'overflow-wrap',
  'overflow',
  'overflow-x',
  'overflow-y',
  'vertical-align',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'inset',
  'inset-inline',
  'inset-block',
  'z-index',
  'table-layout',
  'caption-side',
  'list-style',
  'list-style-type',
  'object-fit',
  'object-position',
  'direction',
  'unicode-bidi',
]);

const ALLOWED_POSITION_VALUES = new Set(['static', 'relative', 'sticky']);

const DANGEROUS_VALUE_PATTERN =
  /expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding\s*:|behavior\s*:|@import\b|url\s*\(\s*['"]?\s*(?:javascript|data|vbscript)/i;

function toKebabCase(property: string): string {
  return property
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase();
}

function isSafeStyleValue(property: string, value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || DANGEROUS_VALUE_PATTERN.test(trimmed)) {
    return false;
  }
  if (property === 'position' && !ALLOWED_POSITION_VALUES.has(trimmed.toLowerCase())) {
    return false;
  }
  // Disallow external/resource urls in any property (background, etc.)
  if (/\burl\s*\(/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Sanitize a CSS declaration string (`color: red; width: 40%`).
 * Returns an empty string when nothing safe remains.
 */
export function sanitizeInlineStyleString(style: string): string {
  if (!style || typeof style !== 'string') {
    return '';
  }

  const declarations: string[] = [];
  for (const chunk of style.split(';')) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const property = toKebabCase(trimmed.slice(0, colon));
    const value = trimmed.slice(colon + 1).trim();
    if (!ALLOWED_STYLE_PROPERTIES.has(property)) continue;
    if (!isSafeStyleValue(property, value)) continue;
    declarations.push(`${property}: ${value}`);
  }
  return declarations.join('; ');
}

function camelToKebab(property: string): string {
  return toKebabCase(property);
}

function kebabToCamel(property: string): string {
  return property.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

/**
 * Sanitize a React `style` object or CSS string. Returns undefined when empty.
 */
export function sanitizeReactStyle(
  style: CSSProperties | string | null | undefined,
): CSSProperties | undefined {
  if (style == null) return undefined;

  if (typeof style === 'string') {
    const sanitized = sanitizeInlineStyleString(style);
    if (!sanitized) return undefined;
    const out: Record<string, string> = {};
    for (const chunk of sanitized.split(';')) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;
      const colon = trimmed.indexOf(':');
      if (colon <= 0) continue;
      const property = trimmed.slice(0, colon).trim();
      const value = trimmed.slice(colon + 1).trim();
      out[kebabToCamel(property)] = value;
    }
    return Object.keys(out).length > 0 ? (out as CSSProperties) : undefined;
  }

  if (typeof style !== 'object' || Array.isArray(style)) {
    return undefined;
  }

  const out: Record<string, string | number> = {};
  for (const [rawKey, rawValue] of Object.entries(style)) {
    if (rawValue == null || rawValue === '') continue;
    const property = camelToKebab(rawKey);
    if (!ALLOWED_STYLE_PROPERTIES.has(property)) continue;
    const value = String(rawValue);
    if (!isSafeStyleValue(property, value)) continue;
    out[rawKey] = typeof rawValue === 'number' ? rawValue : value;
  }
  return Object.keys(out).length > 0 ? (out as CSSProperties) : undefined;
}

/** True when a hast element tree carries any inline `style` property. */
export function hastNodeHasInlineStyle(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const n = node as {
    properties?: Record<string, unknown>;
    children?: unknown[];
  };
  if (n.properties && n.properties.style != null && n.properties.style !== '') {
    return true;
  }
  if (!Array.isArray(n.children)) return false;
  return n.children.some((child) => hastNodeHasInlineStyle(child));
}
