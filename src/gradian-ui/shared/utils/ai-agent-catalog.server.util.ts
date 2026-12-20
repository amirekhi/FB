import 'server-only';

import { NextRequest } from 'next/server';
import {
  getGradianAiBaseUrl,
  getGradianAiServiceToken,
  isGradianAiEnabled,
} from '@/gradian-ui/shared/configs/env-config';
import { gradianAiFetch, resolveGradianAiTenantId } from '@/app/api/ai/platform/_utils/gradian-ai-request';
import {
  type GradianAiAgentRow,
  type GradianAiCreateAgentRequest,
  mapGradianAiAgentRowToLegacy,
  mapLegacyAgentToGradianAiCreateRequest,
  shouldUseNativeAiCatalog,
} from '@/gradian-ui/shared/utils/ai-agent-catalog.util';
import { resolveAgentRecordFromList } from '@/domains/chat/utils/resolve-catalog-agent.util';
import {
  cacheAiAgentById,
  shouldBypassCatalogCache,
} from '@/gradian-ui/shared/infrastructure/redis/catalog-route-cache.server';
import { invalidateAiAgentById } from '@/gradian-ui/shared/infrastructure/redis/catalog-cache-invalidation';

type GradianAiAgentMutationResult =
  | { ok: true; agent: Record<string, unknown> }
  | { ok: false; status: number; error: string };

async function parseGradianAiAgentMutation(
  upstream: Response,
): Promise<GradianAiAgentMutationResult> {
  if (!upstream.ok) {
    let error = `Gradian AI returned ${upstream.status}`;
    try {
      const body = (await upstream.json()) as { detail?: string; error?: string };
      error = body.detail || body.error || error;
    } catch {
      // ignore parse errors
    }
    return { ok: false, status: upstream.status, error };
  }

  const row = (await upstream.json()) as GradianAiAgentRow;
  return { ok: true, agent: mapGradianAiAgentRowToLegacy(row) };
}

/** Create agent in gradian-ai catalog (null when native catalog disabled). */
export async function createAgentInGradianAi(
  request: NextRequest,
  agent: Record<string, unknown>,
): Promise<GradianAiAgentMutationResult | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const body = mapLegacyAgentToGradianAiCreateRequest(agent);
  const upstream = await gradianAiFetch(request, 'agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseGradianAiAgentMutation(upstream);
}

