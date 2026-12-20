/** Max markdown characters accepted by `/api/markdown/export-pdf` and `export-word`. */
export const MAX_MARKDOWN_EXPORT_CONTENT_LENGTH = 500_000;

export function formatMarkdownExportContentTooLargeMessage(length: number): string {
  return `Document is too large to export (${length.toLocaleString()} characters; maximum is ${MAX_MARKDOWN_EXPORT_CONTENT_LENGTH.toLocaleString()}).`;
}
