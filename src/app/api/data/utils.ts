import { NextRequest, NextResponse } from 'next/server';

import {
  attachGradianFlowMetaToResponse,
  withGradianFlowMeta,
} from '@/app/api/_utils/gradian-flow-proxy';
import {
  DEMO_MODE,
  DEFAULT_TENANT,
  getAllowChangeTenantDomains,
  getDelegationActingAsMintSecret,
  getDelegationActingAsMintSecretSource,
  getGradianFlowBaseUrl,
  getGradianFlowInternalApiKey,
  getServiceInternalApiKey,
  resolveDataCrudBaseUrlForProxy,
} from '@/gradian-ui/shared/configs/env-config';
import { LOG_CONFIG, LogType } from '@/gradian-ui/shared/configs/log-config';
import { formatApiRouteLabelFromRequest } from '@/gradian-ui/shared/infrastructure/request-log-context';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { resolveTrustedTenantDomain } from '@/gradian-ui/shared/utils/tenant-hostname.util';
import { extractTokenFromCookies, extractTokenFromHeader } from '@/domains/auth';
import { AUTH_CONFIG, READONLY_SYSTEM_SCHEMAS, USER_CONTENT_SYSTEM_SCHEMAS } from '@/gradian-ui/shared/configs/auth-config';
import {
  getResolvedAccessTokenForProxy,
  refreshAccessTokenUsingCookie,
} from '@/gradian-ui/shared/utils/api-auth.util';
import {
  classifyRefreshNull,
  emitUpstreamJwtRetryClassification,
  withAuthRetryHeader,
  type AuthRetryHeaderValue,
} from '@/domains/auth/server/upstream-jwt-retry.server';
import { findSchemaById, getSchemaById } from '@/gradian-ui/schema-manager/utils/schema-registry.server';
import { isSystemTypeSchema } from '@/gradian-ui/schema-manager/utils/schema-type.util';
import { canSystemAdminCrudSystemSchemaInProduction } from '@/gradian-ui/shared/utils/access-control';
import { loadUserForAccessControl } from '@/domains/auth/server/load-user-for-access-control.server';
import { hardenInputPayload } from '@/app/api/_utils/unified-data-hardening';
import { normalizeApiErrorMessage } from '@/gradian-ui/shared/utils/api-error-message.util';
import { buildLookupUpstreamHeaders } from '@/app/api/lookups/utils/lookup-fetch';
import {
  isPaginationMetaShape,
  normalizePaginationMeta,
  withStatusCode,
} from '@/gradian-ui/shared/utils/pagination-utils';
import { maskHeadersForLog } from '@/gradian-ui/shared/utils/mask-headers-for-log.util';
import {
  CREATOR_COST_CENTER_WRITE_HEADER,
  CRUD_SOURCE_PARENT_INSTANCE_HEADER,
  CRUD_SOURCE_PARENT_SCHEMA_HEADER,
  CRUD_SOURCE_STAMP_WRITE_HEADER,
  evaluateCrudSourceMutationGuard,
  parseCrudSourceInstanceStamp,
} from '@/gradian-ui/schema-manager/utils/crud-source-schema.util';

/** Parent→child mutation bypass / maintenance headers that must reach Genora. */
const CRUD_SOURCE_PROXY_FORWARD_HEADERS = [
  CRUD_SOURCE_PARENT_SCHEMA_HEADER,
  CRUD_SOURCE_PARENT_INSTANCE_HEADER,
  CRUD_SOURCE_STAMP_WRITE_HEADER,
  CREATOR_COST_CENTER_WRITE_HEADER,
] as const;

const TRUTHY_VALUES = new Set(['true', '1', 'yes', 'on']);

/** Used by data routes and proxy normalization for `includeAllFields=true` (skip hideInListView stripping). */
export const isTruthyQueryParam = (value: string | null | undefined): boolean =>
  TRUTHY_VALUES.has(String(value ?? '').trim().toLowerCase());

/** Default on; pass `includeFieldEnrichment=false` on list GET to skip picker/KV hydration. */
export const shouldIncludeFieldEnrichment = (value: string | null | undefined): boolean => {
  if (value === null || value === undefined || String(value).trim() === '') {
    return true;
  }
  return isTruthyQueryParam(value);
};

const getQueryParamFromTargetPath = (targetPathWithQuery: string, name: string): string | null => {
  const q = targetPathWithQuery.indexOf('?');
  if (q < 0) return null;
  return new URLSearchParams(targetPathWithQuery.slice(q + 1)).get(name);
};
const DATA_ROUTE_PREFIX = '/api/data';
const DATA_LIST_ARRAY_PATHS: Array<Array<string>> = [
  ['data'],
  ['data', 'data'],
  ['data', 'items'],
  ['data', 'result'],
  ['data', 'results'],
  ['items'],
  ['results'],
  ['result'],
  ['records'],
  ['rows'],
];
const DATA_OBJECT_PATHS: Array<Array<string>> = [
  ['data'],
  ['item'],
  ['result'],
  ['entity'],
  ['payload'],
];

type ProxyOptions = {
  body?: unknown;
  method?: string;
  headers?: HeadersInit;
  /** When true, response is returned as-is (no data envelope normalization). Used for engagement APIs. */
  skipNormalize?: boolean;
  /** When true, do not forward Authorization to the backend (e.g. lookup Orchid client credentials). */
  skipAuthorization?: boolean;
  /**
   * Prefer the incoming Authorization header for Genora (ask_graph S2S).
   * App validateToken can reject a still-valid user JWT (fingerprint/audience);
   * cookie refresh is unavailable on server-to-server calls — without this,
   * Genora runs as a non-admin principal and dataScope zeros list rows.
   */
  preferIncomingAuthorization?: boolean;
  /** When true, use Orchid lookup header contract (lookups only). */
  useLookupUpstreamHeaders?: boolean;
  /**
   * Service-to-service Genora calls (no user JWT): send `x-internal-api-key` and skip Authorization.
   * Used by `/api/internal/*` routes called from gradian-ai.
   */
  useInternalApiKey?: boolean;
  /**
   * When true, do not inject Redis view-as `x-data-scope-as-user-id`.
   * For System Admin chrome (e.g. view-as candidates) that must list as the actor.
   */
  skipViewAsDataScope?: boolean;
  /**
   * Record-scoped inbox delegation acting-as (BFF-minted HMAC). Never from the client.
   * Attached only on single-id GET/PUT/PATCH by the caller that verified Flow.
   */
  delegationActingAs?: {
    actorUserId: string;
    subjectUserId: string;
    schemaId: string;
    instanceId: string;
    delegationId?: string | null;
  };
};

type NormalizeContext = {
  method: string;
  status: number;
  targetPathWithQuery: string;
};

const MAX_LOG_LENGTH = 2000;

