const ANALYTICS_FENCE_BODY_RE = /```analytics[^\n]*\r?\n([\s\S]*?)\r?\n```/g;

/**
 * Replace the body of the Nth ```analytics``` fence (0-based) in markdown.
 */
export function patchAnalyticsFenceInMarkdown(
  markdown: string,
  fenceIndex: number,
  nextYamlBody: string,
): string {
  if (fenceIndex < 0) return markdown;

  let currentIndex = 0;
  let replaced = false;

  const next = markdown.replace(ANALYTICS_FENCE_BODY_RE, (full, body: string) => {
    if (currentIndex !== fenceIndex) {
      currentIndex += 1;
      return full;
    }
    currentIndex += 1;
    replaced = true;
    return full.replace(body, nextYamlBody);
  });

  return replaced ? next : markdown;
}

/** Count ```analytics``` fences in markdown. */
export function countAnalyticsFencesInMarkdown(markdown: string): number {
  const re = new RegExp(ANALYTICS_FENCE_BODY_RE.source, 'g');
  let count = 0;
  while (re.exec(markdown) !== null) count += 1;
  return count;
}
