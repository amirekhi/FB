'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { isDashboardKpiRowComponentType } from '@/gradian-ui/analytics/charts/shared/utils/chart-layout-utils';
import type { PresentationSlide } from '../types/presentation-deck.types';

type PreviewKind =
  | 'kpi'
  | 'bars'
  | 'line'
  | 'pie'
  | 'area'
  | 'table'
  | 'cover'
  | 'bullets'
  | 'diagram'
  | 'generic';

function resolvePreviewKind(slide: PresentationSlide): PreviewKind {
  if (slide.type === 'cover') return 'cover';
  if (slide.type === 'table') return 'table';
  if (slide.type === 'mermaid' || slide.type === 'infographic') return 'diagram';
  if (
    slide.type === 'section' ||
    slide.type === 'recommendation' ||
    slide.type === 'content' ||
    slide.type === 'composed'
  ) {
    return 'bullets';
  }

  if (slide.type === 'analytics') {
    const analytics = slide as Extract<PresentationSlide, { type: 'analytics' }>;
    const kpi = analytics.kpis?.[0];
    const component = analytics.components?.[0];
    const rawType = String(
      kpi?.componentType || component?.componentType || '',
    ).toLowerCase();

    if (kpi && isDashboardKpiRowComponentType(kpi.componentType)) return 'kpi';
    if (/pie|donut|radar|funnel|treemap|sunburst/.test(rawType)) return 'pie';
    if (/area|stackedarea/.test(rawType)) return 'area';
    if (/line|spark|trend/.test(rawType)) return 'line';
    if (/bar|column|histogram|segment/.test(rawType)) return 'bars';
    if (/table|matrix|heatmap/.test(rawType)) return 'table';
    if (component) return 'bars';
    if (kpi) return 'kpi';
  }

  return 'generic';
}

