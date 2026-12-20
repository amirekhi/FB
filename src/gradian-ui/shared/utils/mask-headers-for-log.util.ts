/** Mask bearer tokens and other secrets before logging outbound request headers. */

export function maskSecretValue(value: string | null | undefined): string {
  if (value == null || typeof value !== 'string') return '(none)';
  const trimmed = value.trim();
  if (!trimmed) return '(none)';
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 2)}…${trimmed.slice(-2)} (${trimmed.length} chars)`;
}

export function maskBearerToken(auth: string | null | undefined): string {
  if (auth == null || typeof auth !== 'string') return '(none)';
  const trimmed = auth.trim();
  if (!trimmed) return '(none)';
  if (!trimmed.toLowerCase().startsWith('bearer ')) {
    return maskSecretValue(trimmed);
  }
  const token = trimmed.slice(7).trim();
  if (!token) return 'Bearer (empty)';
  if (token.length <= 4) return 'Bearer ****';
  return `Bearer ${token.slice(0, 2)}…${token.slice(-2)} (${token.length} chars)`;
}

export function truncateFingerprintForLog(fp: string | null | undefined): string {
  if (fp == null || typeof fp !== 'string') return '(none)';
  const trimmed = fp.trim();
  if (!trimmed) return '(none)';
  return trimmed.length <= 12 ? trimmed : `${trimmed.slice(0, 8)}…`;
}

function maskHeaderValue(key: string, value: string): string {
  const lower = key.toLowerCase();
  switch (lower) {
    case 'authorization':
      return maskBearerToken(value);
    case 'x-internal-api-key':
    case 'x-client-secret':
    case 'x-api-key':
    case 'x-delegation-proof':
      return maskSecretValue(value);
    case 'x-fingerprint':
      return truncateFingerprintForLog(value);
    case 'cookie':
      return '(redacted)';
    default:
      return value;
  }
}

/** Return a copy of headers safe to stringify in logs. */
export function maskHeadersForLog(
  headers: Headers | Record<string, string>,
): Record<string, string> {
  const result: Record<string, string> = {};
  const entries =
    headers instanceof Headers
      ? Array.from(headers.entries())
      : Object.entries(headers);

  for (const [key, value] of entries) {
    result[key] = maskHeaderValue(key, value);
  }

  return result;
}
