/** Normalizes API `{ error: string | field map }` payloads into a user-facing message. */
export function formatMarkdownExportApiError(error: unknown): string | null {
  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }
  if (error && typeof error === 'object') {
    const parts = Object.entries(error as Record<string, unknown>)
      .flatMap(([key, value]) => {
        if (Array.isArray(value)) {
          return value.map((item) => `${key}: ${String(item)}`);
        }
        if (value != null && value !== '') {
          return [`${key}: ${String(value)}`];
        }
        return [];
      })
      .filter(Boolean);
    if (parts.length > 0) {
      return parts.join('; ');
    }
  }
  return null;
}