const stringifyForLog = (value: unknown): string => {
  try {
    if (typeof value === 'string') {
      return value;
    }
    // Single-line JSON keeps log output compact in the terminal.
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const truncateForLog = (value: string): string => {
  if (value.length <= MAX_LOG_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_LOG_LENGTH)}… (truncated)`;
};

export const isDemoModeEnabled = (): boolean => {
  // On server, use the loader to get fresh values from the file system
  if (typeof window === 'undefined') {
    try {
      return DEMO_MODE;
    } catch {
      // Fallback to static value
      return DEMO_MODE;
    }
  }
  // On client, use static value (client can fetch from API if needed)
  return DEMO_MODE;
};

export const isReadOnlySystemSchemaId = (schemaId: string | null | undefined): boolean =>
  Boolean(schemaId && READONLY_SYSTEM_SCHEMAS.includes(schemaId));

export const isUserContentSystemSchemaId = (schemaId: string | null | undefined): boolean =>
  Boolean(schemaId && USER_CONTENT_SYSTEM_SCHEMAS.includes(schemaId));

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Reject mutations targeting schemas that are read-only through the UI
 * (see `READONLY_SYSTEM_SCHEMAS`). These schemas can only be modified by
 * editing the underlying JSON / source-of-truth files; the API blocks
 * POST/PUT/PATCH/DELETE for them in BOTH demo and live mode regardless of
 * the caller's role (yes, even System Administrators).
 *
 * Returns a 403 NextResponse when the request must be blocked, otherwise
 * `null` to signal the route handler to proceed.
 */
export function forbidReadOnlySystemSchemaMutation(
  schemaId: string,
  method: string
): NextResponse | null {
  if (!isReadOnlySystemSchemaId(schemaId)) {
    return null;
  }

  return NextResponse.json(
    {
      success: false,
      error: `${method.toUpperCase()} is disabled for "${schemaId}". This schema is read-only through the UI; it can only be modified by editing its JSON / source-of-truth files.`,
    },
    { status: 403 },
  );
}

/**
 * Reject data mutations for protected system schemas.
 * - `READONLY_SYSTEM_SCHEMAS`: blocked in demo and live mode (JSON-only edits).
 * - `USER_CONTENT_SYSTEM_SCHEMAS` (whiteboards, graph-designers): allowed for
 *   authenticated users; row-level ACL is enforced separately.
 * - All other System-type schemas (`schemaType: "system"`): blocked in live mode unless
 *   `allowCrudInProduction` is true and the caller is a System Administrator;
 *   GET remains allowed so other services can read catalog data.
 */
export async function forbidSystemSchemaMutation(
  schemaId: string,
  method: string,
  options?: { request?: NextRequest; userId?: string },
): Promise<NextResponse | null> {
  const readOnlyResponse = forbidReadOnlySystemSchemaMutation(schemaId, method);
  if (readOnlyResponse) {
    return readOnlyResponse;
  }

  if (isUserContentSystemSchemaId(schemaId)) {
    return null;
  }

  if (isDemoModeEnabled() || !MUTATION_METHODS.has(method.toUpperCase())) {
    return null;
  }

  const loadedSchema = await findSchemaById(schemaId);
  if (!loadedSchema || !isSystemTypeSchema(loadedSchema)) {
    return null;
  }
  const schema = loadedSchema;

  if (options?.request) {
    const actorUserId = options.userId?.trim();
    let subjectUserId = actorUserId;
    if (actorUserId) {
      const { resolveSubjectUserId } = await import(
        '@/domains/auth/server/resolve-effective-session-user.server'
      );
      subjectUserId = await resolveSubjectUserId(options.request, actorUserId);
    }
    const user = subjectUserId
      ? await loadUserForAccessControl(options.request, subjectUserId)
      : null;
    if (canSystemAdminCrudSystemSchemaInProduction(schema, user)) {
      return null;
    }
  }

  return NextResponse.json(
    {
      success: false,
      error: `${method.toUpperCase()} is disabled for "${schemaId}". System schemas are read-only through the application in production; only GET is allowed.`,
    },
    { status: 403 },
  );
}

/**
 * Reject direct mutations on child schemas with sourceSchemaForCrud, or on
 * row-stamped instances, in demo mode. Live mode relies on genora's guard.
 */
export async function forbidCrudSourceChildMutation(
  schemaId: string,
  method: string,
  request?: NextRequest,
  options?: { entityId?: string; body?: Record<string, unknown> | null },
): Promise<NextResponse | null> {
  if (!isDemoModeEnabled() || !MUTATION_METHODS.has(method.toUpperCase())) {
    return null;
  }

  const schema = await findSchemaById(schemaId);
  const parentSchemaId = request?.headers.get(CRUD_SOURCE_PARENT_SCHEMA_HEADER)?.trim();
  const parentInstanceId =
    request?.headers.get(CRUD_SOURCE_PARENT_INSTANCE_HEADER)?.trim() || undefined;
  const stampWriteRaw = request?.headers.get(CRUD_SOURCE_STAMP_WRITE_HEADER)?.trim();
  const allowStampWrite =
    stampWriteRaw === '1' || stampWriteRaw?.toLowerCase() === 'true';
  const bypass =
    parentSchemaId || allowStampWrite
      ? {
          ...(parentSchemaId ? { parentSchemaId, parentInstanceId } : {}),
          ...(allowStampWrite ? { allowStampWrite: true } : {}),
        }
      : undefined;

  let instanceStamp = parseCrudSourceInstanceStamp(options?.body ?? null);

  const entityId = options?.entityId?.trim();
  const upper = method.toUpperCase();
  if (
    entityId &&
    (upper === 'PUT' || upper === 'PATCH' || upper === 'DELETE') &&
    !allowStampWrite
  ) {
    try {
      const { readAllData } = await import(
        '@/gradian-ui/shared/domain/utils/data-storage.util'
      );
      const allData = readAllData() as Record<string, unknown>;
      const rows = allData?.[schemaId];
      const row = Array.isArray(rows)
        ? (rows.find(
            (item) =>
              item &&
              typeof item === 'object' &&
              String((item as Record<string, unknown>).id) === entityId,
          ) as Record<string, unknown> | undefined)
        : undefined;
      const existingStamp = parseCrudSourceInstanceStamp(row ?? null);
      if (existingStamp) {
        instanceStamp = existingStamp;
      }
    } catch {
      // If the row cannot be loaded, fall through to schema-level checks only.
    }
  }

  if (!schema?.sourceSchemaForCrud?.trim() && !instanceStamp) {
    return null;
  }

  const guard = evaluateCrudSourceMutationGuard({
    schema,
    schemaId,
    bypass,
    instanceStamp,
  });
  if (guard.allowed) {
    return null;
  }

  return NextResponse.json(
    {
      success: false,
      error: `${method.toUpperCase()} ${guard.error}`,
    },
    { status: 403 },
  );
}

/**
 * Enrich entity with user objects for createdBy and updatedBy fields
 * Only in demo mode - replaces user IDs with whitelist user objects (no password/roles)
 * This function should only be called on the server side
 */
const AUDIT_USER_ENRICHMENT_KEYS = [
  'status',
  'username',
  'firstName',
  'lastName',
  'email',
  'postTitle',
  'id',
  'entityType',
  'relatedCompanies',
  'allTenants',
  'allCompanies',
] as const;

function toAuditUserEnrichment(
  user: Record<string, unknown> | null | undefined,
  fallbackId?: string | null,
): Record<(typeof AUDIT_USER_ENRICHMENT_KEYS)[number], unknown> {
  const src = user && typeof user === 'object' ? user : null;
  const idFromUser =
    src?.id != null
      ? String(src.id)
      : src?.userId != null
        ? String(src.userId)
        : null;
  const id =
    idFromUser ??
    (fallbackId != null && String(fallbackId).trim()
      ? String(fallbackId).trim()
      : null);

  return {
    status: Array.isArray(src?.status) ? src.status : [],
    username: src?.username ?? null,
    firstName: src?.firstName ?? null,
    lastName: src?.lastName ?? null,
    email: src?.email ?? null,
    postTitle: src?.postTitle ?? null,
    id,
    entityType: Array.isArray(src?.entityType) ? src.entityType : [],
    relatedCompanies: Array.isArray(src?.relatedCompanies)
      ? src.relatedCompanies
      : [],
    allTenants: src?.allTenants === true,
    allCompanies: src?.allCompanies === true,
  };
}

function isPlaceholderUserLabel(id: string, label: unknown): boolean {
  if (typeof label !== 'string') return true;
  const trimmed = label.trim();
  if (!trimmed) return true;
  return trimmed === id;
}

function hasMeaningfulUserDisplay(obj: Record<string, unknown>, id: string): boolean {
  if (obj.firstName != null || obj.lastName != null) return true;
  const label = typeof obj.label === 'string' ? obj.label.trim() : '';
  if (label && !isPlaceholderUserLabel(id, label)) return true;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (name && name !== id) return true;
  const email = typeof obj.email === 'string' ? obj.email.trim() : '';
  if (email && email !== id) return true;
  return false;
}

function enrichAssignedToValue(
  value: unknown,
  userMap: Map<string, any>,
): unknown {
  if (value == null || value === '') return value;

  const toOption = (item: unknown): unknown => {
    if (typeof item === 'string' || typeof item === 'number') {
      const id = String(item).trim();
      if (!id) return item;
      const user = userMap.get(id);
      return user ?? item;
    }
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const obj = item as Record<string, unknown>;
      const id = obj.id != null ? String(obj.id).trim() : '';
      if (!id) return item;
      if (hasMeaningfulUserDisplay(obj, id)) return item;
      const user = userMap.get(id);
      return user ? { ...user, ...obj, id } : item;
    }
    return item;
  };

  if (Array.isArray(value)) {
    return value.map(toOption);
  }
  return toOption(value);
}

async function buildDemoUserMap(): Promise<Map<string, any>> {
  const { readSchemaData } = await import('@/gradian-ui/shared/domain/utils/data-storage.util');
  const users = readSchemaData<any>('users');
  const userMap = new Map<string, any>();
  users.forEach((user: any) => {
    if (user && user.id) {
      const { password, ...userWithoutPassword } = user;
      userMap.set(user.id, userWithoutPassword);
    }
  });
  return userMap;
}

function enrichEntityWithUserMap(entity: any, userMap: Map<string, any>): any {
  const enriched = { ...entity };

  if (enriched.createdBy && typeof enriched.createdBy === 'string') {
    const user = userMap.get(enriched.createdBy);
    if (user) {
      enriched.createdBy = toAuditUserEnrichment(user, enriched.createdBy);
    }
  }

  if (enriched.updatedBy && typeof enriched.updatedBy === 'string') {
    const user = userMap.get(enriched.updatedBy);
    if (user) {
      enriched.updatedBy = toAuditUserEnrichment(user, enriched.updatedBy);
    }
  }

  const assignedToUserId =
    typeof enriched.assignedToUserId === 'string' ? enriched.assignedToUserId.trim() : '';
  enriched.assignedTo = enrichAssignedToValue(
    enriched.assignedTo ?? (assignedToUserId || undefined),
    userMap,
  );

  return enriched;
}

export async function enrichWithUsers(entity: any): Promise<any> {
  if (!isDemoModeEnabled() || typeof window !== 'undefined') {
    return entity;
  }

  try {
    return enrichEntityWithUserMap(entity, await buildDemoUserMap());
  } catch (error) {
    // If enrichment fails, return original entity
    loggingCustom(LogType.INFRA_LOG, 'warn', `[enrichWithUsers] Failed to enrich entity: ${error instanceof Error ? error.message : String(error)}`);
    return entity;
  }
}

/**
 * Enrich array of entities with user objects
 */
export async function enrichEntitiesWithUsers(entities: any[]): Promise<any[]> {
  if (!isDemoModeEnabled() || typeof window !== 'undefined' || !Array.isArray(entities)) {
    return entities;
  }

  try {
    // Read users once — hierarchy/list payloads can be large; per-entity readAllData was blocking.
    const userMap = await buildDemoUserMap();
    return entities.map((entity) => enrichEntityWithUserMap(entity, userMap));
  } catch (error) {
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[enrichEntitiesWithUsers] Failed to enrich entities: ${error instanceof Error ? error.message : String(error)}`,
    );
    return entities;
  }
}

