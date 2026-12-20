'use client';

import React from 'react';
import { Check, X, CheckSquare, Square } from 'lucide-react';
import { formatNumber } from '@/gradian-ui/shared/utils';
import { getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { cn } from '@/lib/utils';
import { ClickableDataImageThumbnail } from '@/gradian-ui/form-builder/form-elements/components/ImageViewerDialog';
import {
  TABLE_CELL_FONT_SIZE,
  TABLE_CELL_EMPTY_INLINE_CLASSES,
  TABLE_CELL_LIST_CLASSES,
  TABLE_CELL_MONO_CLASSES,
  TABLE_CELL_VALUE_INLINE_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';
import { renderSliderValueProgress } from '@/gradian-ui/data-display/table/utils/slider-value-display';
import { resolveFieldImageSrc } from '@/gradian-ui/shared/utils/field-image-src';

export type TablePrimitiveDisplayLang = {
  lang: string;
  defaultLang: string;
};

export function isDataImageUrlString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().startsWith('data:image/');
}

/** True when value resolves to a displayable image src (data URL, http(s), blob, relative). */
export function isRenderableFieldImage(value: unknown): boolean {
  return Boolean(resolveFieldImageSrc(value));
}

/** Renders an inline thumbnail for image field values; click opens {@link ImageViewerDialog}. */
export function renderDataImageUrlThumbnail(
  value: string | unknown,
  opts?: { className?: string; imgClassName?: string; dialogTitle?: string }
): React.ReactNode {
  const src =
    typeof value === 'string' ? value.trim() : resolveFieldImageSrc(value);
  if (!src) return null;
  return (
    <ClickableDataImageThumbnail
      src={src}
      opts={{
        className: opts?.className,
        imgClassName: opts?.imgClassName,
        dialogTitle: opts?.dialogTitle ?? 'Image',
      }}
    />
  );
}

export function getListItemDisplayLabel(item: unknown): string {
  if (item === null || item === undefined) return '';
  if (typeof item === 'string') return item;
  if (typeof item === 'object' && !Array.isArray(item)) {
    const o = item as Record<string, unknown>;
    const raw =
      o.content ??
      o.text ??
      o.label ??
      o.name ??
      o.title ??
      o.value ??
      (o.id != null ? String(o.id) : '');
    return typeof raw === 'string' ? raw : String(raw ?? '');
  }
  return String(item);
}

/** Plain text for a list / checklist row (translation-aware when `label` is a translation array). */
export function getTableListItemDisplayText(item: unknown, lang: string, defaultLang: string): string {
  if (item === null || item === undefined) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
    const o = item as Record<string, unknown>;
    const fromLabel = resolveDisplayLabel(o.label, lang, defaultLang);
    if (fromLabel && String(fromLabel).trim()) return String(fromLabel).trim();
  }
  return getListItemDisplayLabel(item).trim();
}

export function getChecklistItemDone(item: unknown): boolean {
  return typeof item === 'object' && item !== null
    ? (item as { isCompleted?: boolean; completed?: boolean }).isCompleted === true ||
      (item as { completed?: boolean }).completed === true
    : false;
}

export type RenderChecklistTableListOpts = TablePrimitiveDisplayLang & {
  ulClassName?: string;
  iconSize?: 'sm' | 'md';
};

/**
 * Table/card checklist: done icon + label per row (used by `field-formatters` checklist component).
 */
