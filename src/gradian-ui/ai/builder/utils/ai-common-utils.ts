/**
 * AI Builder Common Utilities
 * Shared functions used across multiple AI agent types
 * Client-safe: no Node.js modules (fs, path) - safe to import from client components
 */

import { LOG_CONFIG, LogType } from '@/gradian-ui/shared/configs/log-config';

// Keys to exclude from AI agent summary responses.
// - Plain keys: omit the entire top-level property.
// - `parent.child` or `parent.a.b`: keep `parent`, but strip those paths from each object in an array value,
//   or from a single object value (deep delete by path segments).
export const AI_AGENT_SUMMARY_EXCLUDED_KEYS: string[] = [
  'loadingTextSwitches',
  'preloadRoutes',
  'systemPrompt',
  'renderComponents.colSpan',
  'renderComponents.order',
  'renderComponents.validation',
  'renderComponents.aiAgentId',
];

/** ACL fields that must remain on summary rows for Redis cache → per-user filter. */
export const AI_AGENT_SUMMARY_ACL_FIELDS = [
  'visibleToAllUsers',
  'allowedUserRoleIds',
  'allowedUserRoles',
  'allowedUserRolesApplyToHierarchy',
  'publishForAllTenants',
  'publishedForTenants',
  'applyToAllTenants',
  'relatedTenants',
  'tenantIds',
  'showInAgentMenu',
  'inactive',
] as const;

type SummaryExclusionConfig = {
  topLevel: Set<string>;
  /** For agent[parent], omit these dot-paths on each object (or root if value is a plain object). */
  nestedOmissionsByParent: Map<string, Set<string>>;
};

function parseSummaryExclusions(keys: string[]): SummaryExclusionConfig {
  const topLevel = new Set<string>();
  const nestedOmissionsByParent = new Map<string, Set<string>>();

  for (const raw of keys) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const dot = raw.indexOf('.');
    if (dot === -1) {
      topLevel.add(raw);
    } else {
      const parent = raw.slice(0, dot);
      const subPath = raw.slice(dot + 1).trim();
      if (!parent || !subPath) continue;
      if (!nestedOmissionsByParent.has(parent)) nestedOmissionsByParent.set(parent, new Set());
      nestedOmissionsByParent.get(parent)!.add(subPath);
    }
  }

  // Whole-key exclusion wins; drop nested rules for that parent.
  for (const k of topLevel) {
    nestedOmissionsByParent.delete(k);
  }

  return { topLevel, nestedOmissionsByParent };
}

const SUMMARY_EXCLUSIONS = parseSummaryExclusions(AI_AGENT_SUMMARY_EXCLUDED_KEYS);

function omitPathFromObject(obj: Record<string, any>, path: string): void {
  const parts = path.split('.').filter(Boolean);
  if (parts.length === 0) return;
  if (parts.length === 1) {
    delete obj[parts[0]!];
    return;
  }
  const head = parts[0]!;
  const tail = parts.slice(1).join('.');
  const next = obj[head];
  if (next != null && typeof next === 'object' && !Array.isArray(next)) {
    omitPathFromObject(next as Record<string, any>, tail);
  }
}

function cloneJsonSafe<T>(node: T): T {
  try {
    return structuredClone(node);
  } catch {
    return JSON.parse(JSON.stringify(node)) as T;
  }
}

function applyNestedOmissions(value: unknown, omitPaths: Set<string>): unknown {
  if (value == null) return value;
  const paths = [...omitPaths].sort((a, b) => b.split('.').length - a.split('.').length);
  const stripOne = (node: Record<string, any>) => {
    const copy = cloneJsonSafe(node);
    for (const p of paths) {
      omitPathFromObject(copy, p);
    }
    return copy;
  };
  if (Array.isArray(value)) {
    return value.map((el) => {
      if (el != null && typeof el === 'object' && !Array.isArray(el)) {
        return stripOne(el as Record<string, any>);
      }
      return el;
    });
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    return stripOne(value as Record<string, any>);
  }
  return value;
}

/**
 * Build an AI agent summary payload by excluding heavy/non-summary fields.
 * Mirrors schema summary behavior where we remove a known excluded-key list.
 */
