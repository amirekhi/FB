'use client';

import type { ReactNode } from 'react';
import { resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

function escapeRegex(value: string): string {
  return value.replace(REGEX_SPECIALS, '\\$&');
}

export function highlightText(text: unknown, query?: string): ReactNode {
  const source = typeof text === 'string' ? text : resolveDisplayLabel(text);
  const q = (query ?? '').trim();
  if (!q) return source;

  const pattern = new RegExp(`(${escapeRegex(q)})`, 'ig');
  const parts = source.split(pattern);
  const lowerQ = q.toLowerCase();

  return parts.map((part, idx) =>
    part.toLowerCase() === lowerQ ? (
      <mark
        key={`${part}-${idx}`}
        className="rounded-sm bg-amber-200/80 px-0.5 text-inherit dark:bg-amber-500/35"
      >
        {part}
      </mark>
    ) : (
      <span key={`${part}-${idx}`}>{part}</span>
    ),
  );
}