function PreviewGlyph({ kind, accent }: { kind: PreviewKind; accent: boolean }) {
  const ink = accent ? 'bg-slate-700/70' : 'bg-slate-500/45';
  const mute = accent ? 'bg-slate-500/30' : 'bg-slate-400/25';
  const stroke = accent ? '#334155' : '#64748b';
  const accentFill = accent ? '#475569' : '#94a3b8';

  switch (kind) {
    case 'kpi':
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1 px-2">
          <div className={cn('h-2 w-10 rounded-full', mute)} />
          <div className={cn('h-5 w-8 rounded-md sm:h-6 sm:w-10', ink)} />
          <div className="mt-0.5 h-1.5 w-7 rounded-full bg-emerald-500/70" />
        </div>
      );
    case 'bars':
      return (
        <div className="flex h-full items-end justify-center gap-1 px-3 pb-2.5 pt-3">
          {[40, 70, 55, 85, 48].map((h, i) => (
            <span
              key={i}
              className={cn('w-1.5 rounded-t-sm sm:w-2', accent ? 'bg-slate-700/70' : 'bg-slate-500/50')}
              style={{ height: `${h}%`, opacity: 0.5 + i * 0.08 }}
            />
          ))}
        </div>
      );
    case 'line':
      return (
        <svg viewBox="0 0 64 40" className="h-full w-full p-2" aria-hidden>
          <path
            d="M4 30 L16 22 L28 26 L40 12 L52 16 L60 8"
            fill="none"
            stroke={accentFill}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.9"
          />
          <path
            d="M4 30 L16 22 L28 26 L40 12 L52 16 L60 8 L60 36 L4 36 Z"
            fill={accentFill}
            opacity="0.12"
          />
        </svg>
      );
    case 'area':
      return (
        <svg viewBox="0 0 64 40" className="h-full w-full p-2" aria-hidden>
          <path
            d="M4 28 C14 24, 18 14, 28 16 C38 18, 42 8, 52 10 L60 14 L60 36 L4 36 Z"
            fill={accentFill}
            opacity="0.22"
          />
          <path
            d="M4 28 C14 24, 18 14, 28 16 C38 18, 42 8, 52 10 L60 14"
            fill="none"
            stroke={accentFill}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'pie':
      return (
        <svg viewBox="0 0 64 40" className="h-full w-full p-2" aria-hidden>
          <circle cx="32" cy="20" r="12" fill={accentFill} opacity="0.2" />
          <path d="M32 20 L32 8 A12 12 0 0 1 43.5 26 Z" fill={accentFill} opacity="0.85" />
          <path d="M32 20 L43.5 26 A12 12 0 0 1 22 30.5 Z" fill={stroke} opacity="0.35" />
        </svg>
      );
    case 'table':
      return (
        <div className="flex h-full flex-col justify-center gap-1 px-2.5 py-2">
          <div className={cn('h-1.5 w-full rounded-sm', accent ? 'bg-slate-600/55' : 'bg-slate-500/40')} />
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex gap-1">
              <span className={cn('h-1.5 flex-1 rounded-sm', mute)} />
              <span className={cn('h-1.5 flex-1 rounded-sm', mute)} />
              <span className={cn('h-1.5 w-4 rounded-sm', ink)} />
            </div>
          ))}
        </div>
      );
    case 'cover':
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3">
          <div className={cn('h-2 w-14 rounded-full', ink)} />
          <div className={cn('h-1.5 w-10 rounded-full', mute)} />
          <div className={cn('mt-1 h-px w-8', accent ? 'bg-slate-600/70' : 'bg-slate-400/50')} />
        </div>
      );
    case 'bullets':
      return (
        <div className="flex h-full flex-col justify-center gap-1.5 px-3 py-2">
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-1.5">
              <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', accent ? 'bg-slate-700' : 'bg-slate-500')} />
              <span className={cn('h-1.5 rounded-full', mute)} style={{ width: `${70 - row * 12}%` }} />
            </div>
          ))}
        </div>
      );
    case 'diagram':
      return (
        <div className="flex h-full items-center justify-center gap-1.5 px-2">
          <span
            className={cn(
              'h-4 w-4 rounded border',
              accent ? 'border-slate-500/60 bg-slate-400/20' : 'border-slate-400/50 bg-slate-300/30',
            )}
          />
          <span className={cn('h-px w-3', mute)} />
          <span
            className={cn(
              'h-5 w-5 rounded border',
              accent ? 'border-slate-600/70 bg-slate-500/25' : 'border-slate-400/60 bg-slate-300/35',
            )}
          />
          <span className={cn('h-px w-3', mute)} />
          <span
            className={cn(
              'h-4 w-4 rounded border',
              accent ? 'border-slate-500/60 bg-slate-400/20' : 'border-slate-400/50 bg-slate-300/30',
            )}
          />
        </div>
      );
    default:
      return (
        <div className="flex h-full flex-col justify-center gap-1.5 px-3">
          <div className={cn('h-2 w-[75%] rounded-full', ink)} />
          <div className={cn('h-1.5 w-[50%] rounded-full', mute)} />
        </div>
      );
  }
}

export function SlideThumbnailPreview({
  slide,
  index,
  isActive,
  iconName,
}: {
  slide: PresentationSlide;
  index: number;
  isActive: boolean;
  iconName?: string;
}) {
  const kind = resolvePreviewKind(slide);

  return (
    <div
      className={cn(
        'relative aspect-[16/10] w-full overflow-hidden rounded-md',
        'bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/80',
        'dark:from-slate-800 dark:via-slate-800 dark:to-slate-900',
        isActive && 'ring-1 ring-inset ring-slate-400/50 dark:ring-white/20',
      )}
    >
      <PreviewGlyph kind={kind} accent={isActive} />
      <span
        className={cn(
          'absolute start-1 top-1 flex h-4 min-w-4 items-center justify-center rounded px-1 text-[9px] font-bold tabular-nums leading-none',
          isActive ? 'bg-slate-900 text-white' : 'bg-slate-700/75 text-white',
        )}
      >
        {index + 1}
      </span>
      {iconName ? (
        <span
          className={cn(
            'absolute bottom-1 end-1 flex h-5 w-5 items-center justify-center rounded-md',
            isActive
              ? 'bg-slate-900/10 text-slate-800 dark:bg-white/15 dark:text-white'
              : 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-white/70',
          )}
        >
          <IconRenderer iconName={iconName} className="h-3 w-3" />
        </span>
      ) : null}
    </div>
  );
}
