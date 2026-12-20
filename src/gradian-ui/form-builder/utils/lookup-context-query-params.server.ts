import type { NextRequest } from 'next/server';
import { isDemoModeEnabled } from '@/app/api/data/utils';
import {
  decodeTokenWithoutVerification,
  extractTokenFromHeader,
} from '@/domains/auth/utils/jwt.util';
import { readSchemaData } from '@/gradian-ui/shared/domain/utils/data-storage.util';
import { fetchRemoteSchemaRecordByIdRequireAvailable } from '@/domains/auth/server/fetch-remote-schema-list';
import {
  isHrSalaryLookupId,
  isHrSalarySlipLookupId,
} from '@/domains/hr/constants';
import {
  assertNoConflictingPassUsername,
  buildDefaultLookupContextQueryParams,
  enforceTrustedUsernameOnLookupBody,
  getPassSearchKeywordParamNames,
  getPassUsernameParamNames,
  LookupIdentityMissingError,
  stripUndeclaredCompanyLookupParams,
  stripUserSensitiveIdentityArgs,
  type LookupContextQueryParams,
  type LookupParameterItem,
  type LookupContextSource,
} from './lookup-context-query-params.util';

export type LookupExecutionHints = {
  parameters: LookupParameterItem[] | undefined;
  isUserSensitive: boolean;
};

function usernameFromJwtPayload(payload: Record<string, unknown> | null | undefined): string | undefined {
  if (!payload) return undefined;
  for (const key of ['username', 'preferred_username', 'unique_name', 'user_name']) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function resolveUsernameFromAccessToken(request: NextRequest): string | undefined {
  const headerToken = extractTokenFromHeader(request.headers.get('authorization'));
  if (!headerToken) return undefined;
  try {
    const decoded = decodeTokenWithoutVerification(headerToken) as Record<string, unknown>;
    return usernameFromJwtPayload(decoded);
  } catch {
    return undefined;
  }
}

/** Lookup parameter schemas change rarely; avoid a Genora GET on every /lookups/fetch. */
const LOOKUP_PARAMETERS_TTL_MS = 5 * 60 * 1000;

type LookupParametersCacheEntry = {
  hints: LookupExecutionHints;
  expiresAt: number;
};

const lookupParametersByIdCache = new Map<string, LookupParametersCacheEntry>();
const lookupParametersInflight = new Map<string, Promise<LookupExecutionHints>>();

/** Test / admin helper — clears the process-local lookupParameters TTL cache. */
export function clearLookupParametersCache(): void {
  lookupParametersByIdCache.clear();
  lookupParametersInflight.clear();
}

function parseIsUserSensitive(lookup: Record<string, unknown> | null | undefined): boolean {
  if (!lookup) return false;
  const raw = lookup.isUserSensitive;
  return raw === true || raw === 'true' || raw === 1 || raw === '1';
}

async function loadLookupExecutionHintsUncached(
  lookupId: string,
  request?: NextRequest | null,
): Promise<LookupExecutionHints> {
  if (isDemoModeEnabled()) {
    const lookups = readSchemaData<any>('lookups');
    const lookup = lookups.find((entry: { id?: string }) => entry?.id === lookupId);
    const params = lookup?.lookupParameters;
    return {
      parameters: Array.isArray(params) ? (params as LookupParameterItem[]) : undefined,
      isUserSensitive: parseIsUserSensitive(lookup),
    };
  }

  if (!request) {
    return { parameters: undefined, isUserSensitive: false };
  }

  const lookup = await fetchRemoteSchemaRecordByIdRequireAvailable(
    request,
    'lookups',
    lookupId,
  );
  const params = lookup?.lookupParameters;
  return {
    parameters: Array.isArray(params) ? (params as LookupParameterItem[]) : undefined,
    isUserSensitive: parseIsUserSensitive(lookup as Record<string, unknown> | null | undefined),
  };
}

/** Demo: local all-data.json. Live: Genora lookups row (TTL-cached per process). */
export async function readLookupExecutionHintsById(
  lookupId: string,
  request?: NextRequest | null,
): Promise<LookupExecutionHints> {
  const id = lookupId?.trim();
  if (!id) {
    return { parameters: undefined, isUserSensitive: false };
  }

  const now = Date.now();
  const cached = lookupParametersByIdCache.get(id);
  if (cached && cached.expiresAt > now) {
    return cached.hints;
  }

  const existing = lookupParametersInflight.get(id);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const hints = await loadLookupExecutionHintsUncached(id, request);
      lookupParametersByIdCache.set(id, {
        hints,
        expiresAt: Date.now() + LOOKUP_PARAMETERS_TTL_MS,
      });
      return hints;
    } catch {
      // Negative-cache briefly so a flaky Genora hop does not serialize every fetch.
      const hints: LookupExecutionHints = {
        parameters: undefined,
        isUserSensitive: false,
      };
      lookupParametersByIdCache.set(id, {
        hints,
        expiresAt: Date.now() + 30_000,
      });
      return hints;
    } finally {
      lookupParametersInflight.delete(id);
    }
  })();

  lookupParametersInflight.set(id, promise);
  return promise;
}