/** Update agent in gradian-ai catalog (null when native catalog disabled). */
export async function updateAgentInGradianAi(
  request: NextRequest,
  agentId: string,
  agent: Record<string, unknown>,
): Promise<GradianAiAgentMutationResult | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const body = mapLegacyAgentToGradianAiCreateRequest({ ...agent, id: agentId });
  const upstream = await gradianAiFetch(request, `agents/${encodeURIComponent(agentId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseGradianAiAgentMutation(upstream);
}

export type GradianAiEditorSaveBindings = {
  skill_bindings: Array<Record<string, unknown>>;
  package_bindings: Array<Record<string, unknown>>;
  hook_bindings: Array<Record<string, unknown>>;
  replace_bindings?: boolean;
};

export type GradianAiEditorSaveResult =
  | {
      ok: true;
      agent: Record<string, unknown>;
      skill_bindings: Array<Record<string, unknown>>;
      package_bindings: Array<Record<string, unknown>>;
      hook_bindings: Array<Record<string, unknown>>;
    }
  | { ok: false; status: number; error: string };

/** Atomic agent upsert + skill/hook binding replace (null when native catalog disabled). */
export async function editorSaveAgentInGradianAi(
  request: NextRequest,
  agentId: string,
  agent: Record<string, unknown>,
  bindings: GradianAiEditorSaveBindings,
): Promise<GradianAiEditorSaveResult | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const agentBody = mapLegacyAgentToGradianAiCreateRequest({ ...agent, id: agentId });
  const upstream = await gradianAiFetch(
    request,
    `agents/${encodeURIComponent(agentId)}/editor-save`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent: agentBody,
        skill_bindings: bindings.skill_bindings,
        package_bindings: bindings.package_bindings,
        hook_bindings: bindings.hook_bindings,
        replace_bindings: bindings.replace_bindings !== false,
      }),
    },
  );

  if (!upstream.ok) {
    let error = `Gradian AI returned ${upstream.status}`;
    try {
      const body = (await upstream.json()) as { detail?: string; error?: string };
      error = body.detail || body.error || error;
    } catch {
      // ignore
    }
    return { ok: false, status: upstream.status, error };
  }

  const payload = (await upstream.json()) as {
    agent?: GradianAiAgentRow;
    skill_bindings?: Array<Record<string, unknown>>;
    package_bindings?: Array<Record<string, unknown>>;
    hook_bindings?: Array<Record<string, unknown>>;
  };
  if (!payload?.agent) {
    return { ok: false, status: 502, error: 'Gradian AI editor-save returned no agent' };
  }
  return {
    ok: true,
    agent: mapGradianAiAgentRowToLegacy(payload.agent),
    skill_bindings: payload.skill_bindings ?? [],
    package_bindings: payload.package_bindings ?? [],
    hook_bindings: payload.hook_bindings ?? [],
  };
}

/** Delete agent from gradian-ai catalog (null when native catalog disabled). */
export async function deleteAgentFromGradianAi(
  request: NextRequest,
  agentId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string } | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const upstream = await gradianAiFetch(request, `agents/${encodeURIComponent(agentId)}`, {
    method: 'DELETE',
  });
  if (upstream.ok || upstream.status === 204) {
    return { ok: true };
  }

  let error = `Gradian AI returned ${upstream.status}`;
  try {
    const body = (await upstream.json()) as { detail?: string; error?: string };
    error = body.detail || body.error || error;
  } catch {
    // ignore parse errors
  }
  return { ok: false, status: upstream.status, error };
}

/** Server-side gradian-ai catalog fetch (no NextRequest — metadata, internal loaders). */
async function gradianAiCatalogServerFetch(
  path: string,
  init?: RequestInit,
): Promise<Response | null> {
  if (!isGradianAiEnabled()) return null;

  const baseUrl = getGradianAiBaseUrl();
  const token = getGradianAiServiceToken();
  if (!baseUrl || !token) return null;

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('x-tenant-id', '*');

  return fetch(`${baseUrl.replace(/\/+$/, '')}/v1/${path.replace(/^\//, '')}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
}

function parseGradianAiAgentRows(payload: unknown): GradianAiAgentRow[] | null {
  if (Array.isArray(payload)) {
    return payload as GradianAiAgentRow[];
  }
  if (payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: GradianAiAgentRow[] }).data;
  }
  return null;
}

/** List agents from gradian-ai without a NextRequest (SSR metadata, internal utilities). */
export async function fetchAgentsListFromGradianAiServer(): Promise<Record<string, unknown>[] | null> {
  const upstream = await gradianAiCatalogServerFetch('agents');
  if (!upstream?.ok) return null;

  const rows = parseGradianAiAgentRows(await upstream.json());
  if (!rows) return null;

  return rows.map(mapGradianAiAgentRowToLegacy);
}

/** Load one agent from gradian-ai without a NextRequest. */
export async function fetchAgentFromGradianAiServer(
  agentId: string,
): Promise<Record<string, unknown> | null> {
  const upstream = await gradianAiCatalogServerFetch(`agents/${encodeURIComponent(agentId)}`);
  if (!upstream?.ok) return null;

  const row = (await upstream.json()) as GradianAiAgentRow;
  return mapGradianAiAgentRowToLegacy(row);
}

export type FetchGradianAiAgentsListOptions = {
  /** Omit system_prompt/config payloads (faster; enough for id/label resolve). */
  summary?: boolean;
  /**
   * Use unfiltered shared catalog (`scope=catalog`) instead of tenant planning list
   * + menu ACL. Prefer for resolve fallbacks so a transient ACL/header miss cannot
   * hide a published shared agent.
   */
  scopeCatalog?: boolean;
};

