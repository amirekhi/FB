'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/sonner';

export type UseNewItemHighlightsOptions<T> = {
  items: T[];
  /** When this changes (page, filters, sort), baseline resets without highlights. */
  baselineKey?: string;
  getItemId?: (item: T) => string;
  getItemLabel?: (item: T) => string;
  enabled?: boolean;
  highlightDurationMs?: number;
  showToast?: boolean;
  toastSingle?: (label: string) => string;
  toastMultiple?: (count: number) => string;
  toastDescriptionLimit?: number;
};

const DEFAULT_HIGHLIGHT_MS = 2600;
const TOAST_BATCH_MS = 400;

function defaultGetItemId<T>(item: T): string {
  const id = (item as { id?: unknown })?.id;
  return id != null && String(id).trim() !== '' ? String(id) : '';
}

function defaultGetItemLabel<T>(item: T): string {
  const row = item as Record<string, unknown>;
  const candidates = [row.title, row.name, row.label, row.code, row.id];
  for (const c of candidates) {
    if (c != null && String(c).trim() !== '') return String(c).trim();
  }
  return 'New item';
}

export function useNewItemHighlights<T>({
  items,
  baselineKey,
  getItemId = defaultGetItemId,
  getItemLabel = defaultGetItemLabel,
  enabled = true,
  highlightDurationMs = DEFAULT_HIGHLIGHT_MS,
  showToast = true,
  toastSingle = (label) => `New: ${label}`,
  toastMultiple = (count) => `${count} new items added`,
  toastDescriptionLimit = 3,
}: UseNewItemHighlightsOptions<T>) {
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(() => new Set());
  const prevIdsRef = useRef<Set<string>>(new Set());
  const baselineRef = useRef<string | undefined>(undefined);
  const highlightTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const toastBatchRef = useRef<{
    timer: ReturnType<typeof setTimeout>;
    labels: string[];
  } | null>(null);

  const scheduleHighlightClear = useCallback(
    (id: string) => {
      const existing = highlightTimersRef.current.get(id);
      if (existing) clearTimeout(existing);
      highlightTimersRef.current.set(
        id,
        setTimeout(() => {
          highlightTimersRef.current.delete(id);
          setNewlyAddedIds((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }, highlightDurationMs),
      );
    },
    [highlightDurationMs],
  );

  const flushToastBatch = useCallback(
    (labels: string[]) => {
      if (!showToast || labels.length === 0) return;
      const unique = [...new Set(labels.filter(Boolean))];
      if (unique.length === 0) return;

      if (unique.length === 1) {
        toast.success(toastSingle(unique[0]), { duration: 4200 });
        return;
      }

      const preview = unique.slice(0, toastDescriptionLimit).join(' · ');
      const remainder = unique.length - toastDescriptionLimit;
      toast.success(toastMultiple(unique.length), {
        description: remainder > 0 ? `${preview} · +${remainder} more` : preview,
        duration: 4800,
      });
    },
    [showToast, toastDescriptionLimit, toastMultiple, toastSingle],
  );

  const queueToast = useCallback(
    (labels: string[]) => {
      if (!showToast || labels.length === 0) return;
      const batch = toastBatchRef.current;
      if (batch) {
        batch.labels.push(...labels);
        clearTimeout(batch.timer);
        batch.timer = setTimeout(() => {
          const pending = toastBatchRef.current?.labels ?? [];
          toastBatchRef.current = null;
          flushToastBatch(pending);
        }, TOAST_BATCH_MS);
        return;
      }

      const timer = setTimeout(() => {
        const pending = toastBatchRef.current?.labels ?? [];
        toastBatchRef.current = null;
        flushToastBatch(pending);
      }, TOAST_BATCH_MS);
      toastBatchRef.current = { timer, labels: [...labels] };
    },
    [flushToastBatch, showToast],
  );

  useEffect(() => {
    if (!enabled) return;

    const currentIds = new Set<string>();
    const idToLabel = new Map<string, string>();
    for (const item of items) {
      const id = getItemId(item);
      if (!id) continue;
      currentIds.add(id);
      idToLabel.set(id, getItemLabel(item));
    }

    if (baselineKey !== baselineRef.current) {
      baselineRef.current = baselineKey;
      prevIdsRef.current = currentIds;
      return;
    }

    if (prevIdsRef.current.size === 0 && currentIds.size > 0) {
      prevIdsRef.current = currentIds;
      return;
    }

    const added: string[] = [];
    for (const id of currentIds) {
      if (!prevIdsRef.current.has(id)) added.push(id);
    }

    prevIdsRef.current = currentIds;

    if (added.length === 0) return;

    // Ignore bulk replacements (pagination / full refetch) — only highlight incremental adds.
    const looksIncremental =
      added.length <= Math.max(5, Math.ceil(currentIds.size * 0.35));
    if (!looksIncremental) return;

    setNewlyAddedIds((prev) => {
      const next = new Set(prev);
      for (const id of added) next.add(id);
      return next;
    });
    for (const id of added) scheduleHighlightClear(id);
    queueToast(added.map((id) => idToLabel.get(id) ?? 'New item'));
  }, [
    items,
    baselineKey,
    enabled,
    getItemId,
    getItemLabel,
    queueToast,
    scheduleHighlightClear,
  ]);

  useEffect(
    () => () => {
      highlightTimersRef.current.forEach((t) => clearTimeout(t));
      highlightTimersRef.current.clear();
      if (toastBatchRef.current) {
        clearTimeout(toastBatchRef.current.timer);
        toastBatchRef.current = null;
      }
    },
    [],
  );

  const isNewlyAdded = useCallback((id: string) => newlyAddedIds.has(id), [newlyAddedIds]);

  return { newlyAddedIds, isNewlyAdded };
}
