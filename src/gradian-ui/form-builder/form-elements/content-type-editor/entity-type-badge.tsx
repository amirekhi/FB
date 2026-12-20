'use client';

import React from 'react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveIconBoxColor } from '@/gradian-ui/form-builder/form-elements/utils/icon-box-color';
import { OverflowTooltip } from '@/gradian-ui/shared/components/OverflowTooltip';
import { cn } from '@/gradian-ui/shared/utils';

export type ContentTypeEntityType = { id: string; label?: string; icon?: string; color?: string };

/** Normalize #RGB / #RRGGBB / #RRGGBBAA to #RRGGBB for alpha suffixes. */
function normalizeHexColor(color: string): string | undefined {
  const raw = color.trim();
  if (!raw.startsWith('#')) return undefined;
  const body = raw.slice(1);
  if (/^[0-9a-fA-F]{3}$/.test(body)) {
    const [r, g, b] = body.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(body) || /^[0-9a-fA-F]{8}$/.test(body)) {
    return `#${body.slice(0, 6)}`;
  }
  return undefined;
}

export function getEntityTypeBadgeStyle(color?: string): React.CSSProperties | undefined {
  if (!color || typeof color !== 'string') return undefined;
  const hex = normalizeHexColor(color);
  if (!hex) return undefined;
  // Only the brand token — light/dark surfaces come from className so dark: can win.
  return {
    ['--entity-badge-hex' as string]: hex,
  };
}

export function getEntityTypeBadgeColorClasses(color?: string): string {
  if (!color || typeof color !== 'string') return '';
  const key = color.trim().toLowerCase();
  const map: Record<string, string> = {
    default: 'bg-slate-100/80 text-slate-700 border-slate-300/80 dark:bg-slate-800/60 dark:text-slate-200 dark:border-slate-600/80',
    outline: 'bg-transparent text-slate-700 border-slate-300/80 dark:text-slate-200 dark:border-slate-600/80',
    success: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-200 dark:border-green-500/40',
    warning: 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-200 dark:border-yellow-500/40',
    destructive: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/40',
    info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-500/40',
    muted: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700/80',
    violet: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-200 dark:border-violet-500/40',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/40',
    amber: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/40',
    blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-500/40',
    green: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-200 dark:border-green-500/40',
    red: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/40',
    orange: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-200 dark:border-orange-500/40',
    teal: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-200 dark:border-teal-500/40',
    purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-200 dark:border-purple-500/40',
    pink: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/15 dark:text-pink-200 dark:border-pink-500/40',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:border-indigo-500/40',
    rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-500/40',
    cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-200 dark:border-cyan-500/40',
    sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-200 dark:border-sky-500/40',
    slate: 'bg-slate-100/80 text-slate-700 border-slate-300/80 dark:bg-slate-800/60 dark:text-slate-200 dark:border-slate-600/80',
  };
  if (map[key]) return map[key];
  // Named / badge aliases (e.g. "success") → IconBox palette token
  if (key.startsWith('#')) return '';
  return map[resolveIconBoxColor(color)] ?? map.violet;
}

/** Resolve badge color classes + optional hex inline style; defaults to violet when unset. */
export function resolveEntityTypeBadgeAppearance(color?: string): {
  className: string;
  style?: React.CSSProperties;
} {
  const trimmed = typeof color === 'string' ? color.trim() : '';
  const hexStyle = getEntityTypeBadgeStyle(trimmed || undefined);
  if (hexStyle) {
    return {
      className: [
        'border-[color:color-mix(in_srgb,var(--entity-badge-hex)_42%,transparent)]',
        'bg-[color:color-mix(in_srgb,var(--entity-badge-hex)_12%,transparent)]',
        'text-[color:var(--entity-badge-hex)]',
        'dark:border-[color:color-mix(in_srgb,var(--entity-badge-hex)_50%,transparent)]',
        'dark:bg-[color:color-mix(in_srgb,var(--entity-badge-hex)_18%,transparent)]',
        // Mid-tone hex on dark fills needs a lighter foreground.
        'dark:text-[color:color-mix(in_srgb,var(--entity-badge-hex)_52%,white)]',
      ].join(' '),
      style: hexStyle,
    };
  }
  const token = trimmed ? resolveIconBoxColor(trimmed) : 'violet';
  return { className: getEntityTypeBadgeColorClasses(token) };
}

export function EntityTypeBadge({ entityType, compact = false }: { entityType: ContentTypeEntityType; compact?: boolean }) {
  const appearance = resolveEntityTypeBadgeAppearance(entityType.color);
  const label = entityType.label || entityType.id;
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
        appearance.className ||
          'border-slate-300/80 bg-slate-100/80 text-slate-700 dark:border-slate-600/80 dark:bg-slate-800/60 dark:text-slate-200',
      )}
      style={appearance.style}
    >
      {entityType.icon ? (
        <IconRenderer iconName={entityType.icon} className="h-3 w-3 shrink-0" />
      ) : null}
      <OverflowTooltip text={String(label ?? '')} side="top">
        <span className={cn('min-w-0 truncate', compact ? 'max-w-24' : 'max-w-36')}>
          {label}
        </span>
      </OverflowTooltip>
    </span>
  );
}
