/** Normalize company id for print / export pickers (empty means use app default). */
export function resolvePrintCompanyId(
  settingsCompanyId: string | undefined,
  fallbackCompanyId?: string | number | null,
): string | null {
  const fromSettings = settingsCompanyId?.trim();
  if (fromSettings) return fromSettings;
  if (fallbackCompanyId == null || fallbackCompanyId === '' || fallbackCompanyId === -1) {
    return null;
  }
  return String(fallbackCompanyId);
}

export function resolvePrintCompanyIdForPicker(
  companyId: string | undefined,
  fallbackCompanyId?: string | number | null,
): string {
  return resolvePrintCompanyId(companyId, fallbackCompanyId) ?? '';
}

/**
 * Print-header company: settings override → entity/record company → selected company store.
 */
export function resolvePrintCompanyIdWithDefaults(
  settingsCompanyId: string | undefined,
  entityCompanyId?: string | number | null,
  selectedCompanyId?: string | number | null,
): string | null {
  return resolvePrintCompanyId(
    settingsCompanyId,
    resolvePrintCompanyId(undefined, entityCompanyId) ?? selectedCompanyId,
  );
}
