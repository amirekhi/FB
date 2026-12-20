'use client';

import type { PrintHeaderConfig } from '@/gradian-ui/shared/types/print-management';
import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';
import { buildGradianWordFilename } from './build-gradian-pdf-filename';
import { formatMarkdownExportApiError } from './format-markdown-export-api-error';
import {
  formatMarkdownExportContentTooLargeMessage,
  MAX_MARKDOWN_EXPORT_CONTENT_LENGTH,
} from './markdown-export-limits';
import { sanitizeExportFilenameSegment } from './normalize-http-safe-filename';
import { mapPdfExportFetchError, PdfExportError } from './pdf-export.client';

export class WordExportError extends PdfExportError {
  constructor(message: string) {
    super(message);
    this.name = 'WordExportError';
  }
}

export interface WordExportClientOptions {
  filename?: string;
  title?: string;
  agentId?: string | null;
  printConfig?: PrintHeaderConfig;
  contentDir?: 'auto' | 'rtl' | 'ltr';
}

function sanitizeFilename(filename: string): string {
  const sanitized = sanitizeExportFilenameSegment(filename).replace(/\.\./g, '');

  if (!sanitized) {
    return `markdown-export-${Date.now()}.docx`;
  }

  return sanitized.toLowerCase().endsWith('.docx') ? sanitized : `${sanitized}.docx`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function exportMarkdownToWord(
  content: string,
  options: WordExportClientOptions = {},
): Promise<void> {
  if (typeof window === 'undefined') {
    throw new WordExportError('Word export is only available in the browser');
  }

  const text = content?.trim();
  if (!text) {
    throw new WordExportError('No content to export');
  }

  if (text.length > MAX_MARKDOWN_EXPORT_CONTENT_LENGTH) {
    throw new WordExportError(formatMarkdownExportContentTooLargeMessage(text.length));
  }

  const docTitle =
    options.printConfig?.documentTitle?.trim() ||
    options.title?.trim() ||
    'Document';

  const filename = sanitizeFilename(
    options.filename ||
      buildGradianWordFilename(docTitle, new Date(), { agentId: options.agentId }),
  );

  let response: Response;
  try {
    response = await fetchWithAuth('/api/markdown/export-word', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: text,
        filename,
        title: options.title,
        printConfig: options.printConfig,
        contentDir: options.contentDir,
      }),
    });
  } catch (error) {
    throw mapPdfExportFetchError(error);
  }

  if (!response.ok) {
    let message = 'Failed to export Word document. Please try again.';
    try {
      const payload = (await response.json()) as { error?: unknown };
      const serverMessage = formatMarkdownExportApiError(payload.error);
      if (serverMessage) {
        message = serverMessage;
      }
    } catch {
      // ignore JSON parse errors
    }
    throw new WordExportError(message);
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new WordExportError('Word export returned an empty file');
  }

  downloadBlob(blob, filename);
}
