/** Escape infographic syntax for safe HTML embedding (legacy PDF marked renderer). */
export function escapeInfographicForHtmlEmbed(code: string): string {
  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** True when a fenced code block is an infographic fence (React embeds require HTML PDF). */
export function isInfographicPdfCodeBlock(language: string | undefined, code: string): boolean {
  const lang = language?.trim() ?? '';
  if (/^infographic(?:\s+.+)?$/i.test(lang)) return true;
  return /^infographic[\s-]/im.test(code.trim());
}
