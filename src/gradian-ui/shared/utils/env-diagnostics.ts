import { LOG_CONFIG, LogType } from '../configs/log-config';
import { loggingCustom } from './logging-custom';
import { maskEnvValue } from './mask-env-value';

export type EnvDiagnosticsSurface = 'server' | 'client';

/**
 * Static reads so Next.js can inline each NEXT_PUBLIC_* in the client bundle.
 * Add new keys here and in ci/env-variables.yml (build scope) + Dockerfile ARG/ENV.
 */
function readMonitoredPublicEnv(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_ENABLE_LOGGING: process.env.NEXT_PUBLIC_ENABLE_LOGGING,
    NEXT_PUBLIC_ENABLE_ENV_LOG: process.env.NEXT_PUBLIC_ENABLE_ENV_LOG,
    NEXT_PUBLIC_ENCRYPTION_KEY: process.env.NEXT_PUBLIC_ENCRYPTION_KEY,
    NEXT_PUBLIC_SKIP_KEY: process.env.NEXT_PUBLIC_SKIP_KEY,
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE,
    NEXT_PUBLIC_DEFAULT_DOMAIN: process.env.NEXT_PUBLIC_DEFAULT_DOMAIN,
    NEXT_PUBLIC_DEFAULT_TENANT: process.env.NEXT_PUBLIC_DEFAULT_TENANT,
    NEXT_PUBLIC_DEFAULT_TENANT_DOMAIN: process.env.NEXT_PUBLIC_DEFAULT_TENANT_DOMAIN,
    NEXT_PUBLIC_DEFAULT_LANGUAGE: process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE,
    DEFAULT_LANGUAGE: process.env.DEFAULT_LANGUAGE,
    NEXT_PUBLIC_AVAILABLE_LANGUAGES: process.env.NEXT_PUBLIC_AVAILABLE_LANGUAGES,
    NEXT_PUBLIC_CLIENT_ID: process.env.NEXT_PUBLIC_CLIENT_ID,
    NEXT_PUBLIC_SECRET_KEY: process.env.NEXT_PUBLIC_SECRET_KEY,
    NEXT_PUBLIC_SCHEMA_API_BASE: process.env.NEXT_PUBLIC_SCHEMA_API_BASE,
    NEXT_PUBLIC_URL_SCHEMA_CRUD: process.env.NEXT_PUBLIC_URL_SCHEMA_CRUD,
    NEXT_PUBLIC_URL_DATA_CRUD: process.env.NEXT_PUBLIC_URL_DATA_CRUD,
    NEXT_PUBLIC_URL_SYNC_MAIL_TEMPLATE: process.env.NEXT_PUBLIC_URL_SYNC_MAIL_TEMPLATE,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_DEBUG_FORM_MODAL: process.env.NEXT_PUBLIC_DEBUG_FORM_MODAL,
    NEXT_PUBLIC_DEMO_USER_ID: process.env.NEXT_PUBLIC_DEMO_USER_ID,
    NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT,
    NEXT_PUBLIC_REALTIME_BASE_URL: process.env.NEXT_PUBLIC_REALTIME_BASE_URL,
    NEXT_PUBLIC_CONTENT_TYPE_SOURCE: process.env.NEXT_PUBLIC_CONTENT_TYPE_SOURCE,
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION,
    NEXT_PUBLIC_TTS_FETCH_TIMEOUT_MS: process.env.NEXT_PUBLIC_TTS_FETCH_TIMEOUT_MS,
  };
}

/** Server-only vars (not inlined in the browser bundle). */
function readMonitoredServerEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: process.env.NODE_ENV,
    ENABLE_LOGGING: process.env.ENABLE_LOGGING,
    REQUIRE_LOGIN: process.env.REQUIRE_LOGIN,
    URL_SCHEMA_CRUD: process.env.URL_SCHEMA_CRUD,
    URL_DATA_CRUD: process.env.URL_DATA_CRUD,
    URL_LOOKUP_CRUD: process.env.URL_LOOKUP_CRUD,
  };
}

let loggedSurfaces = new Set<EnvDiagnosticsSurface>();

/**
 * Log monitored environment variables once on the server (instrumentation startup).
 * Client surface is intentionally a no-op — do not dump env into the browser console.
 * Enable via ENV_LOG (default in development, or NEXT_PUBLIC_ENABLE_ENV_LOG / ENABLE_LOGGING).
 */
export function logEnvDiagnostics(surface: EnvDiagnosticsSurface): void {
  if (surface === 'client') {
    return;
  }
  if (!LOG_CONFIG[LogType.ENV_LOG]) {
    return;
  }
  if (loggedSurfaces.has(surface)) {
    return;
  }
  loggedSurfaces.add(surface);

  const publicEnv = readMonitoredPublicEnv();
  const lines: string[] = [`surface=${surface}`, `nodeEnv=${process.env.NODE_ENV ?? '<unknown>'}`];

  for (const [name, value] of Object.entries(publicEnv).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`${name}=${maskEnvValue(name, value)}`);
  }

  for (const [name, value] of Object.entries(readMonitoredServerEnv()).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    lines.push(`${name}=${maskEnvValue(name, value)}`);
  }

  loggingCustom(LogType.ENV_LOG, 'info', lines.join('\n'));
}

/** Reset guard (tests only). */
export function resetEnvDiagnosticsForTests(): void {
  loggedSurfaces = new Set();
}