/** List all agents from gradian-ai catalog (null when platform disabled or upstream fails). */
export async function fetchAgentsListFromGradianAi(
  request: NextRequest,
  options?: FetchGradianAiAgentsListOptions,
): Promise<Record<string, unknown>[] | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const query = new URLSearchParams();
  if (options?.summary) query.set('summary', 'true');
  if (options?.scopeCatalog) query.set('scope', 'catalog');
  const qs = query.toString();
  const path = qs ? `agents?${qs}` : 'agents';

  // Hydrate the shared catalog unfiltered; `/api/ai/agents` applies subject/view-as ACL after.
  // (Caching a per-user filtered list would poison the tenant summary cache.)
  const upstream = await gradianAiFetch(request, path, undefined, {
    isAgentManager: true,
    userRoleIds: [],
  });
  if (!upstream.ok) return null;

  const rows = parseGradianAiAgentRows(await upstream.json());
  if (!rows) return null;

  return rows.map(mapGradianAiAgentRowToLegacy);
}

/** Load agent definition from gradian-ai catalog (falls back to null). */
const AGENT_DEFINITION_CACHE_TTL_MS = 30_000;
const agentDefinitionCache = new Map<
  string,
  { agent: Record<string, unknown>; expiresAt: number }
>();

function shouldBypassAgentDefinitionCache(request: NextRequest): boolean {
  return shouldBypassCatalogCache(request.nextUrl.searchParams);
}

export function invalidateAgentDefinitionCache(agentId?: string): void {
  if (agentId?.trim()) {
    agentDefinitionCache.delete(agentId.trim());
    return;
  }
  agentDefinitionCache.clear();
}

/** Invalidate in-memory + Redis detail entry for one agent (or all memory entries). */
export async function invalidateAgentDefinitionCaches(agentId?: string): Promise<void> {
  invalidateAgentDefinitionCache(agentId);
  if (agentId?.trim()) {
    await invalidateAiAgentById(agentId);
  }
}

async function loadAgentFromUpstream(
  request: NextRequest,
  trimmedId: string,
): Promise<Record<string, unknown> | null> {
  const path = `agents/${encodeURIComponent(trimmedId)}`;
  const requestTenant = resolveGradianAiTenantId(request);

  // Shared catalog usually lives under tenant `*`. Fetch request-tenant + shared
  // in parallel so a miss on the first hop does not add a second full RTT.
  const [primary, shared] = await Promise.all([
    gradianAiFetch(request, path),
    requestTenant !== '*'
      ? gradianAiFetch(request, path, undefined, { tenantId: '*' })
      : Promise.resolve(null),
  ]);

  const mapResponse = async (response: Response): Promise<Record<string, unknown>> => {
    const row = (await response.json()) as GradianAiAgentRow;
    return mapGradianAiAgentRowToLegacy(row);
  };

  if (primary.ok) {
    return mapResponse(primary);
  }
  if (shared?.ok) {
    return mapResponse(shared);
  }
  return null;
}

export async function fetchAgentFromGradianAi(
  request: NextRequest,
  agentId: string,
  options?: { bypassCache?: boolean },
): Promise<Record<string, unknown> | null> {
  if (!shouldUseNativeAiCatalog()) return null;

  const trimmedId = agentId.trim();
  if (!trimmedId) return null;

  const bypassCache =
    options?.bypassCache === true || shouldBypassAgentDefinitionCache(request);

  if (bypassCache) {
    invalidateAgentDefinitionCache(trimmedId);
  } else {
    const cached = agentDefinitionCache.get(trimmedId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.agent;
    }
  }

  const agent = await cacheAiAgentById(
    trimmedId,
    () => loadAgentFromUpstream(request, trimmedId),
    { bypass: bypassCache },
  );

  if (agent) {
    agentDefinitionCache.set(trimmedId, {
      agent,
      expiresAt: Date.now() + AGENT_DEFINITION_CACHE_TTL_MS,
    });
  }

  return agent;
}

export type ResolveGradianAiAgentResult = {
  agent: Record<string, unknown> | null;
  /** `ok` when resolved; `not_found` when catalog answered but id missing; `catalog_unavailable` when upstream/list failed. */
  reason: 'ok' | 'not_found' | 'catalog_unavailable';
};

