/** Lookup id embedded in external node `sourceUrl` (lookup-backed picker options). */
export function parseLookupIdFromExternalNodeSourceUrl(
  sourceUrl: string | null | undefined,
): string | null {
  const trimmed = String(sourceUrl ?? '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('lookup-options:')) {
    const id = trimmed.slice('lookup-options:'.length).trim();
    return id || null;
  }

  const optionsMatch = trimmed.match(/\/api\/lookups\/options\/([^/?#]+)/i);
  if (optionsMatch?.[1]) {
    return decodeURIComponent(optionsMatch[1]).trim() || null;
  }

  return null;
}