export function buildAiAgentSummary<T extends Record<string, any>>(agent: T): T {
  if (!agent || typeof agent !== 'object' || Array.isArray(agent)) {
    return agent;
  }

  const { topLevel, nestedOmissionsByParent } = SUMMARY_EXCLUSIONS;

  const summary = Object.keys(agent).reduce<Record<string, any>>((acc, key) => {
    if (topLevel.has(key)) {
      return acc;
    }
    let value = agent[key];
    const nested = nestedOmissionsByParent.get(key);
    if (nested && nested.size > 0) {
      value = applyNestedOmissions(value, nested);
    }
    acc[key] = value;
    return acc;
  }, {});

  return summary as T;
}

/** Remove proprietary system prompt fields from an agent payload (catalog API responses). */
export function stripAiAgentSystemPrompt<T extends Record<string, unknown>>(agent: T): T {
  if (!agent || typeof agent !== 'object' || Array.isArray(agent)) {
    return agent;
  }
  const copy = { ...agent } as Record<string, unknown>;
  delete copy.systemPrompt;
  delete copy.system_prompt;
  return copy as T;
}

export function stripAiAgentSystemPromptFromList<T extends Record<string, unknown>>(agents: T[]): T[] {
  return agents.map((agent) => stripAiAgentSystemPrompt(agent));
}

/** True when post-generation business-rule validation is configured for this agent. */
export function isResultValidationEnabled(
  agent: { resultValidation?: { enabled?: boolean; resultValidationBusinessRuleId?: string } } | null | undefined,
): boolean {
  const rv = agent?.resultValidation;
  return Boolean(rv?.enabled && rv.resultValidationBusinessRuleId?.trim());
}

/** Coerce catalog / form values for the stream switch. */
export function isStreamExplicitlyEnabled(value: unknown): boolean {
  return value === true || value === 'true' || value === 1 || value === '1';
}

export function isStreamExplicitlyDisabled(value: unknown): boolean {
  return value === false || value === 'false' || value === 0 || value === '0';
}

function isStreamCapableAgent(
  agent: {
    agentType?: string;
    requiredOutputFormat?: string;
    resultValidation?: { enabled?: boolean; resultValidationBusinessRuleId?: string };
  } | null | undefined,
): boolean {
  if (!agent || isResultValidationEnabled(agent)) return false;
  // Webpage YAML can stream and progressively render in MarkdownWebpageEmbed.
  if (agent.agentType === 'webpage' || agent.requiredOutputFormat === 'webpage') {
    return true;
  }
  const isString = agent.requiredOutputFormat === 'string';
  if (!isString) return false;
  const isChat = agent.agentType === 'chat' || !agent.agentType;
  const isDeep = agent.agentType === 'deep_agent';
  return isChat || isDeep;
}

/**
 * Whether this agent should use streaming responses.
 * Streaming is opt-in (`stream: true`) to match DEFAULT_AI_AGENT and the editor default.
 * Disabled when result validation is enabled (validation needs the full response first).
 */
export function isStreamingAgent(
  agent: {
    agentType?: string;
    requiredOutputFormat?: string;
    stream?: boolean;
    resultValidation?: { enabled?: boolean; resultValidationBusinessRuleId?: string };
  } | null | undefined,
): boolean {
  if (!isStreamCapableAgent(agent)) return false;
  return isStreamExplicitlyEnabled(agent?.stream);
}

/** Resolve stream for builder invoke from agent config with optional request override. */
export function canStreamBuilderAgent(
  agent: {
    agentType?: string;
    requiredOutputFormat?: string;
    stream?: boolean;
    resultValidation?: { enabled?: boolean; resultValidationBusinessRuleId?: string };
  } | null | undefined,
  body: Record<string, unknown> | null | undefined,
): boolean {
  if (isStreamExplicitlyDisabled(body?.stream) || isStreamExplicitlyDisabled(agent?.stream)) {
    return false;
  }
  if (isStreamExplicitlyEnabled(body?.stream)) {
    return isStreamCapableAgent(agent);
  }
  return isStreamingAgent(agent);
}

/**
 * Format field name from camelCase to Title Case
 * DRY: Single implementation used across multiple files
 */
