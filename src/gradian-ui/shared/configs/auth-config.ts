// Authentication Configuration
// Supports environment variable overrides for sensitive values

/** Must match `defaultAuthConfig.JWT_SECRET`; used to refuse verify/sign with the placeholder. */
export const INSECURE_JWT_SECRET_PLACEHOLDER = 'your-default-secret-key-change-in-production';

/** @deprecated Alias of {@link INSECURE_JWT_SECRET_PLACEHOLDER} (plan 005 name). */
export const INSECURE_DEFAULT_JWT_SECRET_PLACEHOLDER = INSECURE_JWT_SECRET_PLACEHOLDER;

export interface JwtVerificationConfig {
  jwksUrl?: string;
  issuer?: string;
  audience?: string;
}

export interface AuthConfig {
  JWT_SECRET: string;
  ACCESS_TOKEN_COOKIE: string;
  REFRESH_TOKEN_COOKIE: string;
  SESSION_TOKEN_COOKIE: string;
  USER_SESSION_ID_COOKIE: string;
  USERS_API_PATH: string;
  ERROR_MESSAGES: {
    USER_NOT_FOUND: string;
    INVALID_PASSWORD: string;
    INVALID_TOKEN: string;
    MISSING_TOKEN: string;
    TOKEN_EXPIRED: string;
    UNAUTHORIZED: string;
    LOGIN_REQUIRED: string;
  };
}

// Fields that must never be exposed in detail responses per schema
export const SENSITIVE_DETAIL_FIELDS: Record<string, Set<string>> = {
  users: new Set(['password']),
};

// Default authentication configuration
const defaultAuthConfig: AuthConfig = {
  JWT_SECRET: INSECURE_JWT_SECRET_PLACEHOLDER,
  ACCESS_TOKEN_COOKIE: 'access_token',
  REFRESH_TOKEN_COOKIE: 'refresh_token',
  SESSION_TOKEN_COOKIE: 'session_token',
  USER_SESSION_ID_COOKIE: 'user_session_id',
  USERS_API_PATH: '/api/data/users',
  ERROR_MESSAGES: {
    USER_NOT_FOUND: 'User does not exist',
    INVALID_PASSWORD: 'Password is incorrect',
    INVALID_TOKEN: 'Invalid or expired token',
    MISSING_TOKEN: 'Authentication token is required',
    TOKEN_EXPIRED: 'Token has expired',
    UNAUTHORIZED: 'Unauthorized access',
    LOGIN_REQUIRED: 'Please log in to continue',
  },
};

// Load configuration with environment variable overrides
function loadAuthConfig(): AuthConfig {
  const config = { ...defaultAuthConfig };

  // Override with environment variables if present
  if (typeof process !== 'undefined') {
    if (process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET) {
      config.JWT_SECRET = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET || config.JWT_SECRET;
    }
  }

  return config;
}

export const AUTH_CONFIG = loadAuthConfig();

function loadJwtVerificationConfig(): JwtVerificationConfig {
  if (typeof process === 'undefined') {
    return {};
  }
  const jwksUrl =
    process.env.AUTH_JWT_JWKS_URL?.trim() ||
    process.env.AUTH_OIDC_JWKS_URI?.trim() ||
    undefined;
  const issuer = process.env.AUTH_JWT_ISSUER?.trim() || undefined;
  const audience = process.env.AUTH_JWT_AUDIENCE?.trim() || undefined;
  return { jwksUrl, issuer, audience };
}

export const JWT_VERIFICATION = loadJwtVerificationConfig();

export function isInsecureDefaultJwtSecret(secret: string | undefined | null): boolean {
  const trimmed = secret?.trim() ?? '';
  return trimmed.length === 0 || trimmed === INSECURE_JWT_SECRET_PLACEHOLDER;
}

/**
 * True when API JWT verify can run via Octa (AUTH_PUBLIC_KEY / JWT_PUBLIC_KEY,
 * JWKS URL, or URL_AUTHENTICATION for GET /validate). Never HS256 JWT_SECRET alone.
 */
export function isJwtVerificationConfigured(): boolean {
  if (JWT_VERIFICATION.jwksUrl) {
    return true;
  }
  if (typeof process === 'undefined') {
    return false;
  }
  if (process.env.AUTH_PUBLIC_KEY?.trim() || process.env.JWT_PUBLIC_KEY?.trim()) {
    return true;
  }
  const authBase =
    process.env.URL_AUTHENTICATION?.trim() || process.env.NEXTAUTH_URL?.trim();
  return Boolean(authBase);
}

// Public pages that don't require authentication
// These pages are accessible without authentication
// Supports exact matches and prefix patterns (e.g., /authentication/*)
export const PUBLIC_PAGES: string[] = [
  // Authentication pages
  '/authentication',
  /** Short alias — redirects to `/authentication/login`; must stay public for returnUrl. */
  '/login',
  
  // Form embed page - needs to be public for external embedding
  '/forms/embed',
  
  // Markdown renderer - public documentation pages
  '/render/md',

  // Standalone dashboard tile render (server layout still enforces login when REQUIRE_LOGIN)
  '/render/dashboard',

  // Public marketing / intro pages (outside authenticated app shell)
  '/intro',
  
  // Health check pages
  '/health',

  // URL security block page (must stay public)
  '/security/blocked',
];

