export const LOOKUP_CONTEXT_PASS_COMPANY_ID = 'PASS_COMPANY_ID';
export const LOOKUP_CONTEXT_PASS_USERNAME = 'PASS_USERNAME';
export const LOOKUP_CONTEXT_PASS_SEARCH_KEYWORD = 'PASS_SEARCH_KEYWORD';

/**
 * Company-scoped keys that stale clients may still append to lookup options/fetch.
 * Only forward these upstream when the lookup declares them in lookupParameters.
 */
export const LOOKUP_COMPANY_QUERY_PARAM_KEYS = [
  'CompanyUID',
  'CompanyID',
  'CompanyUIDs',
] as const;

/**
 * Body / SP keys that represent caller identity. Never trust client values for these
 * when the lookup is user-sensitive or the parameter uses PASS_USERNAME.
 */
export const LOOKUP_IDENTITY_ARG_KEYS = [
  'Username',
  'username',
  'UserName',
  'userName',
  'UserID',
  'UserId',
  'userId',
  'userid',
] as const;

const LOOKUP_IDENTITY_ARG_KEY_SET = new Set<string>(
  LOOKUP_IDENTITY_ARG_KEYS.map((key) => key.toLowerCase()),
);

export function isLookupIdentityArgKey(key: string): boolean {
  return LOOKUP_IDENTITY_ARG_KEY_SET.has(key.trim().toLowerCase());
}

export class LookupIdentityConflictError extends Error {
  readonly code = 'LOOKUP_IDENTITY_CONFLICT';
  readonly paramName: string;
  readonly authenticatedUsername: string;

  constructor(paramName: string, authenticatedUsername: string) {
    super(
      `Client-supplied identity parameter '${paramName}' conflicts with the authenticated user`,
    );
    this.name = 'LookupIdentityConflictError';
    this.paramName = paramName;
    this.authenticatedUsername = authenticatedUsername;
  }
}

export class LookupIdentityMissingError extends Error {
  readonly code = 'LOOKUP_IDENTITY_MISSING';

  constructor(message = 'Authenticated username is required for this lookup') {
    super(message);
    this.name = 'LookupIdentityMissingError';
  }
}

export type LookupContextTypeOption = {
  id?: string;
  value?: string;
  label?: string;
};

export type LookupParameterItem = {
  id?: string;
  values?: {
    name?: string;
    title?: string;
    isRequired?: boolean;
    /**
     * Stored as a single picker value `{ id }` or as `[{ id }]` depending on
     * form serialization. Both shapes are supported.
     */
    lookupContextType?: LookupContextTypeOption | LookupContextTypeOption[] | string | null;
  };
};

export type LookupContextQueryParams = Record<
  string,
  string | number | boolean | undefined | null
>;

export type LookupContextSource = {
  companyId?: string;
  username?: string;
  /**
   * PopupPicker / options `search` term. When a lookup parameter uses
   * PASS_SEARCH_KEYWORD, this value is copied into that parameter name for Orchid.
   */
  searchKeyword?: string;
};

type LookupContextTypeValues =
  NonNullable<LookupParameterItem['values']>['lookupContextType'];

export function getLookupContextTypeId(
  lookupContextType: LookupContextTypeValues,
): string | undefined {
  if (lookupContextType == null) return undefined;

  if (typeof lookupContextType === 'string') {
    const id = lookupContextType.trim();
    return id || undefined;
  }

  // Single picker object: `{ id: "PASS_COMPANY_ID", label: [...] }`
  if (!Array.isArray(lookupContextType)) {
    const id =
      (typeof lookupContextType.id === 'string' && lookupContextType.id.trim()) ||
      (typeof lookupContextType.value === 'string' && lookupContextType.value.trim()) ||
      '';
    return id || undefined;
  }

  const first = lookupContextType[0];
  if (first == null) return undefined;
  const id =
    (typeof first.id === 'string' && first.id.trim()) ||
    (typeof first.value === 'string' && first.value.trim()) ||
    '';
  return id || undefined;
}