export function formatFieldName(name: string): string {
  if (!name || typeof name !== 'string') {
    return '';
  }

  // If it already looks like a formatted label (has spaces or capitals), use it as is
  if (name.includes(' ') || (name[0] && name[0] === name[0].toUpperCase())) {
    return name;
  }

  // Convert camelCase to Title Case
  return name
    .replace(/([A-Z])/g, ' $1') // Add space before capital letters
    .replace(/^./, (str) => str.toUpperCase()) // Capitalize first letter
    .trim();
}

/**
 * True when a fetch/stream failed because AbortController aborted the signal.
 * Browsers often use message "signal is aborted without reason" when abort() has no reason.
 */
export function isAbortError(err: unknown): boolean {
  if (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') {
    return true;
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return true;
  }
  if (typeof err === 'object' && err !== null && 'name' in err) {
    const name = (err as { name?: unknown }).name;
    if (name === 'AbortError') return true;
  }
  const message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return (
    /signal is aborted/i.test(message) ||
    /the operation was aborted/i.test(message) ||
    /the user aborted a request/i.test(message)
  );
}

/**
 * Create AbortController with timeout
 * DRY: Centralized timeout handling
 */
export function createAbortController(timeoutMs: number): {
  controller: AbortController;
  timeoutId: NodeJS.Timeout;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeoutId };
}

/**
 * Parse error response from API
 * DRY: Centralized error parsing
 * Handles JSON errors, HTML error pages (e.g., Cloudflare), and plain text errors
 */
export async function parseErrorResponse(response: Response): Promise<string> {
  const status = response.status;
  const statusText = response.statusText || 'Unknown error';
  
  // Provide user-friendly messages for common HTTP errors
  const httpErrorMessages: Record<number, string> = {
    502: 'Bad Gateway - The AI service is temporarily unavailable. Please try again in a few minutes.',
    503: 'Service Unavailable - The AI service is currently overloaded. Please try again later.',
    504: 'Gateway Timeout - The AI service took too long to respond. Please try again or simplify your request.',
    500: 'Internal Server Error - The AI service encountered an error. Please try again.',
    429: 'Too Many Requests - Rate limit exceeded. Please wait before trying again.',
  };

  // If we have a predefined message for this status, use it
  if (httpErrorMessages[status]) {
    return httpErrorMessages[status];
  }

  let errorMessage = `Request failed: ${statusText} (${status})`;
  
  try {
    const errorText = await response.text();
    
    // Check if response is HTML (common for Cloudflare/gateway errors)
    if (errorText.trim().startsWith('<!DOCTYPE') || errorText.trim().startsWith('<html')) {
      // Try to extract meaningful error from HTML
      const titleMatch = errorText.match(/<title[^>]*>([^<]+)<\/title>/i);
      const h1Match = errorText.match(/<h1[^>]*>([^<]+)<\/h1>/i);
      const errorCodeMatch = errorText.match(/(\d{3}):\s*([^<\n]+)/i);
      
      if (errorCodeMatch) {
        // Extract error code and message (e.g., "502: Bad gateway")
        const [, code, message] = errorCodeMatch;
        errorMessage = `${code}: ${message.trim()}`;
      } else if (titleMatch) {
        const title = titleMatch[1];
        const codeMatch = title.match(/(\d{3}):\s*([^|]+)/i);
        if (codeMatch) {
          errorMessage = `${codeMatch[1]}: ${codeMatch[2].trim()}`;
        } else {
          errorMessage = title;
        }
      } else if (h1Match) {
        // Extract from h1 tag
        errorMessage = h1Match[1].trim();
      } else {
        // Fallback: use HTTP status message
        errorMessage = httpErrorMessages[status] || `HTTP ${status}: ${statusText}`;
      }
      
      return errorMessage;
    }
    
    // Try to parse as JSON
    try {
      const errorData = JSON.parse(errorText);
      if (errorData?.error?.message) {
        errorMessage = errorData.error.message;
      } else if (errorData?.message) {
        errorMessage = errorData.message;
      } else if (typeof errorData?.error === 'string') {
        errorMessage = errorData.error;
      }
    } catch {
      // If not JSON and not HTML, check if it's a reasonable text error
      if (errorText && errorText.length < 500) {
        // Use text if it's short (likely a meaningful error message)
        errorMessage = errorText.trim();
      } else if (errorText.length >= 500) {
        // For long text, use HTTP status message
        errorMessage = httpErrorMessages[status] || `HTTP ${status}: ${statusText}`;
      }
    }
  } catch {
    // If we can't read the response, use status-based message or status text
    errorMessage = httpErrorMessages[status] || statusText || 'Unknown error';
  }

  return errorMessage;
}

