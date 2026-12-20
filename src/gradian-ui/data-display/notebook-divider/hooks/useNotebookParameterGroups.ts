'use client';

import { useQuery } from '@tanstack/react-query';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  fetchParameterGroupItems,
  resolveParameterGroupId,
} from '../utils/fetchParameterGroupItems';

export function useNotebookParameterGroups(schema: FormSchema | null | undefined) {
  const typeGroupId = resolveParameterGroupId(schema, 'entityTypeGroup');
  const categoryGroupId = resolveParameterGroupId(schema, 'entityCategoryGroup');

  const typesQuery = useQuery({
    queryKey: ['notebook-parameter-group', 'entity-type', typeGroupId],
    enabled: Boolean(typeGroupId),
    queryFn: ({ signal }) =>
      fetchParameterGroupItems(typeGroupId!, {
        parameterType: 'entity-type',
        signal,
      }),
    staleTime: 60_000,
  });

  const categoriesQuery = useQuery({
    queryKey: ['notebook-parameter-group', 'entity-category', categoryGroupId],
    enabled: Boolean(categoryGroupId),
    queryFn: ({ signal }) =>
      fetchParameterGroupItems(categoryGroupId!, {
        parameterType: 'entity-category',
        signal,
      }),
    staleTime: 60_000,
  });

  const entityTypes = typeGroupId ? (typesQuery.data ?? []) : [];
  const entityCategories = categoryGroupId ? (categoriesQuery.data ?? []) : [];

  return {
    typeGroupId,
    categoryGroupId,
    entityTypes,
    entityCategories,
    hasTypes: Boolean(typeGroupId) && entityTypes.length > 0,
    hasCategories: Boolean(categoryGroupId) && entityCategories.length > 0,
    isLoading:
      (Boolean(typeGroupId) && typesQuery.isLoading) ||
      (Boolean(categoryGroupId) && categoriesQuery.isLoading),
    error: typesQuery.error ?? categoriesQuery.error ?? null,
  };
}
