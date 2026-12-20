/**
 * Strip common inline markdown from a heading line for use as a plain document title.
 */
export function stripInlineMarkdownFromHeading(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .trim();
}

/**
 * First ATX heading in markdown (skips fenced code blocks).
 * Defaults to h1; pass `[1, 2]` to fall back to h2 when no h1 exists.
 */
export function extractFirstMarkdownHeading(
  content: string,
  levels: number[] = [1],
): string | undefined {
  if (!content?.trim() || levels.length === 0) {
    return undefined;
  }

  const allowed = new Set(levels);
  let inFence = false;

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }

    const atx = trimmed.match(/^(#{1,6})\s+(.+?)(?:\s+#+\s*)?$/);
    if (!atx) {
      continue;
    }

    const depth = atx[1].length;
    if (!allowed.has(depth)) {
      continue;
    }

    const title = stripInlineMarkdownFromHeading(atx[2]);
    if (title) {
      return title;
    }
  }

  return undefined;
}

/**
 * Preferred PDF / SOP document title from markdown body, then explicit fallbacks.
 */
export function resolveMarkdownPdfDocumentTitle(
  content: string,
  fallbacks: Array<string | undefined>,
): string {
  const fromHeading = extractFirstMarkdownHeading(content, [1, 2]);
  if (fromHeading) {
    return fromHeading;
  }

  for (const candidate of fallbacks) {
    const trimmed = candidate?.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return 'Markdown Document';
}