/** True when an upstream/provider message indicates HTTP 429 rate limiting. */
export function isProviderRateLimitMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('too many requests') ||
    lower.includes('rate limit')
  );
}

/** User-facing builder error for non-OK generate responses. */
export function formatBuilderServerError(status: number, errorMessage: string): string {
  if (status === 429 || isProviderRateLimitMessage(errorMessage)) {
    return (
      `Rate limit (429): ${errorMessage}\n\n` +
      `The LLM provider rejected the request. Wait a minute and retry, ` +
      `or switch this agent’s connection away from the rate-limited provider.`
    );
  }
  if (status === 504) {
    return (
      `Gateway Timeout (504): ${errorMessage}\n\n` +
      `The server took too long to respond. This could be due to:\n` +
      `• The AI service is processing a complex request\n` +
      `• Network latency issues\n` +
      `• Server overload or resource constraints\n` +
      `• The request exceeded the server's timeout limit\n\n` +
      `Please try again or simplify your request.`
    );
  }
  return (
    `Server Error (${status}): ${errorMessage}\n\n` +
    `Possible causes:\n` +
    `• API endpoint is not available\n` +
    `• Server is experiencing issues\n` +
    `• Request format is invalid\n` +
    `• Authentication/authorization failed`
  );
}

/** Normalize API error payloads (string, nested `{ error }`, or `{ message }`) for UI display. */
export function extractErrorFromApiPayload(
  payload: unknown,
  fallback = 'Unknown error',
): string {
  if (payload == null) return fallback;
  if (typeof payload === 'string') return payload;
  if (typeof payload === 'object') {
    const o = payload as Record<string, unknown>;
    if (typeof o.error === 'string') return o.error;
    if (o.error && typeof o.error === 'object') {
      const nested = o.error as Record<string, unknown>;
      if (typeof nested.message === 'string') return nested.message;
      if (typeof nested.error === 'string') return nested.error;
    }
    if (typeof o.message === 'string') return o.message;
    if (typeof o.detail === 'string') return o.detail;
    if (typeof o.raw === 'string' && o.raw.trim()) return o.raw;
    try {
      return JSON.stringify(payload);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

/**
 * Build request timing information
 * DRY: Centralized timing calculation
 */
export function buildTimingInfo(startTime: number): {
  responseTime: number;
  duration: number;
} {
  const endTime = Date.now();
  const duration = endTime - startTime;
  
  // Response time is typically the same as duration for non-streaming requests
  // For streaming, this would be calculated differently
  return {
    responseTime: duration,
    duration,
  };
}

/**
 * Validate agent configuration
 */
export function validateAgentConfig(agent: any): { valid: boolean; error?: string } {
  if (!agent || typeof agent !== 'object') {
    return { valid: false, error: 'Agent configuration is required' };
  }

  if (!agent.id || typeof agent.id !== 'string') {
    return { valid: false, error: 'Agent ID is required' };
  }

  if (!agent.agentType || !['chat', 'voice-transcription', 'image-generation', 'video-generation', 'graph-generation', 'presentation', 'webpage', 'orchestrator', 'search', 'deep_agent'].includes(agent.agentType)) {
    return { valid: false, error: 'Invalid agent type' };
  }

  if (agent.agentType === 'chat' && !agent.model && !(agent.models?.[0]?.modelId)) {
    return { valid: false, error: 'Model is required for chat agents' };
  }

  return { valid: true };
}

/**
 * Normalize language code
 */
export function normalizeLanguageCode(code: string): string {
  if (!code || typeof code !== 'string') {
    return 'en';
  }

  // Convert to lowercase and take first 2 characters
  return code.toLowerCase().substring(0, 2);
}

/**
 * Resolve candidate origins for AI agent API calls.
 * Includes loopback variants for localhost development environments.
 */
export function resolveAiAgentApiOrigins(baseUrl: string): string[] {
  const parsed = new URL(baseUrl);
  const isLoopback =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '::1' ||
    parsed.hostname === '[::1]';
  const port = parsed.port || (parsed.protocol === 'https:' ? '443' : '80');
  const origins = new Set<string>();
  origins.add(parsed.origin);
  if (isLoopback) {
    origins.add(`http://localhost:${port}`);
    origins.add(`http://127.0.0.1:${port}`);
    origins.add(`http://[::1]:${port}`);
  }
  // Keep a stable default local origin fallback for server-side callers.
  origins.add('http://localhost:3000');
  return Array.from(origins);
}

interface FetchAiAgentsListOptions {
  summary?: boolean;
  cache?: RequestCache;
}

/**
 * Fetch AI agents list from API.
 * Returns null on failure to allow caller fallback behavior.
 */
export async function fetchAiAgentsListFromApi(
  baseUrl: string,
  cookieHeader: string | null,
  options: FetchAiAgentsListOptions = {}
): Promise<any[] | null> {
  const { summary = false, cache = 'no-store' } = options;

  const origins = resolveAiAgentApiOrigins(baseUrl);
  const query = summary ? '?summary=true' : '';

  for (const origin of origins) {
    const url = `${origin.replace(/\/$/, '')}/api/ai/agents${query}`;
    try {
      if (LOG_CONFIG[LogType.REQUEST_BODY]) {
        console.info(
          `[${LogType.REQUEST_BODY}] fetchAiAgentsListFromApi GET ${url}` +
            (cookieHeader ? ' (with Cookie header)' : '')
        );
      }
      const response = await fetch(url, {
        headers: cookieHeader ? { cookie: cookieHeader } : undefined,
        cache,
      });
      if (!response.ok) {
        if (LOG_CONFIG[LogType.REQUEST_RESPONSE]) {
          console.warn(`[${LogType.REQUEST_RESPONSE}] fetchAiAgentsListFromApi ${url} status=${response.status}`);
        }
        continue;
      }
      const result = await response.json();
      if (result?.success && Array.isArray(result.data)) {
        if (LOG_CONFIG[LogType.REQUEST_RESPONSE]) {
          const ids = result.data.map((a: { id?: string }) => a?.id).filter(Boolean);
          console.info(
            `[${LogType.REQUEST_RESPONSE}] fetchAiAgentsListFromApi ${url} ok count=${result.data.length} ids=${ids.slice(0, 20).join(',')}${ids.length > 20 ? '…' : ''}`
          );
        }
        return result.data;
      }
      if (LOG_CONFIG[LogType.REQUEST_RESPONSE]) {
        console.warn(
          `[${LogType.REQUEST_RESPONSE}] fetchAiAgentsListFromApi ${url} unexpected JSON shape success=${result?.success}`
        );
      }
    } catch (err) {
      if (LOG_CONFIG[LogType.REQUEST_RESPONSE]) {
        console.warn(
          `[${LogType.REQUEST_RESPONSE}] fetchAiAgentsListFromApi ${url} error:`,
          err instanceof Error ? err.message : err
        );
      }
      // Try next origin
    }
  }
  return null;
}

/**
 * Fetch single AI agent by id from API.
 * Returns null on failure or not-found.
 */
export async function fetchAiAgentByIdFromApi(
  baseUrl: string,
  cookieHeader: string | null,
  agentId: string,
  cache: RequestCache = 'no-store'
): Promise<any | null> {
  if (!agentId) return null;

  const origins = resolveAiAgentApiOrigins(baseUrl);

  for (const origin of origins) {
    try {
      const response = await fetch(
        `${origin.replace(/\/$/, '')}/api/ai/agents/${encodeURIComponent(agentId)}`,
        {
          headers: cookieHeader ? { cookie: cookieHeader } : undefined,
          cache,
        }
      );
      if (!response.ok) continue;
      const result = await response.json();
      if (result?.success && result.data && typeof result.data === 'object') {
        return result.data;
      }
    } catch {
      // Try next origin
    }
  }
  return null;
}

