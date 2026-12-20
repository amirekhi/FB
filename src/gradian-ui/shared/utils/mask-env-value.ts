/** Substrings that indicate a value should not be logged in full. */
const SENSITIVE_NAME_MARKERS = [
  'SECRET',
  'PASSWORD',
  'TOKEN',
  'PEPPER',
  'ENCRYPTION',
  'SKIP_KEY',
  'API_KEY',
  'PRIVATE',
  'CREDENTIAL',
  'JWT',
  'AUTH',
  'KEY',
] as const;

/**
 * Mask or truncate an environment value for safe console output.
 */
export function maskEnvValue(name: string, value: string | undefined): string {
  if (value === undefined || value === null || String(value).trim() === '') {
    return '<unset>';
  }

  const raw = String(value);
  const upper = name.toUpperCase();
  const isSensitive = SENSITIVE_NAME_MARKERS.some((marker) => upper.includes(marker));

  if (isSensitive) {
    if (raw.length <= 4) return '****';
    return `${raw.slice(0, 2)}…${raw.slice(-2)} (${raw.length} chars)`;
  }

  if (raw.length > 56) {
    return `${raw.slice(0, 28)}…${raw.slice(-6)} (${raw.length} chars)`;
  }

  return raw;
}
