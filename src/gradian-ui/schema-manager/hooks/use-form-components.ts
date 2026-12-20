'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FALLBACK_SCHEMA_BUILDER_COMPONENT_OPTIONS,
  fetchFormComponents,
  type ComponentOption,
} from '../utils/component-registry-client';

/** Shared across FieldEditor / KeyValue design pickers — one network call per session. */
export const FORM_ELEMENTS_QUERY_KEY = ['ui-components', 'form-elements'] as const;

export function useFormComponents(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const { data, isLoading, error } = useQuery({
    queryKey: FORM_ELEMENTS_QUERY_KEY,
    queryFn: fetchFormComponents,
    enabled,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    throwOnError: false,
  });

  return {
    availableComponents: (data ?? []) as ComponentOption[],
    componentsLoading: enabled && isLoading,
    componentsError: error
      ? error instanceof Error
        ? error.message
        : 'Failed to load components'
      : null,
  };
}

/** Form-elements registry plus schema-builder controls for KeyValue design mode. */
export function useKeyValueDesignComponents(options?: { enabled?: boolean }) {
  const { availableComponents, componentsLoading, componentsError } = useFormComponents(options);

  const designComponents = useMemo(
    () =>
      [
        ...availableComponents,
        ...FALLBACK_SCHEMA_BUILDER_COMPONENT_OPTIONS.filter(
          (fallback) => !availableComponents.some((c) => c.value === fallback.value),
        ),
      ] as ComponentOption[],
    [availableComponents],
  );

  return {
    availableComponents: designComponents,
    componentsLoading,
    componentsError,
  };
}