const getPathWithoutQuery = (targetPath: string): string => {
  const queryIndex = targetPath.indexOf('?');
  if (queryIndex === -1) {
    return targetPath;
  }
  return targetPath.slice(0, queryIndex);
};

const isDataListRoute = (pathWithoutQuery: string): boolean => {
  // Matches /api/data/[schema-id] but not /api/data/[schema-id]/[id] or /api/data/all-relations
  return (
    pathWithoutQuery.startsWith(`${DATA_ROUTE_PREFIX}/`) &&
    pathWithoutQuery !== `${DATA_ROUTE_PREFIX}/all-relations` &&
    pathWithoutQuery.split('/').length === 4 // /api/data/[schema-id]
  );
};

const isDataDetailRoute = (pathWithoutQuery: string): boolean => {
  // Matches /api/data/[schema-id]/[id]
  return (
    pathWithoutQuery.startsWith(`${DATA_ROUTE_PREFIX}/`) &&
    pathWithoutQuery !== `${DATA_ROUTE_PREFIX}/all-relations` &&
    pathWithoutQuery.split('/').length === 5 // /api/data/[schema-id]/[id]
  );
};

const isDataRelationsRoute = (pathWithoutQuery: string): boolean => {
  return pathWithoutQuery === `${DATA_ROUTE_PREFIX}/all-relations`;
};

const getNestedValue = (source: unknown, path: Array<string>): unknown => {
  return path.reduce<unknown>((value, key) => {
    if (value && typeof value === 'object' && key in (value as Record<string, unknown>)) {
      return (value as Record<string, unknown>)[key];
    }
    return undefined;
  }, source);
};

const findArrayCandidate = (payload: unknown): unknown[] | undefined => {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (!payload || typeof payload !== 'object') {
    return undefined;
  }

  for (const path of DATA_LIST_ARRAY_PATHS) {
    const candidate = getNestedValue(payload, path);
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return undefined;
};

const findObjectCandidate = (payload: unknown): Record<string, unknown> | undefined => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return undefined;
  }

  const objectPayload = payload as Record<string, unknown>;

  for (const path of DATA_OBJECT_PATHS) {
    const candidate = getNestedValue(objectPayload, path);
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      return candidate as Record<string, unknown>;
    }
  }

  return objectPayload;
};

const applyListResponseEnvelope = (
  body: Record<string, unknown>,
  context: NormalizeContext,
): Record<string, unknown> => {
  const statusCode =
    typeof body.statusCode === 'number' && Number.isFinite(body.statusCode)
      ? body.statusCode
      : context.status;

  const metaRaw = body.meta;
  const normalizedMeta =
    isPaginationMetaShape(metaRaw) ? normalizePaginationMeta(metaRaw) : metaRaw;

  const next: Record<string, unknown> = {
    ...body,
    statusCode,
    ...(normalizedMeta !== undefined && normalizedMeta !== null ? { meta: normalizedMeta } : {}),
  };

  return next;
};

const normalizeDataListResponse = (payload: unknown, context: NormalizeContext) => {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const payloadRecord = payload as Record<string, unknown>;
    if (Array.isArray(payloadRecord.data)) {
      return applyListResponseEnvelope(payloadRecord, context);
    }
  }

  const dataList = findArrayCandidate(payload);
  const success =
    payload &&
    typeof payload === 'object' &&
    'success' in (payload as Record<string, unknown>)
      ? Boolean((payload as Record<string, unknown>).success)
      : context.status < 400;

  const base: Record<string, unknown> =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? { ...(payload as Record<string, unknown>) }
      : {};

  const normalized: Record<string, unknown> = {
    ...('meta' in base && typeof base.meta === 'object' ? { meta: base.meta } : {}),
    ...(typeof base.message === 'string' ? { message: base.message } : {}),
    success,
    data: dataList ?? [],
  };

  if (!dataList) {
    const errorMessage =
      typeof base.error === 'string'
        ? base.error
        : 'Unexpected response format from upstream data service.';
    normalized.error = errorMessage;
    loggingCustom(LogType.INFRA_LOG, 'warn', '[data-proxy] Unable to locate data list array in upstream response.');
  }

  return withStatusCode(applyListResponseEnvelope(normalized, context), context.status);
};

const getSchemaIdFromDataPath = (targetPathWithQuery: string): string | undefined => {
  const pathWithoutQuery = getPathWithoutQuery(targetPathWithQuery);
  const segments = pathWithoutQuery.split('/');
  // ["", "api", "data", schemaId]
  if (segments.length === 4 && segments[1] === 'api' && segments[2] === 'data') {
    return segments[3];
  }
  return undefined;
};

