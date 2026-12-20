import { format } from 'date-fns';
import { sanitizeExportFilenameSegment } from './normalize-http-safe-filename';

export type GradianExportFilenameOptions = {
  /** AI agent id (e.g. urs-analyst). Omitted when empty. */
  agentId?: string | null;
};

function buildGradianExportBasename(documentTitle: string): string {
  const safeTitle = sanitizeExportFilenameSegment(documentTitle).slice(0, 80) || 'Document';
  return safeTitle;
}

function buildAgentIdSegment(agentId?: string | null): string {
  const safe = sanitizeExportFilenameSegment(String(agentId ?? '').trim()).slice(0, 64);
  return safe;
}

function buildGradianAiExportFilename(
  extension: 'pdf' | 'docx' | 'md',
  documentTitle: string,
  at: Date,
  options?: GradianExportFilenameOptions,
): string {
  const timestamp = format(at, 'yyyyMMddHHmmss');
  const title = buildGradianExportBasename(documentTitle);
  const agentId = buildAgentIdSegment(options?.agentId);
  if (agentId) {
    return `Gradian_AI_${agentId}_${title}_${timestamp}.${extension}`;
  }
  return `Gradian_AI_${title}_${timestamp}.${extension}`;
}

/**
 * Builds `Gradian_AI_{agentId}_{title}_{timestamp}.pdf` for markdown PDF exports.
 */
export function buildGradianPdfFilename(
  documentTitle: string,
  at: Date = new Date(),
  options?: GradianExportFilenameOptions,
): string {
  return buildGradianAiExportFilename('pdf', documentTitle, at, options);
}

/**
 * Builds `Gradian_AI_{agentId}_{title}_{timestamp}.docx` for markdown Word exports.
 */
export function buildGradianWordFilename(
  documentTitle: string,
  at: Date = new Date(),
  options?: GradianExportFilenameOptions,
): string {
  return buildGradianAiExportFilename('docx', documentTitle, at, options);
}

/**
 * Builds `Gradian_AI_{agentId}_{title}_{timestamp}.md` for markdown file exports.
 */
export function buildGradianMarkdownFilename(
  documentTitle: string,
  at: Date = new Date(),
  options?: GradianExportFilenameOptions,
): string {
  return buildGradianAiExportFilename('md', documentTitle, at, options);
}

/**
 * Resolves a logo URL to an absolute URL for Puppeteer PDF headers.
 */
export function resolveAbsoluteAssetUrl(url: string | undefined, origin?: string): string | undefined {
  if (!url?.trim()) return undefined;
  const trimmed = url.trim();
  if (/^(https?:|data:)/i.test(trimmed)) {
    return trimmed;
  }
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  if (!base) return trimmed;
  try {
    return new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, base).href;
  } catch {
    return trimmed;
  }
}
