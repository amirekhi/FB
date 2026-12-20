/**
 * Clean Crepe AI output before it replaces a text selection.
 *
 * Milkdown's streaming insert uses `applySplitBlock` when the buffer contains
 * newlines. That path can extend past the selected parent and rewrite / drop
 * neighboring blocks — which looks like "AI changed the whole document".
 */

const WHOLE_FENCE_RE = /^```(?:[\w-]+)?\r?\n([\s\S]*?)\r?\n```$/;
const PREAMBLE_RE =
  /^(?:here(?:'s| is)|the following is)(?: the)?(?: rewritten| improved| updated| revised| corrected)?(?: text| version| selection| fragment)?:?\s*/i;

export function sanitizeMarkdownAiSelectionOutput(
  raw: string,
  selection: string,
): string {
  let text = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!text) return '';

  const fenced = WHOLE_FENCE_RE.exec(text);
  if (fenced?.[1]) {
    text = fenced[1].trim();
  }

  text = text.replace(PREAMBLE_RE, '').trim();

  const selectionTrimmed = String(selection || '')
    .replace(/\r\n?/g, '\n')
    .trim();
  const selectionIsInline = Boolean(selectionTrimmed) && !selectionTrimmed.includes('\n');

  // Inline selection → keep a single textblock so Milkdown does not split
  // the surrounding paragraph and cascade diffs into adjacent blocks.
  if (selectionIsInline && text.includes('\n')) {
    text = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
      .trim();
  }

  return text;
}

/** Prefix so the model returns only the selected fragment. */
export function selectionScopedRewritePrefix(): string {
  return (
    'Rewrite ONLY the following selected markdown fragment.\n' +
    'Return ONLY the rewritten fragment — no preamble, no code fences, and no surrounding document content.\n' +
    'Keep a similar structure: do not turn a single-line selection into multiple paragraphs unless the instruction requires it.\n\n'
  );
}