/**
 * Exact catalog id first; then slug/label aliases (e.g. dashboard default
 * `data-analysis-expert` → the agent labeled "Data Analysis Expert").
 * Falls back to the list row when GET-by-id fails (tenant mismatch vs shared `*`).
 */
export async function resolveAgentFromGradianAiDetailed(
  request: NextRequest,
  agentId: string,
  options?: { bypassCache?: boolean },
): Promise<ResolveGradianAiAgentResult> {
  if (!shouldUseNativeAiCatalog()) {
    return { agent: null, reason: 'catalog_unavailable' };
  }

  const exact = await fetchAgentFromGradianAi(request, agentId, options);
  if (exact) return { agent: exact, reason: 'ok' };

  // Summary + scope=catalog: avoid pulling every systemPrompt, and skip menu ACL so a
  // published shared agent is still resolvable when GET-by-id briefly fails (reload/ACL).
  const listed = await fetchAgentsListFromGradianAi(request, {
    summary: true,
    scopeCatalog: true,
  });
  if (listed === null) {
    return { agent: null, reason: 'catalog_unavailable' };
  }
  if (!listed.length) {
    return { agent: null, reason: 'not_found' };
  }

  const fromList = resolveAgentRecordFromList(agentId, listed);
  if (!fromList) {
    return { agent: null, reason: 'not_found' };
  }

  const canonicalId = String(fromList.id ?? '').trim();
  if (!canonicalId || canonicalId === agentId.trim()) {
    return { agent: fromList, reason: 'ok' };
  }

  const byCanonicalId = await fetchAgentFromGradianAi(request, canonicalId, options);
  return { agent: byCanonicalId ?? fromList, reason: 'ok' };
}

export async function resolveAgentFromGradianAi(
  request: NextRequest,
  agentId: string,
  options?: { bypassCache?: boolean },
): Promise<Record<string, unknown> | null> {
  const result = await resolveAgentFromGradianAiDetailed(request, agentId, options);
  return result.agent;
}

export type GradianAiAgentVersionItem = {
  version: number;
  is_current: boolean;
  label: string;
  created_at?: string | null;
  agent: GradianAiAgentRow;
};

function mapGradianAiVersionItemToLegacy(item: GradianAiAgentVersionItem): {
  version: number;
  isCurrent: boolean;
  label: string;
  createdAt?: string | null;
  agent: Record<string, unknown>;
} {
  return {
    version: item.version,
    isCurrent: item.is_current,
    label: item.label,
    createdAt: item.created_at ?? null,
    agent: mapGradianAiAgentRowToLegacy(item.agent),
  };
}

/** List version history for an agent from gradian-ai catalog. */
export async function fetchAgentVersionsFromGradianAi(
  request: NextRequest,
  agentId: string,
): Promise<
  | { ok: true; versions: ReturnType<typeof mapGradianAiVersionItemToLegacy>[] }
  | { ok: false; status: number; error: string }
  | null
> {
  if (!shouldUseNativeAiCatalog()) return null;

  const upstream = await gradianAiFetch(
    request,
    `agents/${encodeURIComponent(agentId)}/versions`,
  );
  if (!upstream.ok) {
    let error = `Gradian AI returned ${upstream.status}`;
    try {
      const body = (await upstream.json()) as { detail?: string; error?: string };
      error = body.detail || body.error || error;
    } catch {
      // ignore parse errors
    }
    return { ok: false, status: upstream.status, error };
  }

  const rows = (await upstream.json()) as GradianAiAgentVersionItem[];
  return { ok: true, versions: rows.map(mapGradianAiVersionItemToLegacy) };
}

/** Invoke an agent via gradian-ai (BFF proxy). */
export async function invokeAgentViaGradianAi(
  request: NextRequest,
  agentId: string,
  payload: Record<string, unknown>,
): Promise<Response> {
  return gradianAiFetch(request, `agents/${encodeURIComponent(agentId)}/invoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export type { GradianAiCreateAgentRequest };
