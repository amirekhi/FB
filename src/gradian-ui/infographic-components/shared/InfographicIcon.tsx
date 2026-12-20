'use client';

import React from 'react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { cn } from '@/gradian-ui/shared/utils';

/** Normalize AntV `lucide/…` / `mingcute/…` tokens for IconRenderer. */
export function normalizeInfographicIconName(icon?: string): string | undefined {
  if (!icon?.trim()) return undefined;
  const raw = icon.trim();
  const stripped = raw.replace(/^(lucide|mingcute|icon)\//i, '');
  // Lucide kebab: drop fill/line suffixes common in mingcute
  return stripped
    .replace(/-(?:fill|line|2-fill|2-line)$/i, '')
    .replace(/-2$/i, '');
}

type InfographicIconProps = {
  icon?: string;
  className?: string;
  style?: React.CSSProperties;
};

export function InfographicIcon({ icon, className, style }: InfographicIconProps) {
  const name = normalizeInfographicIconName(icon) ?? 'box';
  return (
    <IconRenderer
      iconName={name}
      className={cn('h-5 w-5', className)}
      style={style}
    />
  );
}
