import {
  DEFAULT_ALLOWED_ATTACHMENT_EXTENSIONS,
  normalizeAttachmentExtensionToken,
} from './attachment-settings-utils';

/**
 * Parameter-group for attachment allow/block extension pickers.
 * Create this group + HAS_PARAMETER_ITEM children in Genora (parameterType=`file-extension`).
 * Override with NEXT_PUBLIC_ATTACHMENT_FILE_EXTENSION_GROUP_ID when the live id differs.
 */
export const ATTACHMENT_FILE_EXTENSION_PARAMETER_TYPE = 'file-extension';

export const ATTACHMENT_FILE_EXTENSION_PARAMETER_GROUP_ID =
  (typeof process !== 'undefined' &&
    process.env.NEXT_PUBLIC_ATTACHMENT_FILE_EXTENSION_GROUP_ID?.trim()) ||
  '01KMEXTF11EPGROUP000000001';

export type AttachmentExtensionPickerOption = {
  id: string;
  label: string;
  color?: string;
  icon?: string;
  code?: string;
  name?: string;
  [key: string]: unknown;
};

function displayLabelFromItem(item: Record<string, unknown>): string {
  const label = item.label ?? item.name ?? item.title ?? item.code ?? item.id;
  if (typeof label === 'string' && label.trim()) return label.trim();
  if (Array.isArray(label)) {
    for (const row of label) {
      if (!row || typeof row !== 'object') continue;
      for (const value of Object.values(row as Record<string, unknown>)) {
        if (typeof value === 'string' && value.trim()) return value.trim();
      }
    }
  }
  return String(item.id ?? '');
}

/** Derive `.pdf` / `image/*` token from a parameter-item row or picker option. */
export function extensionTokenFromParameterItem(item: unknown): string {
  if (typeof item === 'string') return normalizeAttachmentExtensionToken(item);
  if (!item || typeof item !== 'object') return '';
  const row = item as Record<string, unknown>;
  const candidates = [row.code, row.value, row.name, row.label, row.title];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const token = normalizeAttachmentExtensionToken(candidate);
      if (token) return token;
    }
    if (Array.isArray(candidate)) {
      for (const entry of candidate) {
        if (!entry || typeof entry !== 'object') continue;
        for (const value of Object.values(entry as Record<string, unknown>)) {
          if (typeof value !== 'string' || !value.trim()) continue;
          const token = normalizeAttachmentExtensionToken(value);
          if (token) return token;
        }
      }
    }
  }
  if (typeof row.id === 'string' && row.id.includes('.')) {
    return normalizeAttachmentExtensionToken(row.id);
  }
  return '';
}

export function allowedExtensionsFromPickerSelections(
  selections: unknown[] | null | undefined,
): string[] {
  if (!Array.isArray(selections)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const selection of selections) {
    const token = extensionTokenFromParameterItem(selection);
    if (!token || seen.has(token)) continue;
    seen.add(token);
    out.push(token);
  }
  return out;
}

export function normalizeExtensionPickerSelections(
  selections: unknown[] | null | undefined,
): AttachmentExtensionPickerOption[] {
  if (!Array.isArray(selections)) return [];
  const out: AttachmentExtensionPickerOption[] = [];
  const seen = new Set<string>();
  for (const selection of selections) {
    if (!selection || typeof selection !== 'object') continue;
    const row = selection as Record<string, unknown>;
    const id = row.id != null ? String(row.id).trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label = displayLabelFromItem(row) || id;
    out.push({
      ...row,
      id,
      label,
      ...(typeof row.code === 'string' ? { code: row.code } : {}),
      ...(typeof row.name === 'string' ? { name: row.name } : {}),
      ...(typeof row.color === 'string' ? { color: row.color } : {}),
      ...(typeof row.icon === 'string' ? { icon: row.icon } : {}),
    });
  }
  return out;
}

/**
 * Picker value when only legacy string tokens exist (no stored parameter-item refs).
 * Uses the token as id/label so chips still render until live items hydrate.
 */
export function pickerValueFromExtensionTokens(
  tokens: string[] | null | undefined,
): AttachmentExtensionPickerOption[] {
  if (!Array.isArray(tokens) || tokens.length === 0) return [];
  const seen = new Set<string>();
  const out: AttachmentExtensionPickerOption[] = [];
  for (const raw of tokens) {
    const token = normalizeAttachmentExtensionToken(raw);
    if (!token || seen.has(token)) continue;
    seen.add(token);
    out.push({ id: token, label: token, code: token });
  }
  return out;
}

export function attachmentFileExtensionItemsSourceUrl(
  groupId: string = ATTACHMENT_FILE_EXTENSION_PARAMETER_GROUP_ID,
): string {
  return `/api/all-relations/parameter-groups/${encodeURIComponent(
    groupId,
  )}/parameter-items/HAS_PARAMETER_ITEM?direction=both&parameterType=${encodeURIComponent(
    ATTACHMENT_FILE_EXTENSION_PARAMETER_TYPE,
  )}`;
}

/** Default catalog used when seeding the parameter group in Genora / demo. */
export const ATTACHMENT_FILE_EXTENSION_SEED_ITEMS: ReadonlyArray<{
  code: string;
  label: string;
}> = DEFAULT_ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => ({
  code: ext,
  label: ext,
}));
