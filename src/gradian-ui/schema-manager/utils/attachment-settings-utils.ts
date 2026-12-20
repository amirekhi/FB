import type { AttachmentSettings } from '../types/form-schema';

export const DEFAULT_ATTACHMENT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export const DEFAULT_ALLOWED_ATTACHMENT_EXTENSIONS = [
  '.pdf',
  '.txt',
  '.md',
  '.csv',
  '.json',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
] as const;

export const DEFAULT_ATTACHMENT_SETTINGS: AttachmentSettings = {
  maxFileSizeBytes: DEFAULT_ATTACHMENT_MAX_FILE_SIZE_BYTES,
  allowedExtensions: [...DEFAULT_ALLOWED_ATTACHMENT_EXTENSIONS],
  blockedExtensions: [],
};

/** Normalize a single allow/block token (suffix → `.ext`, MIME/wildcards lowercased). */
export function normalizeAttachmentExtensionToken(raw: string): string {
  const trimmed = String(raw ?? '').trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('/')) return trimmed;
  const withoutDot = trimmed.replace(/^\.+/, '');
  if (!withoutDot) return '';
  return `.${withoutDot}`;
}

function normalizeExtensionList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const token = normalizeAttachmentExtensionToken(String(item ?? ''));
    if (!token || seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

export function normalizeAttachmentSettings(raw: unknown): AttachmentSettings {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const maxRaw = obj.maxFileSizeBytes;
  const maxParsed =
    typeof maxRaw === 'number'
      ? maxRaw
      : typeof maxRaw === 'string' && maxRaw.trim()
        ? Number(maxRaw)
        : NaN;
  const maxFileSizeBytes =
    Number.isFinite(maxParsed) && maxParsed > 0
      ? Math.floor(maxParsed)
      : DEFAULT_ATTACHMENT_MAX_FILE_SIZE_BYTES;

  const allowedExtensions = Array.isArray(obj.allowedExtensions)
    ? normalizeExtensionList(obj.allowedExtensions)
    : [...DEFAULT_ALLOWED_ATTACHMENT_EXTENSIONS];
  const blockedExtensions = Array.isArray(obj.blockedExtensions)
    ? normalizeExtensionList(obj.blockedExtensions)
    : [];

  const allowedExtensionItems = Array.isArray(obj.allowedExtensionItems)
    ? (obj.allowedExtensionItems as AttachmentSettings['allowedExtensionItems'])
    : undefined;
  const blockedExtensionItems = Array.isArray(obj.blockedExtensionItems)
    ? (obj.blockedExtensionItems as AttachmentSettings['blockedExtensionItems'])
    : undefined;

  return {
    maxFileSizeBytes,
    allowedExtensions,
    blockedExtensions,
    ...(allowedExtensionItems?.length ? { allowedExtensionItems } : {}),
    ...(blockedExtensionItems?.length ? { blockedExtensionItems } : {}),
  };
}

function fileExtensionFromName(filename: string | null | undefined): string {
  const name = String(filename ?? '').trim().toLowerCase();
  if (!name) return '';
  const base = name.includes('/') ? name.slice(name.lastIndexOf('/') + 1) : name;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return `.${base.slice(dot + 1)}`;
}

function tokenMatchesFile(
  token: string,
  ext: string,
  mimeType: string,
): boolean {
  if (!token) return false;
  if (token.includes('/')) {
    if (!mimeType) return false;
    if (token.endsWith('/*')) {
      // `image/*` → prefix `image/`
      return mimeType.startsWith(token.slice(0, -1));
    }
    return mimeType === token;
  }
  return Boolean(ext) && ext === token;
}

/**
 * Extension / MIME policy:
 * - Non-empty allowlist → file must match allowlist
 * - Empty allowlist → all types allowed (open)
 * - Denylist always applied afterward (blockedExtensions wins)
 */
export function isAttachmentExtensionAllowed(
  filenameOrMime: { name?: string | null; mimeType?: string | null },
  settings: AttachmentSettings,
): boolean {
  const ext = fileExtensionFromName(filenameOrMime.name);
  const mimeType = String(filenameOrMime.mimeType ?? '')
    .trim()
    .toLowerCase();

  const allowed = settings.allowedExtensions ?? [];
  if (allowed.length > 0) {
    const matchesAllow = allowed.some((token) => tokenMatchesFile(token, ext, mimeType));
    if (!matchesAllow) return false;
  }

  const blocked = settings.blockedExtensions ?? [];
  if (blocked.some((token) => tokenMatchesFile(token, ext, mimeType))) return false;

  return true;
}

export type AttachmentFileAssertInput = {
  size: number;
  name?: string | null;
  mimeType?: string | null;
};

export type AttachmentFileAssertResult =
  | { ok: true }
  | { ok: false; code: 'too_large' | 'extension_not_allowed'; message: string };

export function assertAttachmentFileAllowed(
  file: AttachmentFileAssertInput,
  settings: AttachmentSettings,
): AttachmentFileAssertResult {
  const max = settings.maxFileSizeBytes;
  if (Number.isFinite(file.size) && file.size > max) {
    return {
      ok: false,
      code: 'too_large',
      message: `File exceeds the maximum size of ${formatAttachmentBytes(max)}.`,
    };
  }

  if (!isAttachmentExtensionAllowed(file, settings)) {
    return {
      ok: false,
      code: 'extension_not_allowed',
      message: 'File type is not allowed by this schema’s attachment settings.',
    };
  }

  return { ok: true };
}

export function formatAttachmentBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes % (1024 * 1024) === 0 ? 0 : 1)} MB`;
}

export function attachmentMaxSizeMb(settings: AttachmentSettings | null | undefined): number {
  const bytes = settings?.maxFileSizeBytes ?? DEFAULT_ATTACHMENT_MAX_FILE_SIZE_BYTES;
  return bytes / (1024 * 1024);
}

export function mbToAttachmentBytes(mb: number): number {
  if (!Number.isFinite(mb) || mb <= 0) return DEFAULT_ATTACHMENT_MAX_FILE_SIZE_BYTES;
  return Math.floor(mb * 1024 * 1024);
}
