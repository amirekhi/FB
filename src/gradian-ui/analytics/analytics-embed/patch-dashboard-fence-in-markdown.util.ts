const DASHBOARD_FENCE_BODY_RE = /```dashboard[^\n]*\r?\n([\s\S]*?)\r?\n```/g;

/**
 * Replace the body of the Nth ```dashboard``` fence (0-based) in markdown.
 */
export function patchDashboardFenceInMarkdown(
  markdown: string,
  fenceIndex: number,
  nextBody: string,
): string {
  if (fenceIndex < 0) return markdown;

  let currentIndex = 0;
  let replaced = false;

  const next = markdown.replace(DASHBOARD_FENCE_BODY_RE, (full, body: string) => {
    if (currentIndex !== fenceIndex) {
      currentIndex += 1;
      return full;
    }
    currentIndex += 1;
    replaced = true;
    return full.replace(body, nextBody);
  });

  return replaced ? next : markdown;
}

/** Count ```dashboard``` fences in markdown. */
export function countDashboardFencesInMarkdown(markdown: string): number {
  const re = new RegExp(DASHBOARD_FENCE_BODY_RE.source, 'g');
  let count = 0;
  while (re.exec(markdown) !== null) count += 1;
  return count;
}
