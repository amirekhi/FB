'use client';

import { useMemo } from 'react';
import { useTenantStore } from '@/stores/tenant.store';
import {
  SUPPORTED_LOCALES,
  extractLanguageCodesFromTenantField,
  resolveSupportedLocalesForTenant,
  type SupportedLocale,
} from '@/gradian-ui/shared/utils/language-availables';

function languagesFingerprint(value: unknown): string {
  return extractLanguageCodesFromTenantField(value).join(',');
}

/**
 * Supported locales for the active tenant (from cached tenant catalog / selectedTenant).
 * Prefer `selectedTenant.availableLanguages`, then the matching row in `tenants`,
 * then env-filtered `SUPPORTED_LOCALES`.
 */
export function useTenantSupportedLocales(): SupportedLocale[] {
  const selectedTenantId = useTenantStore((s) => s.selectedTenant?.id);
  const selectedLanguages = useTenantStore(
    (s) => (s.selectedTenant as { availableLanguages?: unknown } | null)?.availableLanguages,
  );
  const catalogLanguages = useTenantStore((s) => {
    const id = s.selectedTenant?.id;
    if (id == null) return undefined;
    const row = s.tenants.find((t) => String(t.id) === String(id)) as
      | { availableLanguages?: unknown }
      | undefined;
    return row?.availableLanguages;
  });

  const fingerprint = useMemo(() => {
    const selectedFp = languagesFingerprint(selectedLanguages);
    if (selectedFp) return `selected:${selectedFp}`;
    const catalogFp = languagesFingerprint(catalogLanguages);
    if (catalogFp) return `catalog:${catalogFp}`;
    return `fallback:${SUPPORTED_LOCALES.map((l) => l.code).join(',')}`;
  }, [selectedLanguages, catalogLanguages]);

  return useMemo(() => {
    void selectedTenantId;
    void fingerprint;
    if (extractLanguageCodesFromTenantField(selectedLanguages).length > 0) {
      return resolveSupportedLocalesForTenant({ availableLanguages: selectedLanguages });
    }
    if (extractLanguageCodesFromTenantField(catalogLanguages).length > 0) {
      return resolveSupportedLocalesForTenant({ availableLanguages: catalogLanguages });
    }
    return [...SUPPORTED_LOCALES];
  }, [selectedTenantId, fingerprint, selectedLanguages, catalogLanguages]);
}
