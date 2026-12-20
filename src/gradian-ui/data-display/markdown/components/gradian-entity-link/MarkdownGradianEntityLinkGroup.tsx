'use client';

import React, { useMemo } from 'react';
import { GradianEntityLinkGroup } from './GradianEntityLinkGroup';
import { useGradianEntityLinkLabelsContext } from './GradianEntityLinkLabelsContext';

export interface MarkdownGradianEntityLinkGroupProps {
  schemaId?: string;
  entityIds?: string;
  [key: string]: unknown;
}

export function MarkdownGradianEntityLinkGroup({
  schemaId,
  entityIds,
}: MarkdownGradianEntityLinkGroupProps) {
  const ctx = useGradianEntityLinkLabelsContext();
  const ids = useMemo(
    () =>
      String(entityIds ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [entityIds],
  );

  if (!schemaId || ids.length === 0 || !ctx) return null;

  return (
    <GradianEntityLinkGroup
      schemaId={schemaId}
      entityIds={ids}
      labels={ctx.labels}
      onRetry={ctx.reload}
      className="inline-flex my-1 max-w-full"
    />
  );
}
