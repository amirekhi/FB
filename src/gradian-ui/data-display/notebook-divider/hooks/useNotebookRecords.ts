'use client';

import { useQuery } from '@tanstack/react-query';
import type { NotebookDataProvider } from '../types/notebook.types';
import {
  buildCategoryTree,
  collectDescendantIds,
} from '../utils/buildCategoryTree';
import { normalizeParameterItems } from '../utils/normalizeParameterItems';

export function useNotebookRecords(opts: {
  provider: NotebookDataProvider;
  schemaId: string;
  entityTypeId?: string;
  entityCategoryId?: string;
  entityCategories: unknown;
  includeDescendants?: boolean;
  hasTypes: boolean;
  hasCategories: boolean;
  search?: string;
  filterJson?: string | null;
  page: number;
  limit?: number;
  enabled?: boolean;
}) {
  const {
    provider,
    schemaId,
    entityTypeId,
    entityCategoryId,
    entityCategories,
    includeDescendants = false,
    hasTypes,
    hasCategories,
    search,
    filterJson,
    page,
    limit = 20,
    enabled = true,
  } = opts;

  const categoryIds = (() => {
    if (!entityCategoryId) return undefined;
    if (!includeDescendants) return [entityCategoryId];
    const { byId } = buildCategoryTree(
      normalizeParameterItems(entityCategories),
    );
    return collectDescendantIds(byId, entityCategoryId);
  })();

  const typeReady = !hasTypes || Boolean(entityTypeId);
  const categoryReady = !hasCategories || Boolean(entityCategoryId);
  const selectionReady = typeReady && categoryReady;

  return useQuery({
    queryKey: [
      'notebook-records',
      schemaId,
      entityTypeId,
      categoryIds,
      search ?? '',
      filterJson ?? '',
      page,
      limit,
    ],
    enabled: Boolean(enabled && selectionReady),
    queryFn: async ({ signal }) =>
      provider.getRecords({
        schemaId,
        entityTypeId: hasTypes ? entityTypeId : undefined,
        entityCategoryIds: hasCategories ? categoryIds : undefined,
        search,
        filterJson,
        page,
        limit,
        signal,
      }),
    staleTime: 30_000,
  });
}