const applyHideInListViewToArray = async (
  rows: unknown[],
  schemaId?: string,
  options?: { includeAllFields?: boolean },
): Promise<unknown[]> => {
  if (options?.includeAllFields) {
    return rows;
  }
  if (!schemaId || !Array.isArray(rows) || rows.length === 0) {
    return rows;
  }

  try {
    const schema = await getSchemaById(schemaId);
    const hiddenFields = (schema?.fields ?? []).filter((field: any) => field?.hideInListView === true);
    if (hiddenFields.length === 0) {
      return rows;
    }

    const hiddenKeys = new Set<string>();
    hiddenFields.forEach((field: any) => {
      if (typeof field?.name === 'string' && field.name.trim()) hiddenKeys.add(field.name);
      if (typeof field?.id === 'string' && field.id.trim()) hiddenKeys.add(field.id);
    });

    if (hiddenKeys.size === 0) {
      return rows;
    }

    return rows.map((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        return row;
      }
      const next = { ...(row as Record<string, unknown>) };
      hiddenKeys.forEach((key) => {
        delete next[key];
      });
      return next;
    });
  } catch (error) {
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[data-proxy] Failed applying hideInListView for schema "${schemaId}": ${error instanceof Error ? error.message : String(error)}`
    );
    return rows;
  }
};

const applyHideInListViewToPayload = async (
  payload: Record<string, unknown>,
  context: NormalizeContext
): Promise<Record<string, unknown>> => {
  if (!Array.isArray(payload.data)) {
    return payload;
  }

  const includeAllFields = isTruthyQueryParam(
    getQueryParamFromTargetPath(context.targetPathWithQuery, 'includeAllFields'),
  );
  const schemaId = getSchemaIdFromDataPath(context.targetPathWithQuery);
  const filteredData = await applyHideInListViewToArray(payload.data, schemaId, { includeAllFields });
  return {
    ...payload,
    data: filteredData,
  };
};

import { SENSITIVE_DETAIL_FIELDS } from '@/gradian-ui/shared/configs/auth-config';

const sanitizeDetailData = (data: unknown, context: NormalizeContext): unknown => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }

  // Derive schemaId from path: /api/data/[schema-id]/[id]
  const pathWithoutQuery = getPathWithoutQuery(context.targetPathWithQuery);
  const segments = pathWithoutQuery.split('/'); // ["", "api", "data", schemaId, id]
  const schemaId = segments.length >= 4 ? segments[3] : undefined;
  if (!schemaId) {
    return data;
  }

  const sensitiveFields = SENSITIVE_DETAIL_FIELDS[schemaId];
  if (!sensitiveFields || sensitiveFields.size === 0) {
    return data;
  }

  const record = data as Record<string, unknown>;
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    if (!sensitiveFields.has(key)) {
      sanitized[key] = value;
    }
  }

  return sanitized;
};

const normalizeDataDetailResponse = (payload: unknown, context: NormalizeContext) => {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const payloadRecord = payload as Record<string, unknown>;
    if ('success' in payloadRecord && 'data' in payloadRecord) {
      return {
        ...payloadRecord,
        data: sanitizeDetailData(payloadRecord.data, context),
      };
    }
  }

  const success =
    payload &&
    typeof payload === 'object' &&
    'success' in (payload as Record<string, unknown>)
      ? Boolean((payload as Record<string, unknown>).success)
      : context.status < 400;

  const objectCandidate = findObjectCandidate(payload);

  const message =
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof (payload as Record<string, unknown>).message === 'string'
      ? (payload as Record<string, unknown>).message
      : undefined;

  const error =
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof (payload as Record<string, unknown>).error === 'string'
      ? (payload as Record<string, unknown>).error
      : undefined;

  const rawDetail = objectCandidate ?? payload;
  const sanitizedDetail = sanitizeDetailData(rawDetail, context);

  const normalized: Record<string, unknown> = {
    success,
    data: sanitizedDetail,
  };

  if (message) {
    normalized.message = message;
  }

  if (error && !success) {
    normalized.error = error;
  }

  return normalized;
};

const normalizeDataMutationResponse = (payload: unknown, context: NormalizeContext) => {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const payloadRecord = payload as Record<string, unknown>;
    if ('success' in payloadRecord) {
      if (!('error' in payloadRecord) && context.status >= 400) {
        const inferredError =
          typeof payloadRecord.message === 'string'
            ? payloadRecord.message
            : 'Data service reported an error.';
        return { ...payloadRecord, error: inferredError };
      }
      return payloadRecord;
    }
  }

  const success =
    payload &&
    typeof payload === 'object' &&
    'success' in (payload as Record<string, unknown>)
      ? Boolean((payload as Record<string, unknown>).success)
      : context.status < 400;

  const baseMessage =
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof (payload as Record<string, unknown>).message === 'string'
      ? (payload as Record<string, unknown>).message
      : undefined;

  const errorMessage =
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof (payload as Record<string, unknown>).error === 'string'
      ? (payload as Record<string, unknown>).error
      : undefined;

  return {
    success,
    data:
      payload &&
      typeof payload === 'object' &&
      !Array.isArray(payload) &&
      'data' in (payload as Record<string, unknown>)
        ? (payload as Record<string, unknown>).data
        : payload,
    ...(baseMessage ? { message: baseMessage } : {}),
    ...(!success
      ? {
          error:
            errorMessage ??
            baseMessage ??
            'Data service rejected the request with an unknown error.',
        }
      : {}),
  };
};

const normalizeUpstreamDataResponse = async (payload: unknown, context: NormalizeContext) => {
  const pathWithoutQuery = getPathWithoutQuery(context.targetPathWithQuery);
  if (!pathWithoutQuery.startsWith(DATA_ROUTE_PREFIX)) {
    return payload;
  }

  switch (context.method) {
    case 'GET': {
      if (isDataListRoute(pathWithoutQuery)) {
        const normalized = normalizeDataListResponse(payload, context);
        if (normalized && typeof normalized === 'object' && !Array.isArray(normalized)) {
          return applyHideInListViewToPayload(normalized as Record<string, unknown>, context);
        }
        return normalized;
      }
      if (isDataDetailRoute(pathWithoutQuery)) {
        return normalizeDataDetailResponse(payload, context);
      }
      if (isDataRelationsRoute(pathWithoutQuery)) {
        // Relations route can return its own format
        return payload;
      }
      break;
    }
    case 'POST':
    case 'PUT':
    case 'PATCH':
    case 'DELETE':
      return normalizeDataMutationResponse(payload, context);
    default:
      break;
  }

  return payload;
};

/**
 * Base URL for engagement BFF proxy — gradian-flow only (never URL_DATA_CRUD / genora or local JSON).
 * Prefer URL_ENGAGEMENTS_CRUD; otherwise GRADIAN_FLOW_BASE_URL.
 */
export const getEngagementProxyBaseUrl = (): string | undefined => {
  const explicit = process.env.URL_ENGAGEMENTS_CRUD?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return getGradianFlowBaseUrl();
};

const resolveEngagementProxyBaseUrl = getEngagementProxyBaseUrl;

/** Avoid repeating path/query in outbound logs when `source` already carries the BFF route. */
const formatProxyUpstreamLogTarget = (
  logSource: string,
  baseUrl: string,
  targetPathWithQuery: string,
  targetUrl: string,
): string => {
  const path = targetPathWithQuery.startsWith('/') ? targetPathWithQuery : `/${targetPathWithQuery}`;
  return logSource.includes(path) ? baseUrl : targetUrl;
};

export const proxyDataRequest = async (
  request: NextRequest,
  targetPathWithQuery: string,
  options: ProxyOptions = {},
  /** Override base URL (e.g. for engagements, lookups). When set, response is not normalized unless pathForNormalization is provided. */
  baseUrlOverride?: string,
  /** When set with baseUrlOverride, use this path for response normalization (e.g. '/api/data/lookups' for list, '/api/data/lookups/1' for detail). */
  pathForNormalization?: string
) => {
  const logSource = formatApiRouteLabelFromRequest(request);
  const logCallBackend = (
    level: 'log' | 'info' | 'warn' | 'error' | 'debug',
    message: string,
  ) => loggingCustom(LogType.CALL_BACKEND, level, message, logSource);
  const logInfra = (
    level: 'log' | 'info' | 'warn' | 'error' | 'debug',
    message: string,
  ) => loggingCustom(LogType.INFRA_LOG, level, message, logSource);

  const useLookupUpstreamHeaders = options.useLookupUpstreamHeaders === true;
  const useInternalApiKey = options.useInternalApiKey === true;
  const baseUrl = resolveDataCrudBaseUrlForProxy({
    useInternalApiKey,
    baseUrlOverride,
  });
  const isEngagementProxy = Boolean(baseUrlOverride) || targetPathWithQuery.startsWith('/api/engagement');

  if (!baseUrl) {
    logInfra('error', baseUrlOverride !== undefined ? 'Override base URL is empty.' : 'URL_DATA_CRUD environment variable is not defined.');
    logCallBackend('error',
      'Data proxy aborted: URL_DATA_CRUD environment variable is not defined.'
    );
    return NextResponse.json(
      {
        success: false,
        error: 'Data service URL is not configured on the server.',
      },
      { status: 500 }
    );
  }

  const targetUrl = `${baseUrl}${targetPathWithQuery}`;
  const upstreamLogTarget = formatProxyUpstreamLogTarget(
    logSource,
    baseUrl,
    targetPathWithQuery,
    targetUrl,
  );
  const skipNormalize = options.skipNormalize === true || (isEngagementProxy && !pathForNormalization);

  // Extract tenant domain BEFORE creating new Headers object to ensure we check original request
  // IMPORTANT: Tenant domain must come from the browser/app domain, NOT from backend service URLs
  // Flow:
  // 1. Internal Next.js API requests (from data-loader.ts) include x-tenant-domain header
  // 2. External backend proxy gets x-tenant-domain from incoming request header OR extracts from browser/app DNS
  // 3. External backend proxy forwards x-tenant-domain to external backend
  //
  // Security: client x-tenant-domain is honored only on ALLOW_CHANGE_TENANT_DOMAINS hosts;
  // otherwise the request Host / forwarded host is locked in.
  
  // Log all relevant headers for debugging tenant domain extraction
  const xTenantDomainHeader = request.headers.get('x-tenant-domain');
  const xTenantDomainHeaderUpper = request.headers.get('X-Tenant-Domain');
  const xForwardedHost = request.headers.get('x-forwarded-host');
  const hostHeader = request.headers.get('host');
  const nextUrlHostname = request.nextUrl?.hostname;
  
  logCallBackend('debug',
    `[proxyDataRequest] [Tenant Domain Extraction] Headers: x-tenant-domain="${xTenantDomainHeader || xTenantDomainHeaderUpper || '(not set)'}", x-forwarded-host="${xForwardedHost || '(not set)'}", host="${hostHeader || '(not set)'}", nextUrl.hostname="${nextUrlHostname || '(not set)'}"`
  );

  const existingTenantHeader = xTenantDomainHeader || xTenantDomainHeaderUpper;
  let rawHost = '';
  if (xForwardedHost) {
    rawHost = xForwardedHost;
    logCallBackend('debug',
      `[proxyDataRequest] [Tenant Domain Extraction] Using x-forwarded-host: ${rawHost}`
    );
  } else if (hostHeader) {
    rawHost = hostHeader;
    logCallBackend('debug',
      `[proxyDataRequest] [Tenant Domain Extraction] Using host header: ${rawHost}`
    );
  } else if (nextUrlHostname) {
    rawHost = nextUrlHostname;
    logCallBackend('debug',
      `[proxyDataRequest] [Tenant Domain Extraction] Using nextUrl.hostname: ${rawHost}`
    );
  }

  const normalizedHost = rawHost.trim().toLowerCase().split(':')[0];
  const allowChangeDomains = getAllowChangeTenantDomains();
  const tenantDomain = resolveTrustedTenantDomain({
    requestHostname: normalizedHost,
    clientTenantDomain: existingTenantHeader,
    defaultTenant: DEFAULT_TENANT,
    allowChangeDomains,
  });

  if (tenantDomain) {
    logCallBackend('info',
      `[proxyDataRequest] [Tenant Domain Extraction] Using trusted tenant domain: ${tenantDomain} (host="${normalizedHost || '(empty)'}", allowChange=${allowChangeDomains.includes(normalizedHost)})`
    );
  } else {
    logCallBackend('warn',
      `[proxyDataRequest] [Tenant Domain Extraction] No trusted tenant domain for host="${normalizedHost || '(empty)'}"`
    );
  }
  const skipAuthorization = options.skipAuthorization === true || useInternalApiKey;

  // Create new headers object - we only forward necessary headers to backend
  const headers = new Headers();

  if (useInternalApiKey) {
    const internalKey = getServiceInternalApiKey();
    if (internalKey) {
      headers.set('x-internal-api-key', internalKey);
      logCallBackend('info', `[proxyDataRequest] x-internal-api-key set for S2S Genora call`);
    } else {
      logCallBackend(
        'warn',
        `[proxyDataRequest] useInternalApiKey requested but GRADIAN_INTERNAL_API_KEY is not configured`,
      );
    }
  }

  if (useLookupUpstreamHeaders) {
    const lookupHeaders = await buildLookupUpstreamHeaders(request);
    lookupHeaders.forEach((value, key) => headers.set(key, value));
    logCallBackend('info',
      `[proxyDataRequest] Lookup upstream headers applied (Orchid contract)`
    );
  } else {
    // Resolve access token: header → cookie → server cache → automatic refresh
    let authHeader: string | null = skipAuthorization
      ? null
      : await getResolvedAccessTokenForProxy(request);

    // ask_graph S2S (gradian-ai → app → Genora): when the incoming Bearer fails
    // app validateToken (or has no refresh cookie), getResolvedAccessTokenForProxy
    // returns null — still forward the incoming JWT so Genora dataScope matches
    // the list-page user. Do not override a successful cookie refresh (browser path).
    if (
      !skipAuthorization &&
      options.preferIncomingAuthorization &&
      !authHeader
    ) {
      const incomingAuth =
        request.headers.get('authorization')?.trim() ||
        request.headers.get('Authorization')?.trim() ||
        '';
      if (incomingAuth) {
        authHeader = incomingAuth;
        logCallBackend(
          'info',
          `[proxyDataRequest] preferIncomingAuthorization: using incoming Authorization (resolved was empty)`,
        );
      }
    }

    if (skipAuthorization) {
      logCallBackend('info',
        `[proxyDataRequest] Authorization skipped (explicit skipAuthorization)`
      );
    } else if (authHeader) {
      logCallBackend('info',
        `[proxyDataRequest] Authorization resolved for backend request ${JSON.stringify({
          authHeaderPreview: `${authHeader.substring(0, 20)}...`,
        })}`
      );
    } else {
      logCallBackend('warn',
        `[proxyDataRequest] No Authorization available (no token in header/cookie/cache and refresh failed or no refresh cookie)`
      );
    }

    if (authHeader) {
      headers.set('Authorization', authHeader);
      logCallBackend('info',
        `[proxyDataRequest] Authorization header set for backend request (length: ${authHeader.length}, format: ${authHeader.substring(0, 10)}...)`
      );
    } else if (!skipAuthorization) {
      logCallBackend('warn',
        `[proxyDataRequest] WARNING: No Authorization header available for backend data request to ${upstreamLogTarget}`
      );
    }

    if (tenantDomain) {
      headers.set('x-tenant-domain', tenantDomain);
      logCallBackend('info',
        `[proxyDataRequest] [Tenant Domain Extraction] Final result: x-tenant-domain="${tenantDomain}" will be forwarded to backend`
      );
    } else {
      logCallBackend('warn',
        `[proxyDataRequest] [Tenant Domain Extraction] Final result: No tenant domain extracted; x-tenant-domain header will NOT be set. Backend may reject request or use fallback.`
      );
    }

    const cookies = request.headers.get('cookie');
    const authToken = authHeader ? extractTokenFromHeader(authHeader) : null;
    let fingerprint: string | null = null;
    const fingerprintHeader = request.headers.get('x-fingerprint') || request.headers.get('X-Fingerprint');

    if (fingerprintHeader) {
      fingerprint = fingerprintHeader.trim();
      logCallBackend('info',
        `[proxyDataRequest] Extracted x-fingerprint from header: ${fingerprint.substring(0, 8)}...`
      );
    } else {
      const fingerprintFromCookie = extractTokenFromCookies(cookies, 'x-fingerprint');
      if (fingerprintFromCookie) {
        fingerprint = fingerprintFromCookie;
        logCallBackend('info',
          `[proxyDataRequest] Extracted x-fingerprint from cookie: ${fingerprint.substring(0, 8)}...`
        );
      } else if (authToken) {
        try {
          const parts = authToken.split('.');
          if (parts.length === 3) {
            const payload = parts[1];
            let base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
            while (base64.length % 4) {
              base64 += '=';
            }
            const decoded = Buffer.from(base64, 'base64').toString('utf-8');
            const parsed = JSON.parse(decoded) as { fingerprint?: string };
            if (parsed.fingerprint && typeof parsed.fingerprint === 'string') {
              fingerprint = parsed.fingerprint;
              logCallBackend('info',
                `[proxyDataRequest] Extracted x-fingerprint from JWT token payload: ${fingerprint.substring(0, 8)}...`
              );
            }
          }
        } catch (error) {
          logCallBackend('debug',
            `[proxyDataRequest] Could not extract fingerprint from JWT token: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }

      if (!fingerprint) {
        logCallBackend('warn',
          `[proxyDataRequest] No x-fingerprint found in headers, cookies, or JWT token`
        );
      }
    }

    if (fingerprint) {
      headers.set('x-fingerprint', fingerprint);
      logCallBackend('info',
        `[proxyDataRequest] x-fingerprint header set for backend request`
      );
    } else {
      logCallBackend('warn',
        `[proxyDataRequest] WARNING: No x-fingerprint available for backend data request to ${upstreamLogTarget}`
      );
    }

    const companyIdHeader =
      request.headers.get('x-company-id') || request.headers.get('X-Company-Id');
    if (companyIdHeader?.trim()) {
      headers.set('x-company-id', companyIdHeader.trim());
      logCallBackend('info',
        `[proxyDataRequest] x-company-id="${companyIdHeader.trim()}" will be forwarded to backend`
      );
    }

    // Ask Graph / list parity: plural scope (relatedCompanies CSV).
    const companyIdsHeader =
      request.headers.get('x-company-ids') ||
      request.headers.get('X-Company-Ids');
    if (companyIdsHeader?.trim()) {
      headers.set('x-company-ids', companyIdsHeader.trim());
      logCallBackend(
        'info',
        `[proxyDataRequest] x-company-ids will be forwarded to backend`,
      );
    }

    const languageHeader =
      request.headers.get('x-language') ||
      request.headers.get('X-Language') ||
      request.headers.get('accept-language');
    if (languageHeader?.trim() && !headers.has('x-language')) {
      headers.set('x-language', languageHeader.trim());
      logCallBackend(
        'info',
        `[proxyDataRequest] x-language="${languageHeader.trim()}" will be forwarded to backend`,
      );
    }
  }

  // Parent repeating-section / nested-form creates & updates stamp children and must
  // send these bypass headers; Genora rejects stamped mutations without them (403).
  for (const headerName of CRUD_SOURCE_PROXY_FORWARD_HEADERS) {
    const value = request.headers.get(headerName)?.trim();
    if (value) {
      headers.set(headerName, value);
    }
  }

  if (options.headers) {
    const overrideEntries = new Headers(options.headers);
    overrideEntries.forEach((value, key) => {
      headers.set(key, value);
    });
  }

  // Never forward a client-forged scope-as header; only Redis view-as (below) may set it.
  headers.delete('x-data-scope-as-user-id');
  // Record-scoped delegation acting-as: strip client copies; BFF may re-set after verify.
  headers.delete('x-delegation-acting-as-user-id');
  headers.delete('x-delegation-instance-id');
  headers.delete('x-delegation-schema-id');
  headers.delete('x-delegation-proof');
  headers.delete('x-delegation-id');
  // Never forward a client-supplied internal key; BFF may re-set after verify.
  if (!useInternalApiKey) {
    headers.delete('x-internal-api-key');
  }

  const delegationActingAs = options.delegationActingAs;
  if (delegationActingAs) {
    try {
      const { buildDelegationActingAsHeaderRecord } = await import(
        '@/app/api/data/_utils/delegation-acting-as-proof.util'
      );
      const { decodeTokenWithoutVerification } = await import(
        '@/domains/auth/utils/jwt.util'
      );
      const outgoingAuth =
        headers.get('Authorization') || headers.get('authorization');
      const outgoingToken = outgoingAuth
        ? extractTokenFromHeader(outgoingAuth)
        : null;
      let mintActor = delegationActingAs.actorUserId;
      if (outgoingToken) {
        try {
          const decoded = decodeTokenWithoutVerification(outgoingToken) as {
            userId?: unknown;
            id?: unknown;
            sub?: unknown;
          } | null;
          const jwtActor = [
            decoded?.id,
            decoded?.sub,
            decoded?.userId,
          ]
            .map((value) => (typeof value === 'string' ? value.trim() : ''))
            .find(Boolean);
          if (jwtActor) mintActor = jwtActor;
        } catch {
          // keep option actor
        }
      }
      const mintSecret = getDelegationActingAsMintSecret() ?? '';
      const mintSecretSource = getDelegationActingAsMintSecretSource();
      const minted = buildDelegationActingAsHeaderRecord({
        ...delegationActingAs,
        actorUserId: mintActor,
        secret: mintSecret,
      });
      if (minted) {
        for (const [key, value] of Object.entries(minted)) {
          headers.set(key, value);
        }
        logCallBackend(
          'info',
          `[delegation-acting-as] mint ok subject=${delegationActingAs.subjectUserId} actor=${mintActor} schema=${delegationActingAs.schemaId} instance=${delegationActingAs.instanceId} hasAuth=${Boolean(outgoingToken)} secretConfigured=true secretSource=${mintSecretSource}`,
        );
      } else {
        const skipReason = !mintSecret
          ? 'missing_secret'
          : mintActor === delegationActingAs.subjectUserId.trim()
            ? 'actor_is_subject'
            : 'missing_claims';
        logCallBackend(
          'warn',
          `[delegation-acting-as] mint skipped reason=${skipReason} subject=${delegationActingAs.subjectUserId} actor=${mintActor} schema=${delegationActingAs.schemaId} instance=${delegationActingAs.instanceId} secretConfigured=${Boolean(mintSecret)} secretSource=${mintSecretSource}`,
        );
      }
    } catch (error) {
        logCallBackend(
          'warn',
          `[delegation-acting-as] mint failed subject=${delegationActingAs.subjectUserId} schema=${delegationActingAs.schemaId} instance=${delegationActingAs.instanceId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
    }
  }

  const skipViewAsDataScope = options.skipViewAsDataScope === true;
  if (!useLookupUpstreamHeaders && !skipAuthorization && !skipViewAsDataScope) {
    try {
      const authHeader =
        headers.get('Authorization') || headers.get('authorization');
      const token = authHeader ? extractTokenFromHeader(authHeader) : null;
      let actorUserId = '';
      if (token) {
        const { decodeTokenWithoutVerification } = await import(
          '@/domains/auth/utils/jwt.util'
        );
        const decoded = decodeTokenWithoutVerification(token) as {
          userId?: unknown;
          id?: unknown;
          sub?: unknown;
        } | null;
        const raw =
          (typeof decoded?.userId === 'string' && decoded.userId) ||
          (typeof decoded?.id === 'string' && decoded.id) ||
          (typeof decoded?.sub === 'string' && decoded.sub) ||
          '';
        actorUserId = raw.trim();
      }
      if (actorUserId) {
        const { resolveEffectiveSessionUser } = await import(
          '@/domains/auth/server/resolve-effective-session-user.server'
        );
        const { resolveViewAsDataScopeAsUserId } = await import(
          '@/app/api/data/resolve-view-as-data-scope-header.util'
        );
        const effective = await resolveEffectiveSessionUser(request, actorUserId);
        const scopeAs = resolveViewAsDataScopeAsUserId(effective);
        if (scopeAs) {
          headers.set('x-data-scope-as-user-id', scopeAs);
          logCallBackend(
            'info',
            `[proxyDataRequest] View-as active: x-data-scope-as-user-id set for Genora dataScope`,
          );
        }
      }
    } catch (error) {
      logCallBackend(
        'warn',
        `[proxyDataRequest] Failed to resolve view-as dataScope header: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  } else if (skipViewAsDataScope) {
    logCallBackend(
      'info',
      `[proxyDataRequest] skipViewAsDataScope: not injecting x-data-scope-as-user-id`,
    );
  }

  try {
    const { applyAlsTraceHeaders } = await import(
      '@/lib/observability/fetch-trace-propagation.server'
    );
    applyAlsTraceHeaders(headers);
  } catch {
    // fail-open
  }

  if (isEngagementProxy) {
    const flowKey = getGradianFlowInternalApiKey();
    if (flowKey) {
      headers.set('x-internal-api-key', flowKey);
    }
  }

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    const hardenedBody = hardenInputPayload(options.body);
    body = JSON.stringify(hardenedBody);
    headers.set('content-type', 'application/json');
  }

  // Ensure method is a string before calling toUpperCase
  // Handle cases where request.method might be undefined or not a string
  // Convert to string first to handle any edge cases
  let methodValue: string;
  if (options.method !== undefined && options.method !== null) {
    methodValue = String(options.method);
  } else if (request?.method) {
    methodValue = String(request.method);
  } else {
    methodValue = 'GET';
  }
  
  // Ensure it's a valid HTTP method string
  const method = (typeof methodValue === 'string' && methodValue.length > 0) 
    ? methodValue.toUpperCase() 
    : 'GET';

  logCallBackend('info', `→ ${method} ${upstreamLogTarget}`);

  // Final verification: Check that required headers are present
  const hasAuthorization = headers.has('Authorization') || headers.has('authorization');
  const hasTenantDomain = headers.has('x-tenant-domain') || headers.has('X-Tenant-Domain');
  const hasFingerprint = headers.has('x-fingerprint') || headers.has('X-Fingerprint');
  const hasClientId = headers.has('x-client-id');
  const hasClientSecret = headers.has('x-client-secret');

  if (useLookupUpstreamHeaders) {
    const lookupOk = hasClientId && hasClientSecret && hasTenantDomain;
    logCallBackend(lookupOk || hasAuthorization ? 'info' : 'warn',
      `[proxyDataRequest] Lookup header verification: x-client-id=${hasClientId ? '✓' : '✗'}, x-client-secret=${hasClientSecret ? '✓' : '✗'}, x-tenant-domain=${hasTenantDomain ? '✓' : '✗'}, Authorization=${hasAuthorization ? '✓' : '✗'}`
    );
  } else {
    logCallBackend(hasAuthorization && hasTenantDomain && hasFingerprint ? 'info' : 'warn',
      `[proxyDataRequest] Header verification: Authorization=${hasAuthorization ? '✓' : '✗'}, x-tenant-domain=${hasTenantDomain ? '✓' : '✗'}, x-fingerprint=${hasFingerprint ? '✓' : '✗'}, x-delegation-proof=${headers.has('x-delegation-proof') ? '✓' : '✗'}, x-delegation-acting-as-user-id=${headers.has('x-delegation-acting-as-user-id') ? '✓' : '✗'}`
    );
  }

  // Log outbound headers with secrets masked (Authorization, x-internal-api-key, etc.)
  logCallBackend(
    'info',
    `[proxyDataRequest] Headers being sent to backend: ${JSON.stringify(maskHeadersForLog(headers))}`,
  );

  if (body && LOG_CONFIG[LogType.REQUEST_BODY]) {
    logCallBackend('debug',
      `Request body: ${truncateForLog(stringifyForLog(options.body))}`
    );
  }

  // Convert Headers object to plain object for fetch() to ensure proper serialization
  // Some fetch implementations may not properly serialize Headers objects
  const headersObject: Record<string, string> = {};
  headers.forEach((value, key) => {
    headersObject[key] = value;
  });

  try {
    // Never follow redirects: nginx 502 pages often redirect to `/50x.html` on the
    // gateway host, which Octa then answers as `Unknown service: 50x.html`.
    let response = await fetch(targetUrl, {
      method,
      headers: headersObject,
      body,
      redirect: 'manual',
    });

    let authRetry: AuthRetryHeaderValue = 'none';
    const firstStatus = response.status;
    const headerValidLocally = Boolean(
      headersObject.Authorization || headersObject.authorization,
    );

    if (
      response.status === 401 &&
      !useInternalApiKey &&
      !skipAuthorization &&
      !useLookupUpstreamHeaders
    ) {
      const refreshed = await refreshAccessTokenUsingCookie(request, { force: true });
      if (refreshed) {
        authRetry = 'refreshed';
        const bearer = refreshed.toLowerCase().startsWith('bearer ')
          ? refreshed
          : `Bearer ${refreshed}`;
        headersObject.Authorization = bearer;
        headersObject.authorization = bearer;
        logCallBackend(
          'info',
          `[proxyDataRequest] Upstream 401 — retrying once after coordinated JWT refresh`,
        );
        response = await fetch(targetUrl, {
          method,
          headers: headersObject,
          body,
          redirect: 'manual',
        });
      } else {
        authRetry = classifyRefreshNull(request);
      }
    }

    if (firstStatus === 401 && !useInternalApiKey && !skipAuthorization && !useLookupUpstreamHeaders) {
      emitUpstreamJwtRetryClassification({
        surface: 'data-proxy',
        sourceApiRoute: logSource,
        targetPath: targetPathWithQuery.split('?')[0] || targetPathWithQuery,
        firstStatus,
        retryStatus: authRetry === 'refreshed' ? response.status : null,
        refreshOutcome: authRetry,
        hasAuthorization: headerValidLocally,
        hasFingerprint: Boolean(headersObject['x-fingerprint'] || headersObject['X-Fingerprint']),
        hasTenantDomain: Boolean(
          headersObject['x-tenant-domain'] || headersObject['X-Tenant-Domain'],
        ),
        headerValidLocally,
        cookieStamped:
          authRetry === 'skipped_non_api'
            ? 'skipped'
            : authRetry === 'refreshed',
      });
    }

    const attachRetry = (res: NextResponse) => withAuthRetryHeader(res, authRetry);

    const contentType = response.headers.get('content-type');

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location') || '';
      logCallBackend(
        'warn',
        `← ${response.status} redirect (not followed)${location ? ` Location=${location}` : ''}`,
      );
      return attachRetry(
        NextResponse.json(
        {
          success: false,
          error: normalizeApiErrorMessage(
            location || 'Upstream redirected unexpectedly.',
            502,
            contentType,
          ),
        },
        { status: 502 },
        ),
      );
    }

    if (response.status === 204 || response.status === 205) {
      logCallBackend('info',
        `← ${response.status} ${response.statusText || ''} (no content)`
      );
      return attachRetry(new NextResponse(null, { status: response.status }));
    }

    if (contentType && contentType.includes('application/json')) {
      const data = await response.json();
      logCallBackend('info',
        `← ${response.status} ${response.statusText || ''} (JSON)`
      );
      if (LOG_CONFIG[LogType.REQUEST_RESPONSE]) {
        logCallBackend('debug',
          `Response body: ${truncateForLog(stringifyForLog(data))}`
        );
      }
      const payload = skipNormalize
        ? data
        : await normalizeUpstreamDataResponse(data, {
            method,
            status: response.status,
            targetPathWithQuery: pathForNormalization ?? targetPathWithQuery,
          });
      // Sanitize Nest/gateway infrastructure messages (e.g. Unknown service: 50x.html)
      // so selects/pickers never show raw infra text.
      if (
        response.status >= 400 &&
        payload &&
        typeof payload === 'object' &&
        !Array.isArray(payload)
      ) {
        const record = payload as Record<string, unknown>;
        for (const key of ['error', 'message'] as const) {
          if (typeof record[key] === 'string') {
            record[key] = normalizeApiErrorMessage(
              record[key],
              response.status,
              contentType,
            );
          }
        }
      }
      return attachRetry(NextResponse.json(payload, { status: response.status }));
    }

    const text = await response.text();
    const success = response.status < 400;
    logCallBackend(success ? 'info' : 'warn',
      `← ${response.status} ${response.statusText || ''} (text)`
    );
    if (text) {
      logCallBackend('debug',
        `Response text: ${truncateForLog(text)}`
      );
    }
    const payload: Record<string, unknown> = {
      success,
    };

    if (success) {
      payload.data = text;
    } else {
      payload.error = normalizeApiErrorMessage(
        text || 'Data service returned an unexpected response.',
        response.status,
        contentType,
      );
    }

    return attachRetry(NextResponse.json(payload, { status: response.status }));
  } catch (error) {
    logInfra('error', `Failed to proxy data request: ${error instanceof Error ? error.message : String(error)}`);
    logCallBackend('error',
      `Data proxy failed: ${error instanceof Error ? error.message : String(error)}`
    );
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reach data service',
        upstream: targetUrl,
      },
      { status: 502 }
    );
  }
};