/**
 * Parameter names whose lookupContextType matches `contextTypeId`.
 */
export function getLookupContextParamNames(
  lookupParameters: LookupParameterItem[] | undefined,
  contextTypeId: string,
): string[] {
  if (!Array.isArray(lookupParameters) || lookupParameters.length === 0) {
    return [];
  }
  const names: string[] = [];
  for (const param of lookupParameters) {
    const name = param?.values?.name?.trim();
    if (!name) continue;
    if (getLookupContextTypeId(param.values?.lookupContextType) === contextTypeId) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Parameter names whose lookupContextType is PASS_SEARCH_KEYWORD.
 */
export function getPassSearchKeywordParamNames(
  lookupParameters: LookupParameterItem[] | undefined,
): string[] {
  return getLookupContextParamNames(
    lookupParameters,
    LOOKUP_CONTEXT_PASS_SEARCH_KEYWORD,
  );
}

/**
 * Parameter names whose lookupContextType is PASS_USERNAME.
 * These must always be filled from the authenticated session, never the client body.
 */
export function getPassUsernameParamNames(
  lookupParameters: LookupParameterItem[] | undefined,
): string[] {
  return getLookupContextParamNames(lookupParameters, LOOKUP_CONTEXT_PASS_USERNAME);
}

function normalizeIdentityValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).trim().toLowerCase();
}

/**
 * Reject client-supplied PASS_USERNAME values that differ from the authenticated user.
 * Matching / empty client values are allowed (server will overwrite with JWT identity).
 */
export function assertNoConflictingPassUsername(
  body: Record<string, unknown>,
  lookupParameters: LookupParameterItem[] | undefined,
  authenticatedUsername: string | undefined,
): void {
  const auth = authenticatedUsername?.trim();
  if (!auth) return;

  const authNormalized = auth.toLowerCase();
  for (const name of getPassUsernameParamNames(lookupParameters)) {
    if (!Object.prototype.hasOwnProperty.call(body, name)) continue;
    const client = normalizeIdentityValue(body[name]);
    if (!client) continue;
    if (client !== authNormalized) {
      throw new LookupIdentityConflictError(name, auth);
    }
  }
}

/**
 * Drop legacy identity keys from user-sensitive lookup bodies.
 * Identity is applied upstream via JWT → SQL SESSION_CONTEXT instead.
 */
export function stripUserSensitiveIdentityArgs(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (isLookupIdentityArgKey(key)) continue;
    next[key] = value;
  }
  return next;
}

/**
 * Copy PopupPicker search into PASS_SEARCH_KEYWORD parameter names.
 * Always overwrites those keys from the current search term (search box is source of truth).
 */
export function applyPassSearchKeywordToQueryParams(
  queryParams: Record<string, string>,
  searchKeyword: string | undefined | null,
  lookupParameters: LookupParameterItem[] | undefined,
): void {
  const keyword = searchKeyword?.trim() ?? '';
  const names = getPassSearchKeywordParamNames(lookupParameters);
  for (const name of names) {
    if (keyword) {
      queryParams[name] = keyword;
    } else {
      delete queryParams[name];
    }
  }
}

/** Common body keys clients use for Orchid username SP params. */
export const LOOKUP_USERNAME_BODY_KEYS = ['Username', 'UserName'] as const;

/**
 * For user-sensitive lookups: never trust client Username.
 * - `mode: 'force'` — set PASS_USERNAME params + `Username` from JWT (overwrite spoof)
 * - `mode: 'strip'` — remove username keys (session-context-only SPs, e.g. salary slip)
 * When trusted username is missing in force mode, strip instead (fail closed).
 */
