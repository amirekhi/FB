/**
 * Detect client-visible errors that indicate gradian-ai is unreachable.
 */

export function isGradianAiConnectionErrorMessage(message: string): boolean {
  const m = message.trim().toLowerCase();
  if (!m) return false;

  return (
    m.includes('gradian ai') ||
    m.includes('gradian-ai') ||
    m.includes('fetch failed') ||
    m.includes('failed to fetch') ||
    m.includes('network error') ||
    m.includes('econnrefused') ||
    m.includes('enotfound') ||
    m.includes('name resolution') ||
    m.includes('errno -3') ||
    m.includes('temporary failure') ||
    m.includes('connect timeout') ||
    m.includes('connection refused') ||
    m.includes('other side closed') ||
    m.includes('socket') ||
    m.includes('agent catalog unavailable') ||
    m.includes('catalog unavailable') ||
    m.includes('(503)') ||
    m.includes('(502)') ||
    m.includes('(504)') ||
    m.includes('status code 503') ||
    m.includes('status code 502') ||
    m.includes('status code 504') ||
    // fetchPlatformJsonArray: `/api/ai/platform/foo failed: 502`
    /\bfailed:\s*50[234]\b/.test(m)
  );
}

export const GRADIAN_AI_CONNECTION_ERROR_MESSAGE =
  'Unable to connect to the Gradian AI service. Please check your connection and try again.';