export function renderChecklistTableValueList(items: unknown[], opts: RenderChecklistTableListOpts): React.ReactNode {
  const { lang, defaultLang, ulClassName, iconSize = 'md' } = opts;
  return (
    <ul
      className={cn(
        'list-none space-y-1 pl-0 w-full min-w-56',
        TABLE_CELL_LIST_CLASSES,
        ulClassName
      )}
      dir="auto"
    >
      {items.map((item, index) => {
        const text = getTableListItemDisplayText(item, lang, defaultLang);
        const isDone = getChecklistItemDone(item);
        if (!text && !isDone) return null;
        return (
          <li key={(item as { id?: string })?.id ?? index} className="flex items-center gap-2 wrap-break-word overflow-wrap-anywhere">
            <span className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden>
              {renderChecklistDoneIcon(isDone, iconSize)}
            </span>
            <span className={cn('w-full block', TABLE_CELL_FONT_SIZE, isDone && 'line-through text-slate-500 dark:text-slate-400')} dir="auto">
              {text || '—'}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function resolveMaybeTranslatedLabel(value: unknown, lang: string, defaultLang: string): string {
  return getTableListItemDisplayText(value, lang, defaultLang);
}

/**
 * Single-field table/card primitive visuals by `componentType` (key-value row value cell).
 */
export function renderTablePrimitiveValue(
  componentType: string | undefined,
  value: unknown,
  opts?: TablePrimitiveDisplayLang & {
    className?: string;
    field?: Record<string, unknown>;
    row?: Record<string, unknown>;
    schema?: unknown;
    sliderDensity?: 'table' | 'card';
  }
): React.ReactNode {
  const ct = (componentType || 'text').toLowerCase();
  const lang = opts?.lang ?? getDefaultLanguage();
  const defaultLang = opts?.defaultLang ?? getDefaultLanguage();

  if (ct === 'switch' || ct === 'checkbox') {
    const isChecked =
      value === true ||
      value === 'true' ||
      value === 1 ||
      value === '1' ||
      value === 'checked' ||
      value === 'on';
    return (
      <span className={cn('inline-flex items-center', opts?.className)}>
        {isChecked ? (
          <Check className="h-4 w-4 text-green-600 dark:text-green-400" aria-hidden />
        ) : (
          <X className="h-4 w-4 text-pink-600 dark:text-pink-400" aria-hidden />
        )}
      </span>
    );
  }

  if (ct === 'slider') {
    return renderSliderValueProgress(opts?.field, value, {
      className: opts?.className,
      density: opts?.sliderDensity ?? 'table',
      row: opts?.row,
      schema: opts?.schema,
    });
  }

  if (ct === 'number') {
    if (value === null || value === undefined || value === '') {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    const n = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(n)) {
      return (
        <span className={cn('wrap-break-word', TABLE_CELL_FONT_SIZE, opts?.className)} dir="auto">
          {String(value)}
        </span>
      );
    }
    return (
      <span className={cn(TABLE_CELL_FONT_SIZE, opts?.className)} dir="auto">
        {formatNumber(n)}
      </span>
    );
  }

  if (ct === 'list' || ct === 'list-input' || ct === 'listinput') {
    const items = Array.isArray(value) ? value : value != null ? [value] : [];
    if (items.length === 0) return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    return (
      <ul className={cn('list-disc list-inside space-y-0.5 text-start min-w-0', TABLE_CELL_FONT_SIZE, TABLE_CELL_VALUE_INLINE_CLASSES, opts?.className)}>
        {items.map((item, idx) => {
          const s = resolveMaybeTranslatedLabel(item, lang, defaultLang);
          if (!s) return null;
          return (
            <li key={(item as { id?: string })?.id ?? idx} className="wrap-break-word overflow-wrap-anywhere" dir="auto">
              {s}
            </li>
          );
        })}
      </ul>
    );
  }

  if (
    ct === 'signature-pad' ||
    ct === 'signaturepad' ||
    ct === 'file' ||
    ct === 'file-input' ||
    ct === 'image' ||
    ct === 'image-input' ||
    ct === 'image-viewer' ||
    ct === 'imageviewer'
  ) {
    const thumb = renderDataImageUrlThumbnail(value, {
      className: opts?.className,
      imgClassName: 'max-h-12',
    });
    if (thumb) return thumb;
    return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
  }

  if (typeof value === 'boolean') {
    return renderTablePrimitiveValue('switch', value, opts);
  }

  if (Array.isArray(value)) {
    return renderTablePrimitiveValue('list', value, opts);
  }

  if (value !== null && typeof value === 'object') {
    const text =
      resolveDisplayLabel((value as { label?: unknown }).label ?? (value as { name?: unknown }).name, lang, defaultLang) ||
      getListItemDisplayLabel(value);
    if (text) {
      return (
        <span className={cn('wrap-break-word', TABLE_CELL_FONT_SIZE, opts?.className)} dir="auto">
          {text}
        </span>
      );
    }
    try {
      return (
        <span className={cn(TABLE_CELL_MONO_CLASSES, 'wrap-break-word', opts?.className)} dir="auto">
          {JSON.stringify(value)}
        </span>
      );
    } catch {
      return <span dir="auto">—</span>;
    }
  }

  if (isDataImageUrlString(value)) {
    return renderDataImageUrlThumbnail(value, { className: opts?.className });
  }

  return (
    <span className={cn('wrap-break-word', TABLE_CELL_FONT_SIZE, TABLE_CELL_VALUE_INLINE_CLASSES, opts?.className)} dir="auto">
      {value === null || value === undefined ? '—' : String(value)}
    </span>
  );
}

/** Prefix icon for legacy checklist-style list items (matches card checklist visuals). */
export function renderChecklistDoneIcon(done: boolean, size: 'sm' | 'md' = 'md'): React.ReactNode {
  const cls = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return done ? (
    <CheckSquare className={cn('shrink-0 text-green-600 dark:text-green-300', cls)} aria-hidden />
  ) : (
    <Square className={cn('shrink-0 text-slate-400 dark:text-slate-400', cls)} aria-hidden />
  );
}
