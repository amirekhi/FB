'use client';

import React from 'react';
import { IconRenderer, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';

function toLucideIconName(symbol: string): string | undefined {
  const t = symbol.trim();
  if (!t) return undefined;
  if (t.startsWith('Lucide')) {
    const rest = t.slice(6);
    if (isValidLucideIcon(rest)) return rest;
  }
  if (isValidLucideIcon(t)) return t;
  return undefined;
}

export interface AggregationSymbolIconProps {
  symbol?: string | null;
  className?: string;
}

/** Renders aggregation-type `symbol` (Lucide name, optional `Lucide` prefix, or e.g. `Sigma`). */
export function AggregationSymbolIcon({ symbol, className = 'h-4 w-4' }: AggregationSymbolIconProps) {
  const t = symbol?.trim();
  if (!t) {
    return <IconRenderer iconName="Calculator" className={className} />;
  }
  const lucide = toLucideIconName(t);
  if (lucide) {
    return <IconRenderer iconName={lucide} className={className} />;
  }
  if (t === 'Sigma') {
    return (
      <span className={cn('inline-flex size-full items-center justify-center font-serif text-sm font-semibold leading-none', className)}>
        Σ
      </span>
    );
  }
  if (t.length <= 2) {
    return (
      <span className={cn('inline-flex size-full items-center justify-center text-xs font-semibold', className)}>{t}</span>
    );
  }
  return <IconRenderer iconName="Calculator" className={className} />;
}
