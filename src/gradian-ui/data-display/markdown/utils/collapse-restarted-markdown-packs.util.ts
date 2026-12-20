/**
 * LLMs sometimes restart a long board pack mid-stream (new H1 / Executive summary)
 * without closing the previous fences. Keep the last pack so persona / analytics
 * embeds are not duplicated or broken by earlier aborted attempts.
 */

const H1_RE = /^#\s+([^#\s].*)$/;
const EXEC_SUMMARY_RE = /^##\s+Executive summary\b/i;
const BUYER_PERSONAS_RE = /^##\s+Buyer personas?\b/i;

function isPackLikeH1(title: string): boolean {
  const t = title.trim();
  if (t.length < 8) return false;
  // Value-proposition / board pack titles (EN + FA).
  if (/value proposition|پیشنهاد ارزش|بسته|تحلیل ارزش|value pack/i.test(t)) return true;
  // Long titled packs are almost always document restarts in this product.
  return t.length >= 24;
}

/**
 * When the model restarts the same pack multiple times, return only the last pack.
 * No-op when a single pack (or ordinary multi-H1 docs without pack markers) is present.
 */
export function collapseRestartedMarkdownPacks(content: string): string {
  if (!content || typeof content !== 'string') return content;

  const lines = content.split('\n');
  const h1Indexes: number[] = [];
  const execIndexes: number[] = [];
  const personaHeadingIndexes: number[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const h1 = H1_RE.exec(line);
    if (h1 && isPackLikeH1(h1[1] ?? '')) {
      h1Indexes.push(i);
      continue;
    }
    if (EXEC_SUMMARY_RE.test(line)) {
      execIndexes.push(i);
      continue;
    }
    if (BUYER_PERSONAS_RE.test(line)) {
      personaHeadingIndexes.push(i);
    }
  }

  let start = -1;
  if (h1Indexes.length >= 2) {
    start = h1Indexes[h1Indexes.length - 1]!;
  } else if (execIndexes.length >= 2) {
    start = execIndexes[execIndexes.length - 1]!;
    // Include a preceding pack-like H1 within a short window.
    for (let i = start - 1; i >= Math.max(0, start - 12); i -= 1) {
      const h1 = H1_RE.exec(lines[i]!);
      if (h1 && isPackLikeH1(h1[1] ?? '')) {
        start = i;
        break;
      }
    }
  } else if (personaHeadingIndexes.length >= 2) {
    // Multiple persona sections without H1 restarts — keep from last heading,
    // but prefer the last H1/exec if present earlier in that slice.
    start = personaHeadingIndexes[personaHeadingIndexes.length - 1]!;
    for (let i = start - 1; i >= 0; i -= 1) {
      if (H1_RE.test(lines[i]!) || EXEC_SUMMARY_RE.test(lines[i]!)) {
        start = i;
        break;
      }
    }
  }

  if (start <= 0) return content;
  return lines.slice(start).join('\n').replace(/^\s+/, '');
}
