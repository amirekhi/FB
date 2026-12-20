/**
 * Shared fence body convention for ```ui / ```analytics / ```infographic:
 *
 * ```ui
 * componentType:golden-circle
 * ...
 * ```
 *
 * Accepts optional space after the colon and optional quotes.
 */

const COMPONENT_TYPE_LINE_RE =
  /^[ \t]*componentType\s*:\s*["']?([A-Za-z][\w.-]*)["']?[ \t]*$/;

/** First non-empty line `componentType:…` value, if present. */
export function extractFenceComponentType(source: string): string | undefined {
  for (const line of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = COMPONENT_TYPE_LINE_RE.exec(line);
    return match?.[1]?.trim() || undefined;
  }
  return undefined;
}

/** Remove the first top-level `componentType:` line (keeps the rest of the body). */
export function stripFenceComponentType(source: string): string {
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/);
  let removed = false;
  const out: string[] = [];
  for (const line of lines) {
    if (!removed && !line.trim()) {
      out.push(line);
      continue;
    }
    if (!removed && COMPONENT_TYPE_LINE_RE.test(line)) {
      removed = true;
      continue;
    }
    out.push(line);
  }
  return out.join('\n').replace(/^\n+/, '');
}

/** Ensure body starts with `componentType:<id>` (rewrites if already present). */
export function ensureFenceComponentTypeLine(componentType: string, source: string): string {
  const id = componentType.trim();
  if (!id) return source;
  const body = stripFenceComponentType(source).replace(/^\n+/, '');
  return body ? `componentType:${id}\n${body}` : `componentType:${id}`;
}
