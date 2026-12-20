/** Source tag used when AiResponseSummary persists prompt history. */
export const AI_RESPONSE_SUMMARY_SOURCE = 'ai-response-summary';

/**
 * Normalize a page URL to a stable path key (pathname only).
 * Example: `http://localhost:3000/business/scm/inquiries/18189?AssignedToEmpCode=427#x`
 * → `/business/scm/inquiries/18189`
 *
 * Search/hash are dropped so incidental query params do not miss shared page embeds.
 */
export function normalizeAiPageRequestUrl(input?: string | null): string {
  const raw = String(input ?? '').trim();
  if (!raw) return '';

  try {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
      const parsed = new URL(raw);
      return parsed.pathname || '/';
    }
  } catch {
    // Fall through to path-shaped handling.
  }

  if (raw.startsWith('/')) {
    const withoutHash = raw.split('#')[0] || '/';
    return withoutHash.split('?')[0] || '/';
  }
  const pathOnly = `/${raw.split('#')[0] || ''}`.replace(/\/{2,}/g, '/');
  return pathOnly.split('?')[0] || '/';
}

/** Current browser page key for AI response caching. */
export function getCurrentAiPageRequestUrl(): string {
  if (typeof window === 'undefined') return '';
  return normalizeAiPageRequestUrl(window.location.href);
}

function extractAgentResponse(rows: unknown[]): string | null {
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const response =
      (row as { agentResponse?: unknown }).agentResponse ??
      (row as { agent_response?: unknown }).agent_response ??
      (row as { response?: unknown }).response;
    if (typeof response === 'string' && response.trim()) {
      return response.trim();
    }
  }
  return null;
}

/**
 * Fetch the latest tenant-shared AI response for a page URL from prompt history.
 * Uses `shared=true` so any authenticated viewer can see the latest page embed reply.
 */
export async function fetchLatestAiResponseForPage(options: {
  agentId: string;
  requestUrl: string;
  source?: string;
  signal?: AbortSignal;
}): Promise<string | null> {
  const agentId = options.agentId.trim();
  const requestUrl = normalizeAiPageRequestUrl(options.requestUrl);
  if (!agentId || !requestUrl) return null;

  const params = new URLSearchParams({
    aiAgent: agentId,
    requestUrl,
    shared: 'true',
    page: '1',
    pageSize: '1',
    // Page embeds need the full agentResponse — never request list preview truncation.
    preview: 'false',
  });
  const source = (options.source ?? AI_RESPONSE_SUMMARY_SOURCE).trim();
  if (source) params.set('source', source);

  const res = await fetch(`/api/ai/prompts?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });
  if (!res.ok) return null;

  const json = (await res.json().catch(() => null)) as
    | { success?: boolean; data?: unknown }
    | unknown[]
    | null;
  const rows: unknown[] = Array.isArray(json)
    ? json
    : Array.isArray((json as { data?: unknown })?.data)
      ? (((json as { data: unknown[] }).data) ?? [])
      : [];
  return extractAgentResponse(rows);
}