/** True when pathname is a public page (exact match or prefix). */
export function isPublicPath(pathname: string): boolean {
  for (const publicPage of PUBLIC_PAGES) {
    if (pathname === publicPage) return true;
    if (pathname.startsWith(`${publicPage}/`)) return true;
  }
  return false;
}

// Routes excluded from login requirements (API routes only)
// These API routes are accessible without authentication
// Supports exact matches and wildcard patterns (e.g., /api/auth/*)
export const EXCLUDED_LOGIN_ROUTES: string[] = [
  // API auth routes (login, logout, token refresh, etc.)
  '/api/auth/*',

  /** Public: whether self-service sign-up is enabled for the resolved tenant (no catalog leak). */
  '/api/system-features/sign-up-allowed',
  
  // API health routes
  '/api/health',
  '/api/health/*',

  // Service-to-service (gradian-ai ↔ app); handlers enforce requireGradianAiServiceAuth.
  '/api/internal/*',
];

// Routes forbidden in production environment
export const FORBIDDEN_ROUTES_PRODUCTION: string[] = [];

/**
 * Routes that require System Administrator entity type (see `canAccessSystemAdminRoute`).
 * Access is enforced by SystemAdminRouteGuard in the app layout.
 * Use pathname prefix or exact path (e.g. '/api-docs' matches /api-docs and /api-docs/*).
 */
export const SYSTEM_ADMIN_ROUTES: string[] = [
  '/api-docs',
  '/ai/platform',
  '/builder',
  '/dev-tools',
  '/process-flow/admin',
  '/integrations',
];

/**
 * Data schemas that were historically restricted to System Administrators.
 * Access is now determined dynamically by `schemaType === "system"` (see
 * `checkSchemaAccess` and `forbidSystemSchemaMutation`). This list is retained
 * for documentation and backward-compatible imports only.
 */
export const SYSTEM_ADMIN_SCHEMAS: string[] = [
  'system-features',
  'schemas',
  'parameter-groups',
  'parameter-items',
  'application-config',
  'schema-content-types',
  'companies',
  'relation-types',
  'tenants',
  'user-roles',
  'business-areas',
  'applications',
  'users',
  'servers',
  'databases',
  'url-repositories',
  'integrations',
  'logical-operators',
  'aggregation-types',
  'app-permissions',
  'app-access-policies',
  'menu-items',
  'reset-password-form',
  'dynamic-queries',
  'page-metadata-editor-form',
  'lookups'
];

/**
 * System Administrator schemas that are READ-ONLY through the UI.
 * Even users with the System Administrator role cannot create, update, or
 * delete records for these schemas via the application; they must be edited
 * directly in the underlying JSON / source-of-truth files.
 *
 * Mutation requests (POST/PUT/PATCH/DELETE) targeting these schemas are
 * rejected by the data API in BOTH demo and live mode.
 */
export const READONLY_SYSTEM_SCHEMAS: string[] = [
  'system-features',
];

/**
 * System-type schemas that store user-authored content (not catalog metadata).
 * Authenticated callers may mutate these in production; per-row ACL is enforced
 * by the schema / access helpers (e.g. whiteboard ACL), not by the system-schema gate.
 */
export const USER_CONTENT_SYSTEM_SCHEMAS: string[] = [
  'whiteboards',
  'graph-designers',
  'template-designers',
  'template-designer-sections',
  'template-section-fills',
  'surveys',
  'survey-responses',
  'timesheets',
];

/**
 * Temporary allowlist: when DEMO_MODE is false, these usernames may **use** every AI agent
 * in AI Builder / chat (invoke), regardless of RESTRICT_AI_ROLES or agent Security ACL.
 * Does **not** grant agent catalog edit / management.
 * Match is case-insensitive against `user.username`.
 */
export const TEMP_AI_BUILDER_USERS: readonly string[] = [
  'hamedifarh',
  'tarahomim',
  'davoudim',
  'mohammadikhanim',
  'tehranih',
  'sayarie',
  'farahanim',
  'cheraghia',
  'taghipouram',
  'hosseinpourg',
  'shaterianm',
  'noorim',
  'montajabim',
  'mirkhanim',
  'hiraadn',
  'bastamin',
  'salamiann',
  'shahrim',
  'heydarim',
  'eskasha',
  'parsah',
] as const;

const TEMP_AI_BUILDER_USER_SET = new Set(
  TEMP_AI_BUILDER_USERS.map((u) => u.trim().toLowerCase()).filter(Boolean),
);

/** True when username is on the temporary AI Builder use-all-agents allowlist. */
export function isTempAiBuilderUsername(username: string | null | undefined): boolean {
  if (!username || typeof username !== 'string') return false;
  const key = username.trim().toLowerCase();
  return key.length > 0 && TEMP_AI_BUILDER_USER_SET.has(key);
}