/**
 * Proxy engagement API requests to gradian-flow only.
 * Requires URL_ENGAGEMENTS_CRUD or GRADIAN_FLOW_BASE_URL.
 */
export const proxyEngagementRequest = async (
  request: NextRequest,
  targetPathWithQuery: string,
  options: ProxyOptions = {}
): Promise<NextResponse> => {
  const baseUrl = resolveEngagementProxyBaseUrl();
  if (!baseUrl) {
    const logSource = formatApiRouteLabelFromRequest(request);
    loggingCustom(
      LogType.INFRA_LOG,
      'error',
      'URL_ENGAGEMENTS_CRUD and GRADIAN_FLOW_BASE_URL are not defined.',
      logSource,
    );
    return NextResponse.json(
      {
        success: false,
        error:
          'Engagement service URL is not configured. Set URL_ENGAGEMENTS_CRUD or GRADIAN_FLOW_BASE_URL to gradian-flow.',
      },
      { status: 503 }
    );
  }
  return attachGradianFlowMetaToResponse(
    await proxyDataRequest(request, targetPathWithQuery, { ...options, skipNormalize: true }, baseUrl),
  );
};

type EngagementCountBatchItem = {
  referenceInstanceId: string;
  counts: Array<Partial<Record<string, number>>>;
};

