'use client';

import type { PrintHeaderConfig } from '@/gradian-ui/shared/types/print-management';
import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';
import { buildGradianPdfFilename } from './build-gradian-pdf-filename';
import { formatMarkdownExportApiError } from './format-markdown-export-api-error';
import {
  formatMarkdownExportContentTooLargeMessage,
  MAX_MARKDOWN_EXPORT_CONTENT_LENGTH,
} from './markdown-export-limits';
import { sanitizeExportFilenameSegment } from './normalize-http-safe-filename';

export class PdfExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfExportError';
  }
}

export interface PdfExportClientOptions {
  filename?: string;
  /** Used for `Gradian_AI_{agentId}_{title}_{timestamp}.pdf` when filename is omitted */
  title?: string;
  /** Optional agent id segment in the default filename. */
  agentId?: string | null;
  printConfig?: PrintHeaderConfig;
  /** Force document direction in PDF (`auto` = detect from content). */
  contentDir?: 'auto' | 'rtl' | 'ltr';
}

export { buildGradianPdfFilename } from './build-gradian-pdf-filename';

/** Shown when fetch never reaches a JSON/PDF response (connection reset, missing Chromium crash, offline). */
export const PDF_EXPORT_NETWORK_ERROR_MESSAGE =
  'Could not reach the PDF export service. The document may be too large, or the server Chromium process failed — try again or contact an administrator.';

export function mapPdfExportFetchError(error: unknown): PdfExportError {
  if (error instanceof PdfExportError) {
    return error;
  }

  const message = error instanceof Error ? error.message.trim() : String(error).trim();
  if (
    message === 'Failed to fetch' ||
    message.includes('NetworkError') ||
    message.includes('Load failed') ||
    message.includes('network error') ||
    (error instanceof TypeError && /fetch/i.test(message))
  ) {
    return new PdfExportError(PDF_EXPORT_NETWORK_ERROR_MESSAGE);
  }

  return new PdfExportError(message || 'Failed to export PDF. Please try again.');
}

function sanitizeFilename(filename: string): string {
  const sanitized = sanitizeExportFilenameSegment(filename).replace(/\.\./g, '');

  if (!sanitized) {
    return `markdown-export-${Date.now()}.pdf`;
  }

  return sanitized.endsWith('.pdf') ? sanitized : `${sanitized}.pdf`;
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

async function requestMarkdownPdfBlob(
  content: string,
  options: PdfExportClientOptions = {},
): Promise<{ blob: Blob; filename: string }> {
  const text = content?.trim();
  if (!text) {
    throw new PdfExportError('No content to export');
  }

  if (text.length > MAX_MARKDOWN_EXPORT_CONTENT_LENGTH) {
    throw new PdfExportError(formatMarkdownExportContentTooLargeMessage(text.length));
  }

  const docTitle =
    options.printConfig?.documentTitle?.trim() ||
    options.title?.trim() ||
    'Document';

  const filename = sanitizeFilename(
    options.filename ||
      buildGradianPdfFilename(docTitle, new Date(), { agentId: options.agentId }),
  );

  let response: Response;
  try {
    response = await fetchWithAuth('/api/markdown/export-pdf', {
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
    let message = 'Failed to export PDF. Please try again.';
    try {
      const payload = (await response.json()) as { error?: unknown };
      const serverMessage = formatMarkdownExportApiError(payload.error);
      if (serverMessage) {
        message = serverMessage;
      }
    } catch {
      // ignore JSON parse errors
    }
    throw new PdfExportError(message);
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new PdfExportError('PDF export returned an empty file');
  }

  return { blob, filename };
}

export async function fetchMarkdownPdfBlob(
  content: string,
  options: PdfExportClientOptions = {},
): Promise<Blob> {
  if (typeof window === 'undefined') {
    throw new PdfExportError('PDF export is only available in the browser');
  }

  const { blob } = await requestMarkdownPdfBlob(content, options);
  return blob;
}

export async function exportMarkdownToPdf(
  content: string,
  options: PdfExportClientOptions = {},
): Promise<void> {
  if (typeof window === 'undefined') {
    throw new PdfExportError('PDF export is only available in the browser');
  }

  const { blob, filename } = await requestMarkdownPdfBlob(content, options);
  downloadBlob(blob, filename);
}