export function enforceTrustedUsernameOnLookupBody(
  body: Record<string, unknown>,
  lookupParameters: LookupParameterItem[] | undefined,
  trustedUsername: string | undefined,
  mode: 'force' | 'strip',
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...body };
  const passNames = getPassUsernameParamNames(lookupParameters);
  const keys = new Set<string>([...LOOKUP_USERNAME_BODY_KEYS, ...passNames]);
  const trusted = trustedUsername?.trim() || '';

  if (mode === 'strip' || !trusted) {
    for (const key of keys) {
      delete result[key];
    }
    return result;
  }

  for (const name of passNames) {
    result[name] = trusted;
  }
  // Salary Orchid SPs commonly expect `Username` even without PASS_USERNAME metadata.
  result.Username = trusted;
  if (Object.prototype.hasOwnProperty.call(result, 'UserName')) {
    result.UserName = trusted;
  }

  return result;
}

/**
 * Merge default lookup query params from lookupContextType
 * (PASS_COMPANY_ID / PASS_USERNAME / PASS_SEARCH_KEYWORD).
 *
 * - PASS_COMPANY_ID: explicit existing values win (multi-company pickers).
 * - PASS_USERNAME: authenticated `source.username` always wins (never trust client).
 * - PASS_SEARCH_KEYWORD: always follows the current search term when provided.
 */
export function buildDefaultLookupContextQueryParams(
  lookupParameters: LookupParameterItem[] | undefined,
  existing: LookupContextQueryParams | undefined,
  source: LookupContextSource,
): LookupContextQueryParams {
  const result: LookupContextQueryParams = { ...(existing ?? {}) };
  if (!Array.isArray(lookupParameters) || lookupParameters.length === 0) {
    return result;
  }

  for (const param of lookupParameters) {
    const name = param?.values?.name?.trim();
    if (!name) continue;

    const contextTypeId = getLookupContextTypeId(param.values?.lookupContextType);

    // Search box is authoritative for PASS_SEARCH_KEYWORD on every request.
    if (contextTypeId === LOOKUP_CONTEXT_PASS_SEARCH_KEYWORD) {
      if (source.searchKeyword !== undefined) {
        const keyword = source.searchKeyword?.trim() ?? '';
        if (keyword) {
          result[name] = keyword;
        } else {
          delete result[name];
        }
      }
      continue;
    }

    // Authenticated identity is authoritative for PASS_USERNAME on every request.
    if (contextTypeId === LOOKUP_CONTEXT_PASS_USERNAME) {
      const username = source.username?.trim();
      if (username) {
        result[name] = username;
      } else {
        delete result[name];
      }
      continue;
    }

    const current = result[name];
    if (current !== undefined && current !== null && String(current).trim() !== '') {
      continue;
    }

    if (contextTypeId === LOOKUP_CONTEXT_PASS_COMPANY_ID) {
      const companyId = source.companyId?.trim();
      if (companyId) {
        result[name] = companyId;
      }
    }
  }

  return result;
}

/**
 * Drop company query/body keys that the lookup does not declare.
 * When `lookupParameters` is unknown (`undefined`), leave the body unchanged.
 * When it is loaded (including `[]`), strip undeclared CompanyUID/CompanyID/CompanyUIDs
 * so Orchid does not 400 on "Unknown parameter".
 */
export function stripUndeclaredCompanyLookupParams(
  body: Record<string, unknown>,
  lookupParameters: LookupParameterItem[] | undefined,
): Record<string, unknown> {
  if (lookupParameters === undefined) return body;

  const declared = new Set<string>();
  for (const param of lookupParameters) {
    const name = param?.values?.name?.trim();
    if (name) declared.add(name);
  }

  const result: Record<string, unknown> = { ...body };
  for (const key of LOOKUP_COMPANY_QUERY_PARAM_KEYS) {
    if (Object.prototype.hasOwnProperty.call(result, key) && !declared.has(key)) {
      delete result[key];
    }
  }
  return result;
}

/** Extract lookup id from `/api/lookups/options/[lookup-id]` URLs. */
export function parseLookupIdFromOptionsUrl(sourceUrl?: string | null): string | null {
  if (!sourceUrl || typeof sourceUrl !== 'string') return null;
  const match = sourceUrl.match(/\/api\/lookups\/options\/([^/?]+)/);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}
