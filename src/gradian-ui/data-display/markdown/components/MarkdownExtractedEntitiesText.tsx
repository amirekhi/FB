'use client';

import React, { useMemo } from 'react';

import { cn } from '@/lib/utils';

import type { ExtractedEntity } from '../types/entities';
import { buildEntityTextSegments } from '../utils/build-entity-text-segments';
import { formatEntityTypeLabel, getEntityTypeColor } from '../utils/entity-type-colors';

export interface MarkdownExtractedEntitiesTextProps {
  source: string;
  entities: ExtractedEntity[];
  className?: string;
  /** Show confidence in entity title tooltip */
  showConfidence?: boolean;
}

function EntityInlineSpan({
  entity,
  showConfidence,
}: {
  entity: ExtractedEntity;
  showConfidence?: boolean;
}) {
  const colors = getEntityTypeColor(entity.type);
  const typeLabel = formatEntityTypeLabel(entity.type);
  const title = showConfidence
    ? `${typeLabel} · ${(entity.confidence * 100).toFixed(0)}% confidence`
    : typeLabel;

  return (
    <span
      className={cn(
        'inline-flex max-w-full align-baseline rounded-sm border overflow-hidden',
        'text-[0.8125rem] leading-snug mx-0.5 my-0.5',
        colors.border,
      )}
      title={title}
    >
      <span
        className={cn(
          'px-1 py-px font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words',
          colors.surface,
        )}
      >
        {entity.label}
      </span>
      <span
        className={cn(
          'px-1.5 py-px text-[0.65rem] font-bold tracking-wide uppercase shrink-0',
          colors.pill,
          colors.pillText,
        )}
      >
        {typeLabel}
      </span>
    </span>
  );
}

export function MarkdownExtractedEntitiesText({
  source,
  entities,
  className,
  showConfidence = true,
}: MarkdownExtractedEntitiesTextProps) {
  const segments = useMemo(
    () => buildEntityTextSegments(source, entities),
    [source, entities],
  );

  if (!source.trim()) {
    return (
      <p className={cn('text-sm text-slate-500 dark:text-slate-400', className)}>
        No source text to display.
      </p>
    );
  }

  return (
    <div
      className={cn(
        'text-sm leading-relaxed text-slate-800 dark:text-slate-200',
        'whitespace-pre-wrap break-words font-sans',
        className,
      )}
      dir="auto"
    >
      {segments.map((segment) =>
        segment.kind === 'text' ? (
          <span key={segment.key} className="text-inherit">
            {segment.text}
          </span>
        ) : (
          <EntityInlineSpan
            key={segment.key}
            entity={segment.entity}
            showConfidence={showConfidence}
          />
        ),
      )}
    </div>
  );
}

MarkdownExtractedEntitiesText.displayName = 'MarkdownExtractedEntitiesText';
