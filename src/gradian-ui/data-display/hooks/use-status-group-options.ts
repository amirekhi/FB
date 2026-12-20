'use client';

import { useEffect, useState } from 'react';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import type { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import {
  normalizeStatusGroupOptions,
  relationItemsFromPayload,
  statusGroupOptionsUrl,
} from '../utils/fetch-status-group-options.util';

export function useStatusGroupOptions(
  schema: Pick<FormSchema, 'statusGroup'> | null | undefined,
) {
  const statusGroupId = schema?.statusGroup?.[0]?.id
    ? String(schema.statusGroup[0].id)
    : '';
  const [options, setOptions] = useState<NormalizedOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!statusGroupId) {
      setOptions([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const response = await apiRequest<unknown>(statusGroupOptionsUrl(statusGroupId), {
          disableCache: true,
        });
        if (cancelled) return;
        if (!response.success) {
          setOptions([]);
          return;
        }
        const items = relationItemsFromPayload(response.data);
        setOptions(normalizeStatusGroupOptions(items));
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [statusGroupId]);

  return { options, loading, enabled: Boolean(statusGroupId) };
}
