'use client';

import React, { useEffect, useState } from 'react';
import { normalizeLetterTemplateUsageValue } from '@/gradian-ui/letter-template/utils/letter-template-utils';
import { fetchLetterTemplate } from '@/gradian-ui/letter-template/utils/letter-template-api';
import { cn } from '@/gradian-ui/shared/utils';

/** Template names per `${id}|${language}`; shared by every row of the same table. */
const templateNameCache = new Map<string, Promise<string>>();

function loadTemplateName(templateId: string, language: string): Promise<string> {
  const key = `${templateId}|${language}`;
  const hit = templateNameCache.get(key);
  if (hit) return hit;
  const pending = fetchLetterTemplate(templateId, { language })
    .then((record) => record?.name?.trim() ?? '')
    .catch(() => '');
  templateNameCache.set(key, pending);
  // Do not keep failures/misses so a later render can retry.
  void pending.then((name) => {
    if (!name) templateNameCache.delete(key);
  });
  return pending;
}

export interface LetterTemplateTableCellProps {
  /** Raw field value: `{ templateId, keyValues }`, `[{ id }]` or a bare template id. */
  value: unknown;
  language: string;
  className?: string;
  emptyClassName?: string;
}

/**
 * Table cell for letter-template fields: shows only the template's label, as plain text
 * (no badge, no link, no click handler, no letter content).
 */
export function LetterTemplateTableCell({
  value,
  language,
  className,
  emptyClassName,
}: LetterTemplateTableCellProps) {
  const templateId = normalizeLetterTemplateUsageValue(value)?.templateId ?? '';
  const [loaded, setLoaded] = useState<{ key: string; name: string } | null>(null);
  const key = `${templateId}|${language}`;

  useEffect(() => {
    if (!templateId) return;
    let cancelled = false;
    void loadTemplateName(templateId, language).then((name) => {
      if (!cancelled) setLoaded({ key, name });
    });
    return () => {
      cancelled = true;
    };
  }, [templateId, language, key]);

  const name = loaded?.key === key ? loaded.name : '';
  if (!templateId || (loaded?.key === key && !name)) {
    return (
      <span className={cn(emptyClassName)} dir="ltr">
        —
      </span>
    );
  }
  return (
    <span className={cn('min-w-0 truncate', className)} dir="auto" title={name || undefined}>
      {name || '…'}
    </span>
  );
}
