// Environment Configuration
// Clean and obvious environment-based flags

declare global {
  interface Window {
    /** Injected by root layout from server `REQUIRE_LOGIN` (not a secret). */
    __GRADIAN_REQUIRE_LOGIN__?: boolean;
  }
}

/**
 * Normalize boolean values from environment variables
 */
function toBoolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

/**
 * Get environment variable value (checks both NEXT_PUBLIC_ and non-prefixed versions)
 */
function getEnvVar(name: string, publicName?: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env[publicName || `NEXT_PUBLIC_${name}`] || process.env[name];
}

// ===========================================
// Environment Detection
// ===========================================

/**
 * Check if running in development mode
 */
export const IS_DEV = typeof process !== 'undefined' 
  ? process.env.NODE_ENV === 'development'
  : false;

/**
 * Check if running in production mode
 */
export const IS_PRODUCTION = typeof process !== 'undefined'
  ? process.env.NODE_ENV === 'production'
  : true;

// ===========================================
// Demo Mode Configuration
// ===========================================

/**
 * Demo mode from an env snapshot.
 * Production (`NODE_ENV === 'production'`) is always false, even when
 * `NEXT_PUBLIC_DEMO_MODE` is true. Call this instead of reading the
 * module-level `DEMO_MODE` constant when tests need a fresh env.
 */
export function resolveDemoMode(env: {
  NODE_ENV?: string;
  NEXT_PUBLIC_DEMO_MODE?: string;
}): boolean {
  if (env.NODE_ENV === 'production' && env.NEXT_PUBLIC_DEMO_MODE !== 'true' && env.NEXT_PUBLIC_DEMO_MODE !== '1') return false;
  return toBoolean(env.NEXT_PUBLIC_DEMO_MODE, false);
}

/**
 * Demo mode flag
 * Driven by NEXT_PUBLIC_DEMO_MODE (works on both server and client).
 * Static `process.env.NEXT_PUBLIC_*` access so Next.js inlines it in the client bundle.
 * In production mode, DEMO_MODE is always false regardless of env variable.
 */
export const DEMO_MODE: boolean = (() => {
  if (typeof process === 'undefined') return false;
  return resolveDemoMode({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE,
  });
})();

/**
 * When true (and DEMO_MODE is false), historically gated agent ACL.
 * Non-demo now always applies agent ACL for users not on TEMP_AI_BUILDER_USERS;
 * this flag is retained for ops/docs and does not disable that gate.
 * Demo mode never restricts.
 * Server-only env (not NEXT_PUBLIC_*).
 */
export const RESTRICT_AI_ROLES: boolean = (() => {
  if (typeof process === 'undefined') return false;
  return toBoolean(process.env.RESTRICT_AI_ROLES, false);
})();

/**
 * Default tenant domain when demo mode is on and no tenant is selected.
 * Set via NEXT_PUBLIC_DEFAULT_TENANT (e.g. app1.cinnagen.com).
 * Uses static `process.env.NEXT_PUBLIC_*` access so Next.js inlines it in the client bundle.
 */
