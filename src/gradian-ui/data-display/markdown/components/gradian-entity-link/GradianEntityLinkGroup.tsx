'use client';

import React from 'react';
import { Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GradianEntityLinkBadge } from './GradianEntityLinkBadge';
import type { GradianEntityLabelEntry } from '../../utils/gradian-entity-link/gradian-entity-link.util';
import { entityLabelKey } from '../../utils/gradian-entity-link/gradian-entity-link.util';

export interface GradianEntityLinkGroupProps {
  schemaId: string;
  entityIds: string[];
  labels: Map<string, GradianEntityLabelEntry>;
  onRetry?: () => void;
  className?: string;
  /** Show schema header chip (default true). */
  showHeader?: boolean;
}

export function GradianEntityLinkGroup({
  schemaId,
  entityIds,
  labels,
  onRetry,
  className,
  showHeader = true,
}: GradianEntityLinkGroupProps) {
  if (entityIds.length === 0) return null;

  const header =
    labels.get(entityLabelKey(schemaId, entityIds[0]!))?.schemaSingular || schemaId;

  return (
    <span
      className={cn(
        'my-2 inline-flex max-w-full flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2 align-middle dark:border-slate-700/70 dark:bg-slate-900/40',
        'print:my-1 print:rounded-none print:border-0 print:bg-transparent print:p-0',
        className,
      )}
      data-gradian-entity-group={schemaId}
    >
      {showHeader ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 print:hidden">
          <Layers className="h-3 w-3" />
          {header}
        </span>
      ) : null}
      {entityIds.map((entityId) => (
        <GradianEntityLinkBadge
          key={`${schemaId}:${entityId}`}
          schemaId={schemaId}
          entityId={entityId}
          entry={labels.get(entityLabelKey(schemaId, entityId))}
          onRetry={onRetry}
          compact
        />
      ))}
    </span>
  );
}
