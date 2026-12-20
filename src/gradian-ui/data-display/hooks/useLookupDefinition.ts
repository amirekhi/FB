'use client';

import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { LookupDefinitionSlim } from '../types/lookup-definition.types';

export function useLookupDefinition(lookupId: string | null | undefined) {
  const normalizedId = lookupId?.trim() || null;

  return useQuery({
    queryKey: ['lookup-definition', normalizedId],
    enabled: Boolean(normalizedId),
    staleTime: 60_000,
    queryFn: async (): Promise<LookupDefinitionSlim> => {
      const res = await apiRequest<LookupDefinitionSlim>(
        `/api/lookup-definition/${encodeURIComponent(normalizedId!)}`,
      );

      if (!res.success || !res.data?.id) {
        throw new Error(res.error || 'Lookup definition not found');
      }

      return res.data;
    },
  });
}