export const DEFAULT_TENANT: string | undefined = (() => {
  if (typeof process === 'undefined') return undefined;
  const value =
    process.env.NEXT_PUBLIC_DEFAULT_TENANT || process.env.DEFAULT_TENANT;
  if (!value) return undefined;
  // Strip accidental surrounding quotes from .env values (e.g. "app1.example.com").
  const trimmed = String(value).trim().replace(/^["']|["']$/g, '').trim();
  return trimmed || undefined;
})();

/**
 * Hostnames where the tenant selector may override DNS (comma-separated).
 * Uses static `process.env.NEXT_PUBLIC_*` access so Next.js inlines it in the client bundle.
 * Example: `localhost,cg-gr-api-dev-1.cinnagne.com`
 */
export function getAllowChangeTenantDomains(): string[] {
  if (typeof process === 'undefined') return [];
  const raw =
    process.env.NEXT_PUBLIC_ALLOW_CHANGE_TENANT_DOMAINS ||
    process.env.ALLOW_CHANGE_TENANT_DOMAINS;
  // Inline parse here to keep env-config free of util import cycles at module init.
  if (raw === undefined || raw === null || typeof raw !== 'string') return [];
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!trimmed) return [];
  const normalized = trimmed.replace(/^\[|\]$/g, '');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of normalized.split(',')) {
    const cleaned = part
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .split(':')[0];
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/**
 * True when tenant switching is allowed on this hostname (allow-list from env).
 */
export function canChangeTenantOnHostname(hostname: string | undefined | null): boolean {
  if (!hostname) return false;
  const host = String(hostname).toLowerCase().trim().split(':')[0];
  if (!host) return false;
  const allowList = getAllowChangeTenantDomains();
  if (allowList.length === 0) return false;
  for (const allowed of allowList) {
    if (host === allowed) return true;
    const hostIsLocal = host === 'localhost' || host === '127.0.0.1';
    const allowedIsLocal = allowed === 'localhost' || allowed === '127.0.0.1';
    if (hostIsLocal && allowedIsLocal) return true;
  }
  return false;
}

/**
 * Active Directory mode flag
 */
export const AD_MODE: boolean = toBoolean(
  getEnvVar('AD_MODE'),
  false
);

/**
 * Require login flag.
 *
 * Security boundary is **server-only** (`REQUIRE_LOGIN` at runtime on API routes / proxy).
 * Do not use `NEXT_PUBLIC_REQUIRE_LOGIN` — it is not a secret and is unnecessary for security.
 *
 * Client UX (AuthGuard / 401 force-logout) reads the value injected by the root layout
 * from the same server `REQUIRE_LOGIN` flag. Fallback: require login when not in demo mode.
 */
export const REQUIRE_LOGIN: boolean = (() => {
  if (typeof window !== 'undefined') {
    const injected = window.__GRADIAN_REQUIRE_LOGIN__;
    if (typeof injected === 'boolean') return injected;
    // Legacy client bundles may still have this inlined; prefer server injection when present.
    const legacyPublic = process.env.NEXT_PUBLIC_REQUIRE_LOGIN;
    if (legacyPublic !== undefined && String(legacyPublic).trim() !== '') {
      return toBoolean(legacyPublic, false);
    }
    return !DEMO_MODE;
  }
  if (typeof process === 'undefined') return false;
  return toBoolean(process.env.REQUIRE_LOGIN, false);
})();

// ===========================================
// Localization
// ===========================================

/**
 * Comma-separated list of language codes to show in the app.
 * Set via NEXT_PUBLIC_AVAILABLE_LANGUAGES (required for client) or AVAILABLE_LANGUAGES.
 * Formats accepted: "en,fa,ar" or "['en','fa','ar']". When unset or empty, returns [] so all locales are shown.
 * Uses static process.env access so Next.js inlines the value in the client bundle.
 */
export function getAvailableLanguageCodes(): string[] {
  const raw =
    process.env.NEXT_PUBLIC_AVAILABLE_LANGUAGES || process.env.AVAILABLE_LANGUAGES;
  if (raw === undefined || raw === null || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (trimmed === '') return [];

  // Special keyword: "all" means expose all supported locales (no filtering)
  if (trimmed.toLowerCase() === 'all') {
    return [];
  }

  const normalized = trimmed.replace(/^\[|\]$/g, ''); // strip leading/trailing brackets
  return normalized
    .split(',')
    .map((s) => s.trim().replace(/^['"]|['"]$/g, '').toLowerCase()) // strip quotes, then lowercase
    .filter(Boolean);
}

/**
 * Default app language (e.g. 'en', 'fa'). Used when no language is persisted.
 * Set via NEXT_PUBLIC_DEFAULT_LANGUAGE (or DEFAULT_LANGUAGE). Falls back to 'fa'.
 * Resolved in getDefaultLanguage() from language-utils.
 */

// ===========================================
// Gradian Flow (internal BPMN service)
// ===========================================

/** Base URL of gradian-flow (no trailing slash), e.g. http://localhost:13040 */
export function getGradianFlowBaseUrl(): string | undefined {
  const u = getEnvVar('GRADIAN_FLOW_BASE_URL');
  return u && String(u).trim() ? String(u).trim().replace(/\/+$/, '') : undefined;
}

/** @deprecated Prefer getGradianFlowBaseUrl() — resolved once at module load and may be stale in long-lived servers. */
export const GRADIAN_FLOW_BASE_URL: string | undefined = getGradianFlowBaseUrl();

// ===========================================
// Nexx Flow (legacy ECA process advancement)
// ===========================================

const DEFAULT_NEXX_FLOW_BASE_URL = 'https://ecaservices.cinnagen.com';

/** Base URL of nexx-flow / ECA services (no trailing slash). */
export function getNexxFlowBaseUrl(): string {
  const u = getEnvVar('NEXX_FLOW_BASE_URL');
  if (u && String(u).trim()) {
    return String(u).trim().replace(/\/+$/, '');
  }
  return DEFAULT_NEXX_FLOW_BASE_URL;
}

const DEFAULT_CG_API_BASE_URL = 'https://cg-api.cinnagen.com';

/** Base URL of cg-api (ProcessAdvancement, etc.), no trailing slash. */
export function getCgApiBaseUrl(): string {
  const u = getEnvVar('CG_API_BASE_URL');
  if (u && String(u).trim()) {
    return String(u).trim().replace(/\/+$/, '');
  }
  return DEFAULT_CG_API_BASE_URL;
}

/**
 * Resolve Genora base URL for `proxyDataRequest`.
 *
 * User-JWT calls go through `URL_DATA_CRUD` (usually the Octa gateway, e.g.
 * `https://octa.cinnagen.com/genora`). S2S calls with `useInternalApiKey` carry
 * `x-internal-api-key` without a Bearer JWT, which Octa rejects with 401; they
 * must hit Genora directly via `URL_GENORA_DIRECT` or by rewriting an
 * `octa.<domain>/genora` gateway URL to `genora.<domain>`.
 */
export function resolveDataCrudBaseUrlForProxy(options?: {
  useInternalApiKey?: boolean;
  baseUrlOverride?: string;
}): string | undefined {
  if (options?.baseUrlOverride !== undefined) {
    const trimmed = options.baseUrlOverride.trim().replace(/\/+$/, '');
    return trimmed || undefined;
  }

  const crudUrl = process.env.URL_DATA_CRUD?.trim().replace(/\/+$/, '') || '';
  if (options?.useInternalApiKey !== true) {
    return crudUrl || undefined;
  }

  const directUrl = process.env.URL_GENORA_DIRECT?.trim().replace(/\/+$/, '') || '';
  if (directUrl) {
    return directUrl;
  }

  if (crudUrl) {
    try {
      const parsed = new URL(crudUrl);
      const pathNorm = parsed.pathname.replace(/\/+$/, '');
      if (parsed.hostname.toLowerCase().startsWith('octa.') && pathNorm === '/genora') {
        const genoraHost = `genora.${parsed.hostname.slice('octa.'.length)}`;
        const portSuffix = parsed.port ? `:${parsed.port}` : '';
        return `${parsed.protocol}//${genoraHost}${portSuffix}`;
      }
    } catch {
      // fall through to crudUrl
    }
    return crudUrl;
  }

  return undefined;
}

/**
 * Canonical S2S secret for Genora + Hub + Integration (`x-internal-api-key`).
 * Must match Genora `GRADIAN_INTERNAL_API_KEY` (and Hub/Integration when aliases are set).
 * Flow uses {@link getGradianFlowInternalApiKey} — do not point Flow at this value.
 * Temporary bridge until machine-to-machine auth replaces static keys.
 */
export function getServiceInternalApiKey(): string | undefined {
  const shared = getEnvVar('GRADIAN_INTERNAL_API_KEY');
  const legacyFlow = getEnvVar('GRADIAN_FLOW_INTERNAL_API_KEY');
  const legacyAlias = getEnvVar('INTERNAL_FLOW_API_KEY');
  const value = (shared ?? legacyFlow ?? legacyAlias)?.trim();
  return value || undefined;
}

/**
 * Secret Genora uses to verify record-scoped delegation proofs.
 * Must be process.env.GRADIAN_INTERNAL_API_KEY — never the Flow-only fallback.
 */
export function getGenoraInternalApiKey(): string | undefined {
  const value = process.env.GRADIAN_INTERNAL_API_KEY?.trim();
  return value || undefined;
}

export type DelegationActingAsMintSecretSource =
  | 'GRADIAN_INTERNAL_API_KEY'
  | 'GRADIAN_HUB_INTERNAL_API_KEY'
  | 'none';

function getDelegationActingAsHubMintSecret(): string | undefined {
  const hub =
    getEnvVar('GRADIAN_HUB_INTERNAL_API_KEY') ??
    getEnvVar('HUB_HTTP_INTERNAL_API_KEY');
  const value = hub?.trim();
  return value || undefined;
}

/**
 * HMAC secret for record-scoped delegation acting-as proofs only.
 * Prefers GRADIAN_INTERNAL_API_KEY (Genora verifies with that), then Hub env as optional
 * alias (GRADIAN_HUB_INTERNAL_API_KEY / HUB_HTTP_INTERNAL_API_KEY). Never Flow-only keys.
 *
 * Production: set GRADIAN_INTERNAL_API_KEY to the Genora/Hub/Integration shared secret.
 * Hub/Integration dedicated envs are optional aliases of the same value.
 * Do not reuse this getter for S2S `x-internal-api-key` (use getServiceInternalApiKey).
 */
export function getDelegationActingAsMintSecret(): string | undefined {
  const shared = process.env.GRADIAN_INTERNAL_API_KEY?.trim();
  if (shared) return shared;
  return getDelegationActingAsHubMintSecret() || undefined;
}

/** Which env supplied the mint secret. Never includes the secret value. */
export function getDelegationActingAsMintSecretSource(): DelegationActingAsMintSecretSource {
  if (process.env.GRADIAN_INTERNAL_API_KEY?.trim()) return 'GRADIAN_INTERNAL_API_KEY';
  if (getDelegationActingAsHubMintSecret()) return 'GRADIAN_HUB_INTERNAL_API_KEY';
  return 'none';
}

/**
 * Key for gradian-flow only. Prefer the Flow-specific env so the Genora/Hub/Integration
 * GRADIAN_INTERNAL_API_KEY does not override Flow's INTERNAL_API_KEY.
 */
export function getGradianFlowInternalApiKey(): string | undefined {
  const flowSpecific =
    getEnvVar('GRADIAN_FLOW_INTERNAL_API_KEY')?.trim() ||
    getEnvVar('INTERNAL_FLOW_API_KEY')?.trim();
  if (flowSpecific) return flowSpecific;
  return getServiceInternalApiKey();
}

/** @deprecated Use getGradianFlowInternalApiKey() — alias for backward-compatible imports. */
export const GRADIAN_FLOW_INTERNAL_API_KEY: string | undefined = getGradianFlowInternalApiKey();

/**
 * When false, non–system-admin users cannot create/edit delegations unless the
 * request tenant is listed in PROCESS_FLOW_USER_DELEGATION_TENANTS.
 * Incoming runtime (inbox expand, view-as, act-on-behalf) still honors active rows.
 * System admins are unaffected. Set via PROCESS_FLOW_USER_DELEGATION_ENABLED (server-only). Default: true.
 */
export function getProcessFlowUserDelegationEnabled(): boolean {
  if (typeof process === 'undefined') return true;
  return toBoolean(getEnvVar('PROCESS_FLOW_USER_DELEGATION_ENABLED'), true);
}

/**
 * Optional tenant allowlist for non-admin delegation CRUD (comma-separated hosts).
 * Example: `app1.cinnagen.com` or `app1,app1.cinnagen.com`.
 * When a request tenant matches, management is on even if the global flag is false.
 */
export function getProcessFlowUserDelegationTenants(): string[] {
  if (typeof process === 'undefined') return [];
  const raw = getEnvVar('PROCESS_FLOW_USER_DELEGATION_TENANTS');
  if (raw === undefined || raw === null || typeof raw !== 'string') return [];
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!trimmed) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const cleaned = part
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .split(':')[0];
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
  }
  return out;
}

/** Resolved once at module load; prefer {@link getProcessFlowUserDelegationEnabled} in gates. */
export const PROCESS_FLOW_USER_DELEGATION_ENABLED: boolean = getProcessFlowUserDelegationEnabled();

// ===========================================
// Gradian Hub (event routing service)
// ===========================================

export type HubDeployEnv = 'local' | 'staging' | 'prod';

function normalizeHubBaseUrl(raw?: string | null): string | undefined {
  const v = raw?.trim().replace(/\/+$/, '');
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  // Bare hostname (e.g. hub.app.cinnagen.com) → https
  return `https://${v}`;
}

export type HubBaseUrlResolution = {
  env: HubDeployEnv | 'default';
  /** Resolved primary base URL (may be undefined if nothing configured). */
  baseUrl?: string;
  /** Env var that supplied the URL (or docker fallback). */
  source: string;
  /** True when the env-specific var was empty and a shared/default URL was used. */
  usedFallback: boolean;
  /** Env-specific key that should be set for a distinct target. */
  preferredKey: string;
};

function hubEnvVarKey(env?: HubDeployEnv): string {
  if (env === 'staging') return 'GRADIAN_HUB_BASE_URL_STAGING';
  if (env === 'prod') return 'GRADIAN_HUB_BASE_URL_PROD';
  if (env === 'local') return 'GRADIAN_HUB_BASE_URL_LOCAL';
  return 'GRADIAN_HUB_BASE_URL';
}

/**
 * Resolve which Hub base URL the Dev Tools env picker will call.
 * Prefer env-specific GRADIAN_HUB_BASE_URL_{LOCAL|STAGING|PROD}; fall back to shared
 * GRADIAN_HUB_BASE_URL / INTERNAL only when the preferred key is unset (surfaced via usedFallback).
 */
export function resolveGradianHubBaseUrl(env?: HubDeployEnv): HubBaseUrlResolution {
  const preferredKey = hubEnvVarKey(env);
  const preferred = normalizeHubBaseUrl(getEnvVar(preferredKey));
  if (preferred) {
    return {
      env: env ?? 'default',
      baseUrl: preferred,
      source: preferredKey,
      usedFallback: false,
      preferredKey,
    };
  }

  const shared = normalizeHubBaseUrl(getEnvVar('GRADIAN_HUB_BASE_URL'));
  if (shared) {
    return {
      env: env ?? 'default',
      baseUrl: shared,
      source: 'GRADIAN_HUB_BASE_URL',
      usedFallback: preferredKey !== 'GRADIAN_HUB_BASE_URL',
      preferredKey,
    };
  }

  const internal = normalizeHubBaseUrl(getEnvVar('GRADIAN_HUB_BASE_URL_INTERNAL'));
  if (internal) {
    return {
      env: env ?? 'default',
      baseUrl: internal,
      source: 'GRADIAN_HUB_BASE_URL_INTERNAL',
      usedFallback: true,
      preferredKey,
    };
  }

  if (env === 'local' || !env) {
    return {
      env: env ?? 'default',
      baseUrl: 'http://gradian-hub:3010',
      source: 'docker-fallback',
      usedFallback: true,
      preferredKey,
    };
  }

  return {
    env,
    baseUrl: undefined,
    source: 'unset',
    usedFallback: true,
    preferredKey,
  };
}

/**
 * Primary hub base URL for the selected env.
 * Prefers GRADIAN_HUB_BASE_URL[_STAGING|_PROD|_LOCAL], then shared GRADIAN_HUB_BASE_URL / INTERNAL.
 */
export function getGradianHubBaseUrl(env?: HubDeployEnv): string | undefined {
  return resolveGradianHubBaseUrl(env).baseUrl;
}

/** Docker-network / in-cluster hub URL used when the primary base fails DNS. */
export function getGradianHubInternalBaseUrl(): string {
  return (
    normalizeHubBaseUrl(getEnvVar('GRADIAN_HUB_BASE_URL_INTERNAL')) ||
    'http://gradian-hub:3010'
  );
}

/**
 * Hub admin/proxy S2S key. Optional Hub-specific env, else canonical
 * {@link getServiceInternalApiKey} (Genora/Hub/Integration shared secret).
 * When both Hub and GI are set they must be the same value.
 */
export function getGradianHubInternalApiKey(): string | undefined {
  const hub =
    getEnvVar('GRADIAN_HUB_INTERNAL_API_KEY') ?? getEnvVar('HUB_HTTP_INTERNAL_API_KEY');
  const value = (hub ?? getServiceInternalApiKey())?.trim();
  return value || undefined;
}

// ===========================================
// Gradian AI platform
// ===========================================

/** Enabled by default; set GRADIAN_AI_ENABLED=false to disable gradian-ai routing. */
export function isGradianAiEnabled(): boolean {
  if (typeof process === 'undefined') return true;
  const serverFlag = process.env.GRADIAN_AI_ENABLED;
  if (serverFlag !== undefined && String(serverFlag).trim() !== '') {
    return toBoolean(serverFlag, true);
  }
  return toBoolean(process.env.NEXT_PUBLIC_GRADIAN_AI_ENABLED, true);
}

export function getGradianAiBaseUrl(): string | undefined {
  const u = process.env.GRADIAN_AI_URL || process.env.NEXT_PUBLIC_GRADIAN_AI_URL;
  return u && String(u).trim() ? String(u).trim().replace(/\/+$/, '') : undefined;
}

function looksLikeJwt(value: string): boolean {
  return value.startsWith('eyJ') && value.split('.').length === 3;
}

/** Read one key from project `.env` when process env was polluted (e.g. shell JWT). */
function readProjectDotEnvValue(key: string): string | undefined {
  if (typeof process === 'undefined' || typeof window !== 'undefined') return undefined;
  try {
     
    const fs = require('fs') as typeof import('fs');
     
    const path = require('path') as typeof import('path');
    const envPath = path.join(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return undefined;
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const eq = trimmed.indexOf('=');
      const name = trimmed.slice(0, eq).trim();
      if (name !== key) continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value.trim() || undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function getGradianAiServiceToken(): string | undefined {
  const token = process.env.GRADIAN_AI_SERVICE_TOKEN;
  const trimmed = token && String(token).trim() ? String(token).trim() : undefined;
  // Shell/Cursor often inject a user JWT into GRADIAN_AI_SERVICE_TOKEN; that
  // overrides Next `.env` and makes gradian-ai return 401 Invalid service token.
  if (trimmed && looksLikeJwt(trimmed)) {
    const fromDotEnv = readProjectDotEnvValue('GRADIAN_AI_SERVICE_TOKEN');
    if (fromDotEnv && !looksLikeJwt(fromDotEnv)) {
      console.warn(
        '[GRADIAN_AI_SERVICE_TOKEN] process env is a user JWT; using short secret from project .env instead.',
      );
      return fromDotEnv;
    }
    console.warn(
      '[GRADIAN_AI_SERVICE_TOKEN] looks like a user JWT (eyJ…). Clear shell env and restart: Remove-Item Env:GRADIAN_AI_SERVICE_TOKEN',
    );
  }
  return trimmed;
}

/**
 * Token gradian-ai presents when calling gradian-app internal routes
 * (`/api/internal/orchestration/realtime`, document-master realtime, etc.).
 * Prefer GRADIAN_APP_SERVICE_TOKEN; fall back to GRADIAN_AI_SERVICE_TOKEN when shared.
 */
export function getInboundGradianAppServiceToken(): string | undefined {
  const appToken = process.env.GRADIAN_APP_SERVICE_TOKEN;
  if (appToken && String(appToken).trim()) return String(appToken).trim();
  return getGradianAiServiceToken();
}

/** LangGraph SDK playground is proxied through gradian-ai at `/v1/langgraph/*`. */
export function getLangGraphProxyBaseUrl(): string | undefined {
  const base = getGradianAiBaseUrl();
  return base ? `${base}/v1/langgraph` : undefined;
}

/** @deprecated Use getLangGraphProxyBaseUrl() — LangGraph SDK is served via gradian-ai, not a separate port. */
export function getLangGraphServerUrl(): string | undefined {
  return getLangGraphProxyBaseUrl();
}

/** @deprecated Playground uses the BFF path `/api/ai/platform/langgraph`, not a direct server URL. */
export function getPublicLangGraphServerUrl(): string | undefined {
  return getLangGraphProxyBaseUrl();
}

export function isLangGraphServerEnabled(): boolean {
  return isGradianAiEnabled();
}

/** All AI platform features route through gradian-ai when GRADIAN_AI_ENABLED is true. */
export function isAiCatalogNative(): boolean {
  return isGradianAiEnabled();
}

export function isAiInvokeNative(): boolean {
  return isGradianAiEnabled();
}

export function isAiOrchestrationNative(): boolean {
  return isGradianAiEnabled();
}

/** True when the BFF reads agent catalog / invoke paths from gradian-ai. */
export function isGradianAiNativeCatalogActive(): boolean {
  return isGradianAiEnabled();
}

/**
 * Show the header AI badge when gradian-ai is enabled.
 * Uses NEXT_PUBLIC_* only so SSR and client hydration agree.
 * Enabled by default; set NEXT_PUBLIC_GRADIAN_AI_ENABLED=false to hide.
 */
export const GRADIAN_AI_BADGE_VISIBLE: boolean = (() => {
  if (typeof process === 'undefined') return true;
  return toBoolean(process.env.NEXT_PUBLIC_GRADIAN_AI_ENABLED, true);
})();

/**
 * Enable presence heartbeat (POST `/api/presence`, which embeds online `count`).
 * Client reads NEXT_PUBLIC_* only (inlined at build). Server may override via MONITOR_PRESENCE_COUNT.
 * Defaults to true when unset or empty.
 */
export function isMonitorPresenceCountEnabled(): boolean {
  if (typeof process === 'undefined') return true;
  const publicValue = process.env.NEXT_PUBLIC_MONITOR_PRESENCE_COUNT;
  if (publicValue !== undefined && String(publicValue).trim() !== '') {
    return toBoolean(publicValue, true);
  }
  return toBoolean(process.env.MONITOR_PRESENCE_COUNT, true);
}

/** @deprecated Prefer isMonitorPresenceCountEnabled() — kept for existing imports. */
export const MONITOR_PRESENCE_COUNT: boolean = isMonitorPresenceCountEnabled();

/**
 * Poll `/api/ai/platform/internal-health` and show the header Gradian AI badge.
 * Opt-in: unset / empty / null / false → disabled (no badge, no health calls).
 * Client needs `NEXT_PUBLIC_MONITOR_SERVICE_AI=true` at build time; server may use `MONITOR_SERVICE_AI`.
 */
export function resolveMonitorServiceAiEnabled(env: {
  NEXT_PUBLIC_MONITOR_SERVICE_AI?: string | null;
  MONITOR_SERVICE_AI?: string | null;
}): boolean {
  const publicValue = env.NEXT_PUBLIC_MONITOR_SERVICE_AI;
  if (publicValue !== undefined && publicValue !== null && String(publicValue).trim() !== '') {
    return toBoolean(publicValue, false);
  }
  return toBoolean(env.MONITOR_SERVICE_AI, false);
}

export function isMonitorServiceAiEnabled(): boolean {
  if (typeof process === 'undefined') return false;
  return resolveMonitorServiceAiEnabled({
    NEXT_PUBLIC_MONITOR_SERVICE_AI: process.env.NEXT_PUBLIC_MONITOR_SERVICE_AI,
    MONITOR_SERVICE_AI: process.env.MONITOR_SERVICE_AI,
  });
}

/** @deprecated Prefer isMonitorServiceAiEnabled() — kept for existing imports. */
export const MONITOR_SERVICE_AI: boolean = isMonitorServiceAiEnabled();

/**
 * Run the in-process Telegram ops-alert poller (reads `data/telegram-alerts.json`, sends via Bot API).
 * Server-only (`MONITOR_TELEGRAM_ALERTS`). Defaults to true when unset or empty.
 * Set false locally to skip poller ticks and outbound Telegram calls.
 */
export function isMonitorTelegramAlertsEnabled(): boolean {
  if (typeof process === 'undefined') return true;
  return toBoolean(process.env.MONITOR_TELEGRAM_ALERTS, true);
}

/** @deprecated Prefer isMonitorTelegramAlertsEnabled() — kept for existing imports. */
export const MONITOR_TELEGRAM_ALERTS: boolean = isMonitorTelegramAlertsEnabled();

export function isAiMemoryReadNative(): boolean {
  return isGradianAiEnabled();
}

export function isAiMemoryWriteNative(): boolean {
  return isGradianAiEnabled();
}

/** Full gradian-ai platform active (catalog, invoke, memory, orchestration). */
export function isFullAiMigrationActive(): boolean {
  return isGradianAiEnabled();
}

// ===========================================
// Convenience Exports
// ===========================================

export const DEMO_MODE_PARAMS = { DEMO_MODE } as const;
export const AD_MODE_PARAMS = { AD_MODE } as const;