async function fetchEngagementCountsBatch(
  request: NextRequest,
  schemaId: string,
  instanceIds: string[],
): Promise<Map<string, EngagementCountBatchItem['counts']>> {
  const baseUrl = getEngagementProxyBaseUrl();
  if (!baseUrl || instanceIds.length === 0) {
    return new Map();
  }
  const url = `${baseUrl}/api/engagements/counts/batch`;
  const headers = new Headers({ 'content-type': 'application/json' });
  const flowKey = getGradianFlowInternalApiKey();
  if (flowKey) headers.set('x-internal-api-key', flowKey);
  const tenant =
    request.headers.get('x-tenant-domain') ?? request.headers.get('X-Tenant-Domain');
  if (tenant) headers.set('x-tenant-domain', tenant);
  const auth = request.headers.get('authorization') ?? request.headers.get('Authorization');
  if (auth) headers.set('authorization', auth);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        referenceType: 'schema',
        referenceId: schemaId,
        items: instanceIds.map((referenceInstanceId) => ({ referenceInstanceId })),
      }),
      cache: 'no-store',
    });
    if (!res.ok) return new Map();
    const json = (await res.json()) as { success?: boolean; data?: EngagementCountBatchItem[] };
    const map = new Map<string, EngagementCountBatchItem['counts']>();
    if (json.success && Array.isArray(json.data)) {
      for (const row of json.data) {
        map.set(row.referenceInstanceId, row.counts ?? []);
      }
    }
    return map;
  } catch (err) {
    loggingCustom(
      LogType.CALL_BACKEND,
      'warn',
      `[fetchEngagementCountsBatch] ${err instanceof Error ? err.message : String(err)}`,
      formatApiRouteLabelFromRequest(request),
    );
    return new Map();
  }
}

