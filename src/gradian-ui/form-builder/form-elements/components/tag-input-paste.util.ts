/** Strip wrapping quotes and JSON-ish punctuation from one tag token. */
export function normalizeTagToken(token: string): string {
  let value = token.trim();
  if (!value) return '';

  value = value.replace(/,\s*$/, '');
  value = value.replace(/^[\[\{]\s*/, '').replace(/\s*[\]\}]\s*$/, '');

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }

  return value.replace(/,\s*$/, '').trim();
}

/** True when pasted/typed text likely contains multiple tags. */
export function shouldBulkParseTags(raw: string): boolean {
  return /[\n\r,]/.test(raw);
}

/** Parse comma- or newline-separated paste (quoted or unquoted) into tag strings. */
export function parseTagsFromPaste(raw: string): string[] {
  if (!raw.trim()) return [];

  const parts = raw.split(/[\n\r,]+/);
  const result: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const tag = normalizeTagToken(part);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }

  return result;
}
