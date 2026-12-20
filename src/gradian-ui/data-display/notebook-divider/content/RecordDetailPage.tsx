'use client';

import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import type { RecordNode } from '../types/notebook.types';
import { normalizeRelationField } from '../utils/normalizeParameterItems';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';

interface RecordDetailPageProps {
  record: RecordNode | null | undefined;
  locale: string;
  visible?: boolean;
  onBack: () => void;
  onNavigateApp?: () => void;
  variant?: 'panel' | 'page';
}

export function RecordDetailPage({
  record,
  locale,
  visible = true,
  onBack,
  onNavigateApp,
  variant = 'panel',
}: RecordDetailPageProps) {
  if (!visible || !record) {
    if (variant === 'page' && visible) {
      return (
        <p className="text-xs text-muted-foreground">Select a record to view details.</p>
      );
    }
    return null;
  }
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const status = normalizeRelationField(record.status)[0];
  const type = normalizeRelationField(record.entityType)[0];
  const category = normalizeRelationField(record.entityCategory)[0];

  const shell =
    variant === 'page'
      ? 'h-full'
      : 'absolute inset-3 overflow-auto rounded-xl border border-border bg-card p-5 shadow-xl';

  return (
    <div className={shell} dir={dir}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          Back to records
        </button>
        {onNavigateApp ? (
          <button
            type="button"
            onClick={onNavigateApp}
            className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Open in app
          </button>
        ) : null}
      </div>
      <h2 className="mb-1 text-base font-bold text-foreground">
        {resolveLocalizedText(record.title, locale)}
      </h2>
      {record.businessId != null ? (
        <p className="mb-2 text-xs text-muted-foreground">#{record.businessId}</p>
      ) : null}
      <dl className="grid gap-1.5 text-xs text-foreground/90">
        {status ? (
          <div className="flex items-center gap-2">
            <dt className="font-medium">Status</dt>
            <dd className="inline-flex items-center gap-1">
              {status.icon ? (
                <IconRenderer iconName={status.icon} className="h-3.5 w-3.5" />
              ) : null}
              {resolveLocalizedText(status.label, locale)}
            </dd>
          </div>
        ) : null}
        {type ? (
          <div>
            <dt className="inline font-medium">Type: </dt>
            <dd className="inline">{resolveLocalizedText(type.label, locale)}</dd>
          </div>
        ) : null}
        {category ? (
          <div>
            <dt className="inline font-medium">Category: </dt>
            <dd className="inline">
              {resolveLocalizedText(category.label, locale)}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="inline font-medium">ID: </dt>
          <dd className="inline font-mono text-xs text-muted-foreground">{record.id}</dd>
        </div>
      </dl>
    </div>
  );
}
