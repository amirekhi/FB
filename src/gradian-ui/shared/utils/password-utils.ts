/**
 * Reversible password utilities — preview field naming, persistence checks, and display masking.
 * Used when `validation.isReversible` is true (encrypt at rest, masked on GET like API keys).
 */

export const PASSWORD_PREVIEW_SUFFIX = 'Preview';

function isEncryptedCiphertext(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.startsWith('{') && trimmed.includes('ciphertext');
}

export function getPasswordPreviewFieldName(fieldName: string): string {
  return `${fieldName}${PASSWORD_PREVIEW_SUFFIX}`;
}

export function isPasswordReversible(
  field?: { validation?: { isReversible?: boolean } } | null
): boolean {
  return field?.validation?.isReversible === true;
}

/** Mask a stored password for safe display (bullets only). */
export function truncatePasswordForDisplay(password?: string): string {
  if (!password || typeof password !== 'string' || password.trim() === '') {
    return '••••••••';
  }
  const len = Math.min(Math.max(password.trim().length, 8), 16);
  return '•'.repeat(len);
}

/** True when required validation is satisfied (persisted preview, encrypted blob, or new plaintext). */
export function isReversiblePasswordRequiredSatisfied(
  fieldName: string,
  passwordValue: unknown,
  formValues?: Record<string, unknown> | null
): boolean {
  const preview = formValues?.[getPasswordPreviewFieldName(fieldName)];
  return hasPersistedReversiblePasswordValue(passwordValue, preview);
}

/** True when a persisted reversible password exists. */
export function hasPersistedReversiblePasswordValue(
  password: unknown,
  passwordPreview: unknown
): boolean {
  if (typeof passwordPreview === 'string' && passwordPreview.trim() !== '') {
    return true;
  }
  if (typeof password !== 'string' || password.trim() === '') {
    return false;
  }
  if (isEncryptedCiphertext(password)) {
    return true;
  }
  return false;
}

/** Masked password for list/detail when GET strips the ciphertext field. */
export function resolvePasswordDisplayValue(
  fieldName: string,
  record?: Record<string, unknown> | null,
  rawPassword?: unknown,
): string | null {
  const preview = record?.[getPasswordPreviewFieldName(fieldName)];
  if (typeof preview === 'string' && preview.trim() !== '') {
    return preview.trim();
  }

  const password = rawPassword ?? record?.[fieldName];
  if (typeof password !== 'string' || password.trim() === '') {
    return null;
  }

  if (isEncryptedCiphertext(password)) {
    return truncatePasswordForDisplay();
  }

  return truncatePasswordForDisplay(password);
}
