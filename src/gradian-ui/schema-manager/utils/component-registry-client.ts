// Component Registry Client Utilities
// Client-side only utilities for fetching components from the registry API

'use client';

import { FormField } from '../types/form-schema';
import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';

interface ComponentMeta {
  id: string;
  label: string;
  description?: string;
  usecase?: string;
  category?: string;
}

export interface ComponentOption {
  value: FormField['component'] | string;
  label: string;
  description?: string;
}

/** Ensures schema-builder controls appear in design-time component pickers. */
export const FALLBACK_SCHEMA_BUILDER_COMPONENT_OPTIONS: ComponentOption[] = [
  {
    value: 'field-role-selector',
    label: 'Field role selector',
    description:
      'Pick a display role (title, subtitle, code, etc.) for schema or key-value field definitions.',
  },
];

function dedupeComponentOptions(options: ComponentOption[]): ComponentOption[] {
  return Array.from(new Map(options.map((c) => [c.value, c])).values()).sort((a, b) =>
    a.label.localeCompare(b.label),
  );
}

/**
 * Fetch form-elements components from the component registry API
 * This is the single source of truth for available components
 * Client-side only — uses fetchWithAuth so the in-memory Bearer token is sent
 * (access tokens are not in cookies; raw fetch can 401 while the UI still shows logged-in).
 * @throws Error if the API call fails
 */
export async function fetchFormComponents(): Promise<ComponentOption[]> {
  if (typeof window === 'undefined') {
    throw new Error('fetchFormComponents can only be called on the client side');
  }

  const response = await fetchWithAuth('/api/ui/components?category=form-elements', {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch components: HTTP ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.success) {
    throw new Error(result.error || 'Failed to fetch components from API');
  }

  if (!Array.isArray(result.data)) {
    throw new Error('Invalid response format: expected array of components');
  }

  // Map component registry data to Select options format
  // Use id as the component value (single source of truth)
  const components = result.data
    .map((comp: ComponentMeta) => ({
      value: comp.id as FormField['component'],
      label: comp.label,
      description: comp.description || comp.usecase,
    }));

  return dedupeComponentOptions(components);
}

/**
 * Components for KeyValueInput design-mode picker: form-elements registry + schema-builder controls.
 */
export async function fetchKeyValueDesignComponents(): Promise<ComponentOption[]> {
  const components = await fetchFormComponents();
  return dedupeComponentOptions([
    ...components,
    ...FALLBACK_SCHEMA_BUILDER_COMPONENT_OPTIONS.filter(
      (fallback) => !components.some((c) => c.value === fallback.value),
    ),
  ]);
}