function extractEntityId(entity: Record<string, unknown>): string | undefined {
  const id = entity.id ?? entity.uuid;
  return id != null ? String(id) : undefined;
}

/** Attach engagementCounts from gradian-flow when URL_ENGAGEMENTS_CRUD is configured. */
export async function enrichProxyResponseWithEngagementCounts(
  request: NextRequest,
  schemaId: string,
  response: NextResponse,
): Promise<NextResponse> {
  if (!getEngagementProxyBaseUrl()) {
    return response;
  }
  try {
    const cloned = response.clone();
    const payload = (await cloned.json()) as Record<string, unknown>;
    const data = payload?.data;
    if (!data) return response;

    if (Array.isArray(data)) {
      const ids = data
        .map((row) => (row && typeof row === 'object' ? extractEntityId(row as Record<string, unknown>) : undefined))
        .filter((id): id is string => !!id);
      if (ids.length === 0) return response;
      const countsMap = await fetchEngagementCountsBatch(request, schemaId, ids);
      const enriched = data.map((row) => {
        if (!row || typeof row !== 'object') return row;
        const id = extractEntityId(row as Record<string, unknown>);
        if (!id || !countsMap.has(id)) return row;
        return { ...row, engagementCounts: countsMap.get(id) };
      });
      return NextResponse.json(
        withGradianFlowMeta({ ...payload, data: enriched }),
        { status: response.status },
      );
    }

    if (typeof data === 'object' && data !== null) {
      const id = extractEntityId(data as Record<string, unknown>);
      if (!id) return response;
      const countsMap = await fetchEngagementCountsBatch(request, schemaId, [id]);
      const counts = countsMap.get(id);
      if (!counts) return response;
      return NextResponse.json(
        withGradianFlowMeta({
          ...payload,
          data: { ...(data as object), engagementCounts: counts },
        }),
        { status: response.status },
      );
    }
  } catch (err) {
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[enrichProxyResponseWithEngagementCounts] ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  return response;
}

export async function proxyDataWithEngagementCounts(
  request: NextRequest,
  targetPath: string,
  schemaId: string,
  options: ProxyOptions & {
    /**
     * When true (list GET), return Genora data immediately and let the client
     * load engagement counts after paint via `/api/engagements/counts/batch`.
     */
    deferEngagementCounts?: boolean;
  } = {},
): Promise<NextResponse> {
  const response = await proxyDataRequest(request, targetPath, options);
  if (request.method?.toUpperCase() !== 'GET' || response.status < 200 || response.status >= 300) {
    return response;
  }
  if (options.deferEngagementCounts) {
    return response;
  }
  const forceInclude = isTruthyQueryParam(
    request.nextUrl.searchParams.get('includeEngagementCounts'),
  );
  if (
    !forceInclude &&
    request.nextUrl.searchParams.get('includeEngagementCounts') === 'false'
  ) {
    return response;
  }
  return enrichProxyResponseWithEngagementCounts(request, schemaId, response);
}

