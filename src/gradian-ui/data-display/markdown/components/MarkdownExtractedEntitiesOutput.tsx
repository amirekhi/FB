'use client';

import React, { useMemo } from 'react';

import { cn } from '@/lib/utils';

import type { ExtractedEntity } from '../types/entities';
import {
  formatEntityTypeLabel,
  getEntityTypeColor,
  getUniqueEntityTypes,
} from '../utils/entity-type-colors';
import { MarkdownExtractedEntitiesText } from './MarkdownExtractedEntitiesText';

export interface MarkdownExtractedEntitiesOutputProps {
  source: string;
  entities: ExtractedEntity[];
  className?: string;
  maxHeight?: string;
}

function EntityTypeLegend({ types }: { types: string[] }) {
  if (types.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {types.map((type) => {
        const colors = getEntityTypeColor(type);
        return (
          <span
            key={type}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide',
              colors.border,
              colors.surface,
              'text-slate-800 dark:text-slate-100',
            )}
          >
            <span className={cn('h-2 w-2 rounded-full', colors.pill)} aria-hidden />
            {formatEntityTypeLabel(type)}
          </span>
        );
      })}
    </div>
  );
}

/**
 * GLiNER-style annotated source view: legend + inline highlighted entities
 * (similar to https://huggingface.co/spaces/urchade/gliner_multiv2.1).
 */
export function MarkdownExtractedEntitiesOutput({
  source,
  entities,
  className,
  maxHeight = 'min(70vh, 640px)',
}: MarkdownExtractedEntitiesOutputProps) {
  const types = useMemo(() => getUniqueEntityTypes(entities), [entities]);

  return (
    <div className={cn('space-y-3 min-w-0', className)}>
      <EntityTypeLegend types={types} />
      <div
        className={cn(
          'rounded-lg border border-slate-200 dark:border-slate-700',
          'bg-slate-50 dark:bg-slate-950/40 p-4 overflow-auto',
        )}
        style={{ maxHeight }}
      >
        <MarkdownExtractedEntitiesText source={source} entities={entities} />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {entities.length} entities · highlights aligned to extracted labels in the source text
      </p>
    </div>
  );
}

MarkdownExtractedEntitiesOutput.displayName = 'MarkdownExtractedEntitiesOutput';
