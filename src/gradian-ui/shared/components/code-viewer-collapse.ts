/** Collapse by character too — minified API JSON is often one enormous line. */
export const COLLAPSED_MAX_CHARS = 64_000;

export function countLines(text: string): number {
  if (!text) return 0;
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) lines += 1;
  }
  return lines;
}

export function takeFirstLines(text: string, maxLines: number): string {
  const limit = Math.max(0, Math.floor(Number(maxLines)));
  if (limit <= 0 || !text) return '';
  let lines = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      lines += 1;
      if (lines >= limit) return text.slice(0, i);
    }
  }
  return text;
}

/**
 * Always returns a collapsed preview when the source exceeds line/char limits.
 * Compare to `code` to decide whether an expand control is needed.
 */
export function collapseCode(
  code: string,
  maxLines: number,
  maxChars: number = COLLAPSED_MAX_CHARS,
): string {
  if (!code) return '';
  const lineLimit = Math.max(1, Math.floor(Number(maxLines)) || 1);
  const charLimit = Math.max(1, Math.floor(Number(maxChars)) || COLLAPSED_MAX_CHARS);
  const lines = countLines(code);

  if (lines > lineLimit) {
    const byLines = takeFirstLines(code, lineLimit);
    if (byLines.length <= charLimit) return byLines;
    return `${byLines.slice(0, charLimit)}…`;
  }

  if (code.length > charLimit) {
    return `${code.slice(0, charLimit)}…`;
  }

  return code;
}

export function resolveCodeViewerDisplay(params: {
  code: string;
  isExpanded: boolean;
  isEditable: boolean;
  isHtmlPreview: boolean;
  initialLineNumbers: number;
  collapsedMaxChars?: number;
}): {
  totalLines: number;
  needsTruncation: boolean;
  displayedCode: string;
} {
  const {
    code,
    isExpanded,
    isEditable,
    isHtmlPreview,
    initialLineNumbers,
    collapsedMaxChars = COLLAPSED_MAX_CHARS,
  } = params;

  const totalLines = countLines(code);
  const collapsed = collapseCode(code, initialLineNumbers, collapsedMaxChars);
  const needsTruncation = !isEditable && !isHtmlPreview && collapsed !== code;
  const displayedCode = !needsTruncation || isExpanded ? code : collapsed;

  return { totalLines, needsTruncation, displayedCode };
}
