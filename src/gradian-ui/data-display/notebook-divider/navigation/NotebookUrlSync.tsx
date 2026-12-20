'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useNotebookStore } from '../animation/notebookStore';

interface NotebookUrlSyncProps {
  enabled?: boolean;
  schemaId: string;
}

/**
 * Sync notebook selection with ?type=&category=&page= (never _rsc).
 */
export function NotebookUrlSync({ enabled = true, schemaId }: NotebookUrlSyncProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const entityTypeId = useNotebookStore((s) => s.entityTypeId);
  const entityCategoryId = useNotebookStore((s) => s.entityCategoryId);
  const page = useNotebookStore((s) => s.page);
  const restoreSelection = useNotebookStore((s) => s.restoreSelection);

  // Restore from URL once on mount
  useEffect(() => {
    if (!enabled) return;
    const type = searchParams.get('type') || undefined;
    const category = searchParams.get('category') || undefined;
    const pageRaw = Number(searchParams.get('page') || '1');
    if (!type && !category) return;
    restoreSelection({
      entityTypeId: type,
      entityCategoryId: category,
      page: Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1,
      categoryPath: category ? [category] : [],
    });
     
  }, [enabled, schemaId]);

  // Push store → URL
  useEffect(() => {
    if (!enabled) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete('_rsc');
    if (entityTypeId) params.set('type', entityTypeId);
    else params.delete('type');
    if (entityCategoryId) params.set('category', entityCategoryId);
    else params.delete('category');
    if (page > 1) params.set('page', String(page));
    else params.delete('page');

    const next = params.toString();
    const current = searchParams.toString();
    if (next === current) return;
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [
    enabled,
    entityTypeId,
    entityCategoryId,
    page,
    pathname,
    router,
    searchParams,
  ]);

  return null;
}
