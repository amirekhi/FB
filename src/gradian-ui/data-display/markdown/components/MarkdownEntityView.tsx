'use client';

import React, { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

import type { ExtractedEntity } from '../types/entities';
import { MarkdownExtractedEntitiesOutput } from './MarkdownExtractedEntitiesOutput';
import { MarkdownEntityExtractSkeleton } from './MarkdownEntityExtractSkeleton';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface MarkdownEntityViewProps {
  source: string;
  entities: ExtractedEntity[];
  isExtracting?: boolean;
  className?: string;
}

export function MarkdownEntityView({
  source,
  entities,
  isExtracting = false,
  className,
}: MarkdownEntityViewProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const [panel, setPanel] = useState<'text' | 'table' | 'json'>('text');

  const json = useMemo(() => JSON.stringify(entities, null, 2), [entities]);

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entities) {
      counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
    }
    return counts;
  }, [entities]);

  if (isExtracting) {
    return <MarkdownEntityExtractSkeleton className={className} />;
  }

  if (entities.length === 0) {
    return (
      <div
        className={cn(
          'rounded-lg border border-dashed border-slate-300 dark:border-slate-600 p-8 text-center text-sm text-slate-500 dark:text-slate-400',
          className,
        )}
      >
        Set entity types above and click Extract to run GLiNER on this document.
      </div>
    );
  }

  return (
    <div className={cn('space-y-4 min-w-0', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {Array.from(typeCounts.entries()).map(([type, count]) => (
            <Badge key={type} variant="secondary" className="text-xs capitalize">
              {type} ({count})
            </Badge>
          ))}
        </div>
        <ToggleGroup
          type="single"
          value={panel}
          onValueChange={(v) => {
            if (v === 'text' || v === 'table' || v === 'json') setPanel(v);
          }}
          className="inline-flex border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 p-0.5"
        >
          <ToggleGroupItem value="text" className="text-xs px-3 h-8">
            Text
          </ToggleGroupItem>
          <ToggleGroupItem value="table" className="text-xs px-3 h-8">
            Table
          </ToggleGroupItem>
          <ToggleGroupItem value="json" className="text-xs px-3 h-8">
            JSON
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {panel === 'text' ? (
        <MarkdownExtractedEntitiesOutput source={source} entities={entities} />
      ) : panel === 'json' ? (
        <CodeViewer
          code={json}
          programmingLanguage="json"
          title={getT(TRANSLATION_KEYS.MARKDOWN_ENTITIES_TITLE, language, defaultLang)}
        />
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-auto max-h-[min(70vh,600px)]">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/50 sticky top-0">
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="text-start px-3 py-2 font-medium w-[100px]">Type</th>
                <th className="text-start px-3 py-2 font-medium">Label</th>
                <th className="text-end px-3 py-2 font-medium w-[90px]">Confidence</th>
                <th className="text-end px-3 py-2 font-medium w-[70px]">Page</th>
                <th className="text-start px-3 py-2 font-medium w-[140px]">Heading</th>
              </tr>
            </thead>
            <tbody>
              {entities.map((entity) => (
                <tr
                  key={entity.id}
                  className="border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <td className="px-3 py-2 capitalize text-xs font-medium">{entity.type}</td>
                  <td className="px-3 py-2">{entity.label}</td>
                  <td className="px-3 py-2 text-end text-xs tabular-nums">
                    {(entity.confidence * 100).toFixed(0)}%
                  </td>
                  <td className="px-3 py-2 text-end text-xs tabular-nums">
                    {entity.page ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                    {entity.headingId ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

MarkdownEntityView.displayName = 'MarkdownEntityView';
