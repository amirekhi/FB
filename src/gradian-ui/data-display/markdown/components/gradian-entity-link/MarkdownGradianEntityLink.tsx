'use client';

import React from 'react';
import { GradianEntityLinkBadge } from './GradianEntityLinkBadge';
import { useGradianEntityLinkLabelsContext } from './GradianEntityLinkLabelsContext';

export interface MarkdownGradianEntityLinkProps {
  schemaId?: string;
  entityId?: string;
  label?: string;
  [key: string]: unknown;
}

export function MarkdownGradianEntityLink({
  schemaId,
  entityId,
}: MarkdownGradianEntityLinkProps) {
  const ctx = useGradianEntityLinkLabelsContext();
  if (!schemaId || !entityId) return null;
  const entry = ctx?.getLabel(schemaId, entityId);
  return (
    <GradianEntityLinkBadge
      schemaId={schemaId}
      entityId={entityId}
      entry={entry}
      onRetry={ctx?.reload}
      className="mx-0.5 my-0.5"
    />
  );
}
