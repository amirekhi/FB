/** True when a fenced code block should render as a dynamic webpage embed. */
export function isWebpageCodeBlock(language: string | undefined, body: string): boolean {
  const lang = language?.toLowerCase();
  if (lang === 'webpage' || lang === 'dynamic-webpage') return true;
  const trimmed = body.trim();
  return (
    /^title\s*:/m.test(trimmed) &&
    (/^sections\s*:/m.test(trimmed) || /^hero\s*:/m.test(trimmed))
  );
}
