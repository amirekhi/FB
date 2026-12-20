'use client';

import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import type { RecordNode } from '../types/notebook.types';
import { normalizeRelationField } from '../utils/normalizeParameterItems';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import { resolveNotebookColor } from '../utils/notebookColors';

interface RecordCardProps {
  record: RecordNode;
  locale: string;
  onOpen: (record: RecordNode) => void;
  highlight?: boolean;
  /** Compact fits one card per notebook page side. */
  density?: 'comfortable' | 'compact';
}

function MetaChip({
  icon,
  label,
  value,
}: {
  icon?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-full bg-muted/80 px-2 py-1 text-[10px] text-muted-foreground">
      {icon ? <IconRenderer iconName={icon} className="h-3 w-3 shrink-0 opacity-70" /> : null}
      <span className="shrink-0 font-medium text-muted-foreground/80">{label}</span>
      <span className="truncate font-medium text-foreground">{value}</span>
    </div>
  );
}

export function RecordCard({
  record,
  locale,
  onOpen,
  highlight,
  density = 'comfortable',
}: RecordCardProps) {
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const title = resolveLocalizedText(record.title, locale);
  const status = normalizeRelationField(record.status)[0];
  const type = normalizeRelationField(record.entityType)[0];
  const category = normalizeRelationField(record.entityCategory)[0];
  const accent = resolveNotebookColor(
    status?.color || type?.color || category?.color,
    '#4f9a8f',
  );
  const compact = density === 'compact';

  return (
    <article
      dir={dir}
      className={`notebook-record-card group relative flex h-full flex-col overflow-hidden rounded-2xl border transition duration-200 hover:-translate-y-0.5 ${
        highlight
          ? 'border-teal-500 ring-2 ring-teal-500/30 dark:ring-teal-400/40'
          : ''
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 start-0 w-1.5"
        style={{ background: accent }}
      />

      <div className={`flex items-start justify-between gap-2 ${compact ? 'mb-2' : 'mb-3'} ps-1`}>
        {record.businessId != null ? (
          <span className="rounded-md bg-foreground px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-background">
            #{record.businessId}
          </span>
        ) : (
          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {record.id.slice(-6)}
          </span>
        )}
        {status ? (
          <span
            className="inline-flex max-w-[55%] items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm"
            style={{ background: resolveNotebookColor(status.color, '#10b981') }}
          >
            {status.icon ? (
              <IconRenderer iconName={status.icon} className="h-3 w-3 shrink-0" />
            ) : null}
            <span className="truncate">{resolveLocalizedText(status.label, locale)}</span>
          </span>
        ) : null}
      </div>

      <h3
        className={`ps-1 font-bold leading-snug tracking-tight text-foreground ${
          compact ? 'mb-1.5 text-sm' : 'mb-2 text-base'
        }`}
      >
        {title}
      </h3>

      <div className={`flex flex-wrap gap-1.5 ps-1 ${compact ? 'mb-3' : 'mb-4'}`}>
        {type ? (
          <MetaChip
            icon={type.icon}
            label={locale === 'fa' ? 'نوع' : 'Type'}
            value={resolveLocalizedText(type.label, locale)}
          />
        ) : null}
        {category ? (
          <MetaChip
            icon={category.icon}
            label={locale === 'fa' ? 'دسته' : 'Cat'}
            value={resolveLocalizedText(category.label, locale)}
          />
        ) : null}
        {record.createdAt ? (
          <MetaChip
            icon="Calendar"
            label={locale === 'fa' ? 'ایجاد' : 'Created'}
            value={new Date(record.createdAt).toLocaleDateString(locale)}
          />
        ) : null}
        {record.updatedAt ? (
          <MetaChip
            icon="RefreshCw"
            label={locale === 'fa' ? 'به‌روز' : 'Updated'}
            value={new Date(record.updatedAt).toLocaleDateString(locale)}
          />
        ) : null}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-border ps-1 pt-3">
        <span className="truncate font-mono text-[9px] text-muted-foreground">{record.id}</span>
        <button
          type="button"
          onClick={() => onOpen(record)}
          className="shrink-0 rounded-full bg-foreground px-3 py-1.5 text-[11px] font-semibold text-background transition hover:bg-teal-700 dark:hover:bg-teal-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {locale === 'fa' ? 'باز کردن' : 'Open'}
        </button>
      </div>
    </article>
  );
}
