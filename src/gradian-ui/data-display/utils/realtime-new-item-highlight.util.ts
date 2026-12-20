import { cn } from '@/gradian-ui/shared/utils';

/** Shared enter glow for table rows, cards, and list items after realtime / live updates. */
export function getRealtimeNewItemHighlightClass(isNew: boolean, extra?: string): string {
  return cn(isNew && 'animate-realtime-new-item relative', extra);
}

export function getRealtimeNewItemBadgeClass(): string {
  return cn(
    'pointer-events-none absolute top-2 end-2 z-10',
    'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
    'bg-violet-600 text-white shadow-sm shadow-violet-500/30',
    'animate-realtime-new-item-badge',
  );
}