/** @deprecated Prefer {@link readLookupExecutionHintsById}. */
export async function readLookupParametersById(
  lookupId: string,
  request?: NextRequest | null,
): Promise<LookupParameterItem[] | undefined> {
  const hints = await readLookupExecutionHintsById(lookupId, request);
  return hints.parameters;
}

export function resolveLookupContextSourceFromRequest(
  request: NextRequest,
  userId?: string,
  options?: { searchKeyword?: string | null },
): LookupContextSource {
  const companyId =
    request.headers.get('x-company-id')?.trim() ||
    request.headers.get('X-Company-Id')?.trim() ||
    request.nextUrl.searchParams.get('companyIds')?.split(',')[0]?.trim() ||
    undefined;

  let username: string | undefined;
  if (userId && isDemoModeEnabled()) {
    try {
      const users = readSchemaData<any>('users');
      const user = users.find((entry: { id?: string }) => entry?.id === userId);
      if (user?.username) {
        username = String(user.username);
      }
    } catch {
      // ignore
    }
  }
  // Live sessions: PASS_USERNAME must come from the access token (demo path above only).
  if (!username) {
    username = resolveUsernameFromAccessToken(request);
  }

  const searchFromQuery = request.nextUrl.searchParams.get('search')?.trim() || undefined;
  const searchKeyword =
    options?.searchKeyword !== undefined && options.searchKeyword !== null
      ? String(options.searchKeyword).trim()
      : searchFromQuery;

  return { companyId, username, searchKeyword };
}

/**
 * Apply PASS_COMPANY_ID / PASS_USERNAME / PASS_SEARCH_KEYWORD defaults to lookup fetch body (server).
 *
 * Security:
 * - PASS_USERNAME is always overwritten from the authenticated JWT (never client body).
 * - Conflicting client PASS_USERNAME values are rejected.
 * - User-sensitive lookups strip identity keys (Username/UserID/…) — Orchid uses SESSION_CONTEXT.
 * - HR salary lookups: client Username is never trusted — forced from JWT or stripped (slip).
 * - Missing JWT username fails closed when PASS_USERNAME or isUserSensitive requires it.
 *
 * Also strips undeclared CompanyUID/CompanyID/CompanyUIDs once lookupParameters are known
 * (including empty) so stale dashboard filter queryParams cannot 400 Orchid.
 */
export async function applyLookupContextDefaultsToBody(
  lookupId: string,
  body: Record<string, unknown>,
  request: NextRequest,
  userId?: string,
  options?: { searchKeyword?: string | null },
): Promise<Record<string, unknown>> {
  const hints = await readLookupExecutionHintsById(lookupId, request);
  const lookupParameters = hints.parameters;

  const source = resolveLookupContextSourceFromRequest(request, userId, {
    searchKeyword:
      options?.searchKeyword !== undefined
        ? options.searchKeyword
        : typeof body.search === 'string'
          ? body.search
          : undefined,
  });

  const passUsernameNames = getPassUsernameParamNames(lookupParameters);
  const requiresAuthenticatedUsername =
    hints.isUserSensitive ||
    passUsernameNames.length > 0 ||
    (isHrSalaryLookupId(lookupId) && !isHrSalarySlipLookupId(lookupId));

  if (requiresAuthenticatedUsername && !source.username?.trim()) {
    throw new LookupIdentityMissingError(
      hints.isUserSensitive
        ? 'User-sensitive lookup requires an authenticated username in the access token'
        : 'Authenticated username is required for this lookup',
    );
  }

  // Reject spoofed PASS_USERNAME before merge so logs/metrics see the conflict.
  assertNoConflictingPassUsername(body, lookupParameters, source.username);

  let result: Record<string, unknown> = { ...body };

  if (hints.isUserSensitive) {
    result = stripUserSensitiveIdentityArgs(result);
  }

  if (lookupParameters?.length) {
    const existing: LookupContextQueryParams = {};
    for (const [key, value] of Object.entries(result)) {
      if (value === undefined || value === null) continue;
      existing[key] =
        typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
          ? value
          : String(value);
    }

    const merged = buildDefaultLookupContextQueryParams(lookupParameters, existing, source);
    const searchParamNames = new Set(getPassSearchKeywordParamNames(lookupParameters));
    const usernameParamNames = new Set(passUsernameNames);

    for (const [key, value] of Object.entries(merged)) {
      if (searchParamNames.has(key) || usernameParamNames.has(key)) {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
          result[key] = value;
        } else {
          delete result[key];
        }
        continue;
      }
      if (result[key] === undefined || result[key] === null || String(result[key]).trim() === '') {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
          result[key] = value;
        }
      }
    }
  }

  if (isHrSalaryLookupId(lookupId)) {
    result = enforceTrustedUsernameOnLookupBody(
      result,
      lookupParameters,
      source.username,
      isHrSalarySlipLookupId(lookupId) ? 'strip' : 'force',
    );
  }

  return stripUndeclaredCompanyLookupParams(result, lookupParameters);
}
