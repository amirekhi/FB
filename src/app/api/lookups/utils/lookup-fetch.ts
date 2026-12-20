/**
 * Server-only: fetch lookup definition and raw rows from URL_LOOKUP_CRUD,
 * and optionally normalize rows to option shape { id, label, icon, color }.
 */

import { NextRequest } from 'next/server';
import {
  buildPaginationMeta,
  type PaginationMeta,
} from '@/gradian-ui/shared/utils/pagination-utils';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { getResolvedAccessTokenForProxy } from '@/gradian-ui/shared/utils/api-auth.util';
import {
  normalizeTenantDomain,
  resolveDeviceFingerprint,
} from '@/app/api/auth/helpers/external-auth.util';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { applyColumnMappingToDefinition } from './lookup-column-mapping';

function maskToken(auth: string | null): string {
  if (!auth || typeof auth !== 'string') return '(none)';
  const t = auth.trim();
  if (!t.toLowerCase().startsWith('bearer ')) return '***';
  const token = t.slice(7).trim();
  return token.length <= 4 ? 'Bearer ***' : `Bearer ***...${token.slice(-4)}`;
}
function truncateFingerprint(fp: string | null): string {
  if (!fp || typeof fp !== 'string') return '(none)';
  const s = fp.trim();
  return s.length <= 12 ? s : `${s.slice(0, 8)}...`;
}

/** Prefer deeper paths before shallow `data` (wrapper arrays are often length 1). */
const DATA_LIST_PATHS: string[][] = [
  ['data', 'data'],
  ['data', 'items'],
  ['data', 'results'],
  ['data', 'result'],
  ['data'],
  ['items'],
  ['results'],
  ['result'],
  ['records'],
  ['rows'],
];

const LOOKUP_FETCH_RESERVED_QUERY_KEYS = new Set([
  'page',
  'limit',
  'includeIds',
  'includeIds[]',
  'search',
  'id',
  'locale',
  'lang',
  'calendar',
  // App context only — used by resolveLookupContextSourceFromRequest / PASS_COMPANY_ID.
  // Never forward to Orchid (unknown parameter).
  'companyIds',
  'tenantIds',
]);

/** Client-only body keys (not forwarded to URL_LOOKUP_CRUD). */
const LOOKUP_FETCH_RESERVED_BODY_KEYS = new Set([
  'sanitizeLabels',
  'search',
  'id',
  'page',
  'limit',
  'locale',
  'lang',
  'calendar',
  'companyIds',
  'tenantIds',
]);

export type LookupPagination = {
  page: number;
  limit: number | null;
};

function parsePositiveInt(value: string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const parsed = Number.parseInt(String(value).trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Parse page/limit from query string and/or POST body, honoring lookup definition pagination column maps.
 */
export function parseLookupPagination(input: {
  searchParams?: URLSearchParams;
  body?: Record<string, unknown> | null;
  def?: LookupDefinition | null;
}): LookupPagination {
  const pageKey = input.def?.column_map_pagination_page?.trim() || 'page';
  const limitKey = input.def?.column_map_pagination_limit?.trim() || 'limit';

  let pageRaw = input.searchParams?.get('page') ?? null;
  let limitRaw = input.searchParams?.get('limit') ?? null;

  const body = input.body;
  if (body) {
    if (pageRaw == null || pageRaw === '') {
      const bodyPage = body[pageKey] ?? body.page;
      if (bodyPage != null && bodyPage !== '') pageRaw = String(bodyPage);
    }
    if (limitRaw == null || limitRaw === '') {
      const bodyLimit = body[limitKey] ?? body.limit;
      if (bodyLimit != null && bodyLimit !== '') limitRaw = String(bodyLimit);
    }
  }

  return {
    page: parsePositiveInt(pageRaw) ?? 1,
    limit: parsePositiveInt(limitRaw),
  };
}

/** Slice items by page/limit (1-based page). No limit → return all items. */
export function applyLookupPagination<T>(items: T[], pagination: LookupPagination): T[] {
  const { page, limit } = pagination;
  if (limit == null) return items;
  const offset = (page - 1) * limit;
  return items.slice(offset, offset + limit);
}

/**
 * Resolve total item count for lookup options responses.
 * Prefer upstream totalCount when upstream paginated; otherwise use the locally filtered set size.
 */
export function resolveLookupOptionsTotalCount(input: {
  searchedOptionsCount: number;
  upstreamTotalCount: number | null;
  omitUpstreamPagination: boolean;
  hasLocalSubsetFilters: boolean;
}): number {
  const { searchedOptionsCount, upstreamTotalCount, omitUpstreamPagination, hasLocalSubsetFilters } =
    input;

  if (omitUpstreamPagination || hasLocalSubsetFilters) {
    return searchedOptionsCount;
  }

  if (upstreamTotalCount != null) {
    return upstreamTotalCount;
  }

  return searchedOptionsCount;
}

/**
 * Page a lookup row set and build `{ page, limit, totalItems, totalPages, hasMore }`.
 * When upstream already returned one page (`totalCount` larger than the row set), keep those rows.
 */
export function applyLookupFetchPagination(input: {
  rows: unknown[];
  pagination: LookupPagination;
  upstreamTotalCount?: number | null;
  omitUpstreamPagination?: boolean;
  hasLocalSubsetFilters?: boolean;
}): { rows: unknown[]; meta: PaginationMeta } {
  const {
    rows,
    pagination,
    upstreamTotalCount = null,
    omitUpstreamPagination = false,
    hasLocalSubsetFilters = false,
  } = input;

  const upstreamAlreadyPaged =
    !omitUpstreamPagination &&
    !hasLocalSubsetFilters &&
    upstreamTotalCount != null &&
    pagination.limit != null &&
    rows.length < upstreamTotalCount &&
    rows.length <= pagination.limit;

  const pageRows =
    upstreamAlreadyPaged || pagination.limit == null
      ? rows
      : applyLookupPagination(rows, pagination);

  const meta = buildLookupOptionsPaginationMeta({
    searchedOptionsCount: rows.length,
    pagination,
    upstreamTotalCount,
    omitUpstreamPagination,
    hasLocalSubsetFilters,
  });

  // Empty page (or short final page) means there is nothing left to scroll-load,
  // even when upstream totalCount is inflated / stale.
  if (
    pagination.limit != null &&
    (pageRows.length === 0 || pageRows.length < pagination.limit)
  ) {
    return {
      rows: pageRows,
      meta: { ...meta, hasMore: false },
    };
  }

  return {
    rows: pageRows,
    meta,
  };
}

/** Build standard list pagination meta for lookup options routes. */
export function buildLookupOptionsPaginationMeta(input: {
  searchedOptionsCount: number;
  pagination: LookupPagination;
  upstreamTotalCount?: number | null;
  omitUpstreamPagination?: boolean;
  hasLocalSubsetFilters?: boolean;
}): PaginationMeta {
  const {
    searchedOptionsCount,
    pagination,
    upstreamTotalCount = null,
    omitUpstreamPagination = false,
    hasLocalSubsetFilters = false,
  } = input;

  const totalItems = resolveLookupOptionsTotalCount({
    searchedOptionsCount,
    upstreamTotalCount,
    omitUpstreamPagination,
    hasLocalSubsetFilters,
  });

  if (pagination.limit == null) {
    const limit = Math.max(totalItems, 1);
    return {
      page: 1,
      limit,
      totalItems,
      totalPages: 1,
      hasMore: false,
    };
  }

  return buildPaginationMeta(totalItems, pagination.page, pagination.limit);
}

/** Remove pagination keys so upstream returns the full row set for local search filtering. */
export function omitLookupPaginationFromFetchBody(
  body: Record<string, unknown>,
  def?: LookupDefinition | null
): Record<string, unknown> {
  const out = { ...body };
  const pageKey = def?.column_map_pagination_page?.trim() || 'page';
  const limitKey = def?.column_map_pagination_limit?.trim() || 'limit';
  delete out.page;
  delete out.limit;
  delete out[pageKey];
  delete out[limitKey];
  return out;
}

/** Search term from query string and/or POST body (client-side filter on sanitized option fields). */
export function parseLookupSearch(
  searchParams: URLSearchParams,
  body?: Record<string, unknown> | null
): string {
  const fromQuery = searchParams.get('search')?.trim() ?? '';
  if (fromQuery) return fromQuery;
  const fromBody = body?.search;
  if (typeof fromBody === 'string') return fromBody.trim();
  if (fromBody != null && fromBody !== '') return String(fromBody).trim();
  return '';
}

/** Exact id filter from query string and/or POST body (client-side filter on sanitized id). */
export function parseLookupFilterId(
  searchParams: URLSearchParams,
  body?: Record<string, unknown> | null
): string {
  const fromQuery = searchParams.get('id')?.trim() ?? '';
  if (fromQuery) return fromQuery;
  const fromBody = body?.id;
  if (typeof fromBody === 'string') return fromBody.trim();
  if (fromBody != null && fromBody !== '') return String(fromBody).trim();
  return '';
}

function lookupTextFieldMatchesSearch(
  value: unknown,
  search: string,
  lang: string,
  defaultLang: string
): boolean {
  const needle = search.toLowerCase();
  if (!needle) return true;
  if (value == null || value === '') return false;

  const display = resolveDisplayLabel(value, lang, defaultLang).toLowerCase();
  if (display.includes(needle)) return true;

  if (isTranslationArray(value)) {
    for (const rec of value) {
      for (const val of Object.values(rec)) {
        if (val != null && String(val).toLowerCase().includes(needle)) return true;
      }
    }
  }

  return false;
}

/** Substring match on sanitized title (label), code, subtitle, and description. */
export function lookupOptionMatchesSearch(
  opt: {
    label: unknown;
    code?: unknown;
    subtitle?: unknown;
    description?: unknown;
  },
  search: string,
  lang: string,
  defaultLang: string
): boolean {
  const needle = search.trim();
  if (!needle) return true;

  const fields = [opt.label, opt.code, opt.subtitle, opt.description];
  return fields.some((field) => lookupTextFieldMatchesSearch(field, needle, lang, defaultLang));
}

/** Filter normalized lookup options by exact id and/or substring search on sanitized display fields. */
export function filterSanitizedLookupOptions<
  T extends {
    id: string;
    label: unknown;
    code?: unknown;
    subtitle?: unknown;
    description?: unknown;
  },
>(
  options: T[],
  filters: {
    search?: string;
    id?: string;
    lang?: string;
    defaultLang?: string;
  }
): T[] {
  let result = options;
  const id = filters.id?.trim();
  if (id) {
    result = result.filter((opt) => String(opt.id).trim() === id);
  }

  const search = filters.search?.trim();
  if (search) {
    const lang = filters.lang ?? getDefaultLanguage();
    const defaultLang = filters.defaultLang ?? getDefaultLanguage();
    result = result.filter((opt) => lookupOptionMatchesSearch(opt, search, lang, defaultLang));
  }

  return result;
}

/** Filter raw rows by sanitized id (for proxy fetch responses). */
export function filterRawLookupRowsBySanitizedId(
  rows: unknown[],
  def: LookupDefinition,
  filterId: string,
  locale: { lang: string; defaultLang: string }
): unknown[] {
  const id = filterId.trim();
  if (!id || rows.length === 0) return rows;

  const sanitized = sanitizeLookupRows(rows, def, locale);
  return rows.filter((_, index) => String(sanitized[index]?.id ?? '').trim() === id);
}

/** Remove client-only keys before POSTing to URL_LOOKUP_CRUD. */
export function stripLookupClientOnlyBodyKeys(
  body: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!LOOKUP_FETCH_RESERVED_BODY_KEYS.has(key)) {
      out[key] = value;
    }
  }
  return out;
}

/** Parsed from includeIds / includeIds[] query params (GS1 badge, pickers, etc.). */
export function parseLookupIncludeIds(searchParams: URLSearchParams): string[] {
  const includeIdsArray = searchParams.getAll('includeIds[]');
  const includeIdsCsv = searchParams.get('includeIds');
  const includeIdsFromCsv = includeIdsCsv
    ? includeIdsCsv
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id.length > 0)
    : [];
  return [...includeIdsArray, ...includeIdsFromCsv].filter((id) => id && id.trim().length > 0);
}

function getNestedValue(source: unknown, path: string[]): unknown {
  return path.reduce<unknown>((v, key) => {
    if (v != null && typeof v === 'object' && key in (v as Record<string, unknown>)) {
      return (v as Record<string, unknown>)[key];
    }
    return undefined;
  }, source);
}

/** Unwrap `{ data: [...] }` rows inside a list wrapper (common lookup fetch shape). */
function resolveArrayCandidate(candidate: unknown[]): unknown[] {
  if (candidate.length === 0) return candidate;

  const first = candidate[0];
  const firstHasNestedData =
    first != null &&
    typeof first === 'object' &&
    !Array.isArray(first) &&
    Array.isArray((first as Record<string, unknown>).data);

  // Multi-chart analytics packages (`{ chartKey, data }[]`) must stay intact —
  // flattening would drop chartKey and merge unrelated row shapes.
  const looksLikeChartPackages =
    firstHasNestedData &&
    candidate.every((item) => {
      if (item == null || typeof item !== 'object' || Array.isArray(item)) return false;
      const row = item as Record<string, unknown>;
      return typeof row.chartKey === 'string' && Array.isArray(row.data);
    });
  if (looksLikeChartPackages) {
    return candidate;
  }

  if (firstHasNestedData) {
    const flat = candidate.flatMap((item) => {
      if (item != null && typeof item === 'object' && Array.isArray((item as Record<string, unknown>).data)) {
        return (item as Record<string, unknown>).data as unknown[];
      }
      return [item];
    });
    if (flat.length > candidate.length) return flat;
  }

  if (candidate.length === 1 && firstHasNestedData) {
    return (first as Record<string, unknown>).data as unknown[];
  }

  return candidate;
}

function findBestArrayPath(payload: unknown): { path: string[]; items: unknown[] } | null {
  if (Array.isArray(payload)) {
    return { path: [], items: resolveArrayCandidate(payload) };
  }
  if (!payload || typeof payload !== 'object') return null;

  let best: { path: string[]; items: unknown[] } | null = null;
  for (const path of DATA_LIST_PATHS) {
    const candidate = getNestedValue(payload, path);
    if (!Array.isArray(candidate)) continue;
    const resolved = resolveArrayCandidate(candidate);
    if (!best || resolved.length > best.items.length) {
      best = { path, items: resolved };
    }
  }
  return best;
}

function findArray(payload: unknown): unknown[] | undefined {
  return findBestArrayPath(payload)?.items;
}

function setNestedArray(root: Record<string, unknown>, path: string[], value: unknown[]): void {
  let current: Record<string, unknown> = root;
  for (let i = 0; i < path.length - 1; i++) {
    const next = current[path[i]];
    if (next == null || typeof next !== 'object' || Array.isArray(next)) return;
    current = next as Record<string, unknown>;
  }
  if (path.length > 0) {
    current[path[path.length - 1]] = value;
  }
}

/**
 * Filter the largest array in a lookup JSON payload by sanitized option id.
 */
export function filterLookupJsonPayloadBySanitizedId(
  payload: unknown,
  def: LookupDefinition,
  filterId: string,
  locale: { lang: string; defaultLang: string }
): unknown {
  const id = filterId.trim();
  if (!id) return payload;

  const best = findBestArrayPath(payload);
  if (!best || best.items.length === 0) return payload;

  const filteredRows = filterRawLookupRowsBySanitizedId(best.items, def, id, locale);
  if (filteredRows.length === best.items.length) return payload;

  if (Array.isArray(payload) && best.path.length === 0) {
    return filteredRows;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }

  const clone = structuredClone(payload) as Record<string, unknown>;
  setNestedArray(clone, best.path, filteredRows);
  return clone;
}

/**
 * Apply page/limit to the largest array found in a lookup JSON payload (proxy responses).
 */
export function paginateLookupJsonPayload(payload: unknown, pagination: LookupPagination): unknown {
  if (pagination.limit == null) return payload;

  const best = findBestArrayPath(payload);
  if (!best || best.items.length === 0) return payload;

  const paginated = applyLookupPagination(best.items, pagination);
  if (paginated.length === best.items.length) return payload;

  if (Array.isArray(payload) && best.path.length === 0) {
    return paginated;
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }

  const clone = structuredClone(payload) as Record<string, unknown>;
  setNestedArray(clone, best.path, paginated);
  return clone;
}

/**
 * Build POST body for URL_LOOKUP_CRUD/fetch/{lookupId} from query params and lookup definition pagination column maps.
 */
export function buildLookupFetchBody(
  def: LookupDefinition | null,
  searchParams: URLSearchParams
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const pageKey = def?.column_map_pagination_page?.trim() || 'page';
  const limitKey = def?.column_map_pagination_limit?.trim() || 'limit';

  const page = searchParams.get('page');
  const limit = searchParams.get('limit');
  if (page != null && page !== '') body[pageKey] = page;
  if (limit != null && limit !== '') body[limitKey] = limit;

  for (const [key, value] of searchParams.entries()) {
    if (LOOKUP_FETCH_RESERVED_QUERY_KEYS.has(key) || key.startsWith('includeIds')) continue;
    if (!(key in body)) body[key] = value;
  }

  // includeIds is reserved for client-side filtering but must also drive server fetch when
  // column_map_id is set (e.g. PartID for AI 241, employeeCode for AI 7256).
  const includeIds = parseLookupIncludeIds(searchParams);
  const mapKey = def?.column_map_id?.trim().split(',')[0]?.trim();
  if (mapKey && includeIds.length > 0 && body[mapKey] === undefined) {
    body[mapKey] = includeIds.length === 1 ? includeIds[0] : includeIds.join(',');
  }

  return body;
}

const DEFAULT_LOOKUP_DEFINITION: LookupDefinition = {
  resultKeyColumn: 'id',
  resultValueColumn: 'label',
  resultValueColumnEN: undefined,
  resultColorColumn: 'color',
  resultIconColumn: 'icon',
};

/** Schema block returned by POST /fetch/{lookupId} alongside row data. */
export type LookupFetchSchema = {
  parameters?: unknown[];
  returnOriginalColumns?: boolean;
  columnMapping?: unknown;
};

export type LookupFetchResult = {
  ok: boolean;
  status: number;
  data: unknown[];
  schema: LookupFetchSchema | null;
  totalCount: number | null;
  executionTime: number | null;
  /** Upstream error text when `ok` is false (Nest `message`, string body, etc.). */
  errorMessage?: string | null;
};

/** Pull a human-readable error string from Orchid/Nest lookup error payloads. */
export function extractLookupUpstreamErrorMessage(payload: unknown): string | null {
  if (payload == null) return null;
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    return trimmed || null;
  }
  if (typeof payload !== 'object' || Array.isArray(payload)) return null;

  const root = payload as Record<string, unknown>;
  const message = root.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (Array.isArray(message)) {
    const parts = message
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
    if (parts.length > 0) return parts.join('; ');
  }
  if (typeof root.error === 'string' && root.error.trim()) return root.error.trim();
  if (typeof root.title === 'string' && root.title.trim()) return root.title.trim();
  return null;
}

function isLookupFetchSchemaBlock(value: unknown): value is LookupFetchSchema {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function readNumericMeta(
  source: Record<string, unknown> | null | undefined,
  key: 'totalCount' | 'executionTime'
): number | null {
  if (!source) return null;
  const value = source[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Resolve `schema` from common Orchid/integration fetch shapes:
 * - `{ data: [...], schema }`
 * - `{ data: { data: [...], schema } }`
 * - `{ columnMapping: [...] }` at root when schema block is omitted
 */
export function extractLookupFetchSchema(payload: unknown): LookupFetchSchema | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const root = payload as Record<string, unknown>;
  if (isLookupFetchSchemaBlock(root.schema)) {
    return root.schema;
  }

  for (const key of ['data', 'result', 'payload'] as const) {
    const nested = root[key];
    if (nested != null && typeof nested === 'object' && !Array.isArray(nested)) {
      const nestedRecord = nested as Record<string, unknown>;
      if (isLookupFetchSchemaBlock(nestedRecord.schema)) {
        return nestedRecord.schema;
      }
    }
  }

  if (Array.isArray(root.columnMapping) && root.columnMapping.length > 0) {
    return { columnMapping: root.columnMapping };
  }

  for (const key of ['data', 'result', 'payload'] as const) {
    const nested = root[key];
    if (nested != null && typeof nested === 'object' && !Array.isArray(nested)) {
      const nestedRecord = nested as Record<string, unknown>;
      if (Array.isArray(nestedRecord.columnMapping) && nestedRecord.columnMapping.length > 0) {
        return { columnMapping: nestedRecord.columnMapping };
      }
    }
  }

  return null;
}

/**
 * Parse lookup fetch payload: `{ data, totalCount, executionTime, schema }`.
 * Column mapping for sanitization comes only from URL_LOOKUP_CRUD fetch `schema.columnMapping`.
 */
export function parseLookupFetchPayload(payload: unknown): {
  data: unknown[];
  schema: LookupFetchSchema | null;
  totalCount: number | null;
  executionTime: number | null;
} {
  const arr = findArray(payload);
  const data = Array.isArray(arr) ? arr : [];

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { data, schema: null, totalCount: null, executionTime: null };
  }

  const root = payload as Record<string, unknown>;
  const schema = extractLookupFetchSchema(payload);

  let totalCount = readNumericMeta(root, 'totalCount');
  let executionTime = readNumericMeta(root, 'executionTime');
  if (totalCount == null || executionTime == null) {
    for (const key of ['data', 'result', 'payload'] as const) {
      const nested = root[key];
      if (nested != null && typeof nested === 'object' && !Array.isArray(nested)) {
        const nestedRecord = nested as Record<string, unknown>;
        if (totalCount == null) totalCount = readNumericMeta(nestedRecord, 'totalCount');
        if (executionTime == null) executionTime = readNumericMeta(nestedRecord, 'executionTime');
      }
    }
  }

  return { data, schema, totalCount, executionTime };
}

/** True when fetch `schema.columnMapping` is missing or empty (sanitize falls back to id/label defaults). */
export function isLookupColumnMappingEmpty(
  schema: LookupFetchSchema | null | undefined
): boolean {
  const columnMapping = schema?.columnMapping;
  return !Array.isArray(columnMapping) || columnMapping.length === 0;
}

/** Compact context for options/sanitize logs (no row payloads). */
export function summarizeLookupSanitizeContext(input: {
  lookupId?: string;
  rowCount: number;
  schema: LookupFetchSchema | null | undefined;
  def?: LookupDefinition | null;
}): string {
  const { lookupId, rowCount, schema, def } = input;
  const mapping = schema?.columnMapping;
  const mappingLen = Array.isArray(mapping)
    ? mapping.length
    : mapping == null
      ? 'null'
      : typeof mapping;
  const usingDefaults = isLookupColumnMappingEmpty(schema);
  return [
    lookupId ? `lookupId=${lookupId}` : null,
    `rows=${rowCount}`,
    `schema=${schema == null ? 'null' : 'present'}`,
    `columnMappingLen=${mappingLen}`,
    `usingDefaultDef=${usingDefaults}`,
    `column_map_id=${def?.column_map_id?.trim() || '(none)'}`,
    `column_map_title=${def?.column_map_title?.trim() || '(none)'}`,
    `resultKeyColumn=${def?.resultKeyColumn ?? '(none)'}`,
    `resultValueColumn=${def?.resultValueColumn ?? '(none)'}`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Build sanitize definition from URL_LOOKUP_CRUD fetch `schema.columnMapping` only. */
export function resolveLookupDefinitionFromSchema(
  schema: LookupFetchSchema | null | undefined
): LookupDefinition {
  const base: LookupDefinition = { ...DEFAULT_LOOKUP_DEFINITION };
  const columnMapping = schema?.columnMapping;
  if (!Array.isArray(columnMapping) || columnMapping.length === 0) {
    return base;
  }
  return applyColumnMappingToDefinition(base, columnMapping);
}

/** True when both APP_ID and APP_SECRET_KEY are configured (Orchid client auth). */
export function hasLookupProxyClientCredentials(): boolean {
  return Boolean(process.env.APP_ID?.trim() && process.env.APP_SECRET_KEY?.trim());
}

/** Orchid integration API client credentials (x-client-id / x-client-secret). */
export function appendLookupProxyClientHeaders(headers: Headers): void {
  const appId = process.env.APP_ID?.trim();
  const appSecretKey = process.env.APP_SECRET_KEY?.trim();
  if (appId) headers.set('x-client-id', appId);
  if (appSecretKey) headers.set('x-client-secret', appSecretKey);
}

export function buildLookupProxyClientHeaders(): Headers {
  const headers = new Headers();
  appendLookupProxyClientHeaders(headers);
  return headers;
}

/** Options for lookup routes that proxy via proxyDataRequest (Orchid header contract). */
export function getLookupProxyRequestOptions(
  options: { body?: unknown; method?: string; headers?: HeadersInit } = {}
): { body?: unknown; method?: string; headers?: HeadersInit; useLookupUpstreamHeaders?: boolean } {
  return { ...options, useLookupUpstreamHeaders: true };
}

/** Env fallback for Orchid lookups when host/slug is missing (e.g. localhost dev). */
function getOrchidLookupTenantEnvDefault(): string | undefined {
  const value =
    process.env.LOOKUP_X_TENANT_DOMAIN?.trim() ||
    process.env.INTEGRATION_LOOKUP_TENANT_DOMAIN?.trim();
  return value ? value.toLowerCase() : undefined;
}

/** Demo mode: always use LOOKUP_X_TENANT_DOMAIN for upstream lookups (ignore user tenant). */
function resolveDemoLookupTenantDomain(): string | undefined {
  if (!DEMO_MODE) return undefined;
  const tenant = getOrchidLookupTenantEnvDefault();
  if (tenant) {
    loggingCustom(
      LogType.INFRA_LOG,
      'info',
      `[lookup-fetch] DEMO_MODE: using LOOKUP_X_TENANT_DOMAIN="${tenant}" for all lookup upstream requests`
    );
  }
  return tenant;
}

/** Map DNS tenant hosts (aryogen.cinnagen.com) to Orchid slug (aryogen). */
export function orchidTenantSlugFromDnsHost(hostname: string | undefined): string | undefined {
  const normalized = hostname?.trim().toLowerCase();
  if (!normalized || !normalized.includes('.')) return undefined;
  const slug = normalized.split('.')[0]?.trim();
  return slug || undefined;
}

/**
 * Orchid integration expects x-tenant-domain as tenant slug (e.g. aryogen, config), not DNS host.
 * Prefer x-lookup-tenant from the browser, then slug header, then first DNS label, then env fallback.
 */
export function resolveOrchidLookupTenantDomain(request: NextRequest): string | undefined {
  const demoTenant = resolveDemoLookupTenantDomain();
  if (demoTenant) return demoTenant;

  const lookupTenant = request.headers.get('x-lookup-tenant')?.trim().toLowerCase();
  if (lookupTenant) return lookupTenant;

  const rawHeader = request.headers.get('x-tenant-domain')?.trim();
  const normalizedHeader = rawHeader ? normalizeTenantDomain(rawHeader) : undefined;

  if (normalizedHeader && !normalizedHeader.includes('.')) {
    return normalizedHeader.toLowerCase();
  }

  const slugFromDns = orchidTenantSlugFromDnsHost(normalizedHeader);
  if (slugFromDns) return slugFromDns;

  return getOrchidLookupTenantEnvDefault();
}

/** x-tenant-domain from request header or browser host (skipped on localhost). */
function resolveLookupTenantDomain(request: NextRequest): string | undefined {
  const demoTenant = resolveDemoLookupTenantDomain();
  if (demoTenant) return demoTenant;

  const fromHeader = normalizeTenantDomain(request.headers.get('x-tenant-domain'));
  if (fromHeader) return fromHeader;

  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl?.hostname ||
    '';
  const normalizedHost = rawHost.trim().toLowerCase().split(':')[0];
  if (normalizedHost && normalizedHost !== 'localhost' && normalizedHost !== '127.0.0.1') {
    return normalizedHost;
  }
  return undefined;
}

/**
 * Headers for URL_LOOKUP_CRUD (Orchid integration).
 * Prefer the user session Bearer token when present; otherwise x-client-id / x-client-secret.
 */
export async function buildLookupUpstreamHeaders(request: NextRequest): Promise<Headers> {
  const headers = new Headers();
  const authHeader = await getResolvedAccessTokenForProxy(request);
  const hasBearer = Boolean(authHeader?.trim());
  const useClientAuth = hasLookupProxyClientCredentials() && !hasBearer;

  const tenantDomain = resolveOrchidLookupTenantDomain(request);

  if (tenantDomain) {
    headers.set('x-tenant-domain', tenantDomain);
  }
  headers.set('content-type', 'application/json');

  if (useClientAuth) {
    appendLookupProxyClientHeaders(headers);
    return headers;
  }

  if (authHeader) {
    headers.set('authorization', authHeader);
  }

  const xTenantId = request.headers.get('x-tenant-id');
  if (xTenantId) {
    headers.set('x-tenant-id', xTenantId);
  }

  const xFingerprint = request.headers.get('x-fingerprint')?.trim();
  if (xFingerprint) {
    headers.set('x-fingerprint', xFingerprint);
  } else {
    const fingerprint = resolveDeviceFingerprint(request);
    if (fingerprint) {
      headers.set('x-fingerprint', fingerprint);
    }
  }

  return headers;
}

export interface LookupDefinition {
  resultKeyColumn?: string;
  resultValueColumn?: string;
  resultValueColumnEN?: string;
  resultColorColumn?: string;
  resultIconColumn?: string;
  column_map_id?: string;
  column_map_title?: string;
  column_map_code?: string;
  column_map_subtitle?: string;
  column_map_description?: string;
  column_map_color?: string;
  column_map_icon?: string;
  column_map_url?: string;
  column_map_avatar?: string;
  column_map_pagination_page?: string;
  column_map_pagination_limit?: string;
}

/**
 * Fetch raw lookup result from URL_LOOKUP_CRUD POST /fetch/{lookupId}.
 * Response includes `schema.columnMapping` for option sanitization (no separate definition GET).
 */
export async function fetchLookupRaw(
  baseUrl: string,
  lookupId: string,
  request: NextRequest,
  body: unknown
): Promise<LookupFetchResult> {
  const url = `${baseUrl}/fetch/${encodeURIComponent(lookupId)}`;
  const headers = await buildLookupUpstreamHeaders(request);
  const authHeader = headers.get('authorization');
  const useClientAuth = hasLookupProxyClientCredentials() && !authHeader;
  const xFingerprint = request.headers.get('x-fingerprint');
  const xTenant = headers.get('x-tenant-domain');

  const bodyKeys = typeof body === 'object' && body !== null ? Object.keys(body as object).join(',') : '(empty)';
  loggingCustom(
    LogType.INFRA_LOG,
    'info',
    `[lookup-fetch] fetch lookupId=${lookupId} bodyKeys=${bodyKeys} auth=${useClientAuth ? 'client-credentials' : maskToken(authHeader)} fingerprint=${truncateFingerprint(xFingerprint)} xTenantDomain=${xTenant ?? '(none)'}`
  );

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: typeof body === 'object' && body !== null ? JSON.stringify(body) : '{}',
      cache: 'no-store',
    });
    const status = res.status;
    let payload: unknown = null;
    try {
      // Upstream may or may not return JSON; swallow parse errors.
      payload = await res.json();
    } catch {
      payload = null;
    }
    const parsed = parseLookupFetchPayload(payload);
    const errorMessage = res.ok ? null : extractLookupUpstreamErrorMessage(payload);
    if (!res.ok) {
      loggingCustom(
        LogType.INFRA_LOG,
        'warn',
        `[lookup-fetch] POST fetch failed: ${status} ${url}${errorMessage ? ` message=${errorMessage}` : ''}`
      );
    }
    return {
      ok: res.ok,
      status,
      data: parsed.data,
      schema: parsed.schema,
      totalCount: parsed.totalCount,
      executionTime: parsed.executionTime,
      errorMessage,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    loggingCustom(LogType.INFRA_LOG, 'warn', `[lookup-fetch] POST fetch error: ${message}`);
    // Network or other unexpected error: surface as 502 to callers.
    return {
      ok: false,
      status: 502,
      data: [],
      schema: null,
      totalCount: null,
      executionTime: null,
      errorMessage: message,
    };
  }
}

/** Option row from URL_LOOKUP_CRUD fetch schema columnMapping roles. */
export type SanitizedLookupOption = {
  id: string;
  label: string | Array<Record<string, string>>;
  icon?: string;
  color?: string;
  code?: string | Array<Record<string, string>>;
  description?: string | Array<Record<string, string>>;
  subtitle?: string | Array<Record<string, string>>;
  url?: string | Array<Record<string, string>>;
};

const ID_LIKE_KEYS = /^(id|_id|key|code|partId|productCode|companyId)$/i;
const LABEL_LIKE_KEYS = /^(label|name|title|text|productName|companyTitle|description)$/i;
const LABEL_EN_KEYS = /^(.*_en|.*EN|nameEn|titleEn)$/i;
const COMPANY_SCOPE_KEY = /^(company(id|uid))$/i;
const COMPANY_TITLE_KEY = /^companytitle(_en)?$/i;

function inferKeyColumn(keys: string[]): string {
  const preferred = keys.find((k) => /^partId|productCode|^code$/i.test(k));
  if (preferred) return preferred;

  const idSuffixColumns = keys.filter((k) => /ID$/i.test(k) && k.length > 2);
  const entityIds = idSuffixColumns.filter((k) => !COMPANY_SCOPE_KEY.test(k));
  if (entityIds.length > 0) {
    return entityIds.sort((a, b) => b.length - a.length)[0];
  }

  const idLike = keys.find((k) => ID_LIKE_KEYS.test(k));
  if (idLike) return idLike;

  const partOrCode = keys.find((k) => /part|code|id/i.test(k) && !COMPANY_SCOPE_KEY.test(k));
  if (partOrCode) return partOrCode;

  const partOrCodeAny = keys.find((k) => /part|code|id/i.test(k));
  if (partOrCodeAny) return partOrCodeAny;

  return keys[0] ?? 'id';
}

function inferValueColumn(keys: string[], keyCol: string): string {
  const keyPrefix = keyCol.replace(/ID$/i, '');
  if (keyPrefix.length > 0) {
    const pairedTitle = keys.find(
      (k) => k !== keyCol && new RegExp(`^${keyPrefix}Title$`, 'i').test(k)
    );
    if (pairedTitle) return pairedTitle;
  }

  const titleColumns = keys.filter((k) => k !== keyCol && /title$/i.test(k));
  const nonCompanyTitles = titleColumns.filter((k) => !COMPANY_TITLE_KEY.test(k));
  if (nonCompanyTitles.length > 0) return nonCompanyTitles[0];

  const titleCol = titleColumns[0];
  if (titleCol) return titleCol;

  const labelLike = keys.find((k) => k !== keyCol && LABEL_LIKE_KEYS.test(k) && !COMPANY_TITLE_KEY.test(k));
  if (labelLike) return labelLike;

  const enCol = keys.find((k) => k !== keyCol && LABEL_EN_KEYS.test(k) && !COMPANY_TITLE_KEY.test(k));
  if (enCol) return enCol;

  const other = keys.filter((k) => k !== keyCol);
  return other[0] ?? keyCol;
}

function inferValueColumnEN(keys: string[], keyCol: string, valueCol: string): string | undefined {
  return keys.find((k) => k === `${valueCol}_EN` || k === `${valueCol}_en`);
}

function cellToDisplayString(value: unknown, lang: string, defaultLang: string): string {
  if (value == null || value === '') return '';
  return resolveDisplayLabel(value, lang, defaultLang);
}

type LabelPart = string | Array<Record<string, string>>;

/** Preserve [{ en: "..." }, { fa: "..." }] as-is; otherwise resolve to display string. */
function cellToLabelPart(value: unknown, lang: string, defaultLang: string): LabelPart {
  if (value == null || value === '') return '';
  if (isTranslationArray(value)) {
    return value.map((rec) => ({ ...rec }));
  }
  return cellToDisplayString(value, lang, defaultLang);
}

function isNonEmptyLabelPart(part: LabelPart): boolean {
  if (typeof part === 'string') return part.trim() !== '';
  return part.length > 0;
}

/** Merge column parts into one label; translation arrays keep all locales (joined with " | "). */
function mergeLabelParts(parts: LabelPart[]): string | Array<Record<string, string>> {
  const segments = parts.filter(isNonEmptyLabelPart);
  if (segments.length === 0) return '';
  if (segments.length === 1) return segments[0];

  const langs = new Set<string>();
  for (const segment of segments) {
    if (isTranslationArray(segment)) {
      for (const rec of segment) {
        for (const lang of Object.keys(rec)) langs.add(lang);
      }
    }
  }

  if (langs.size === 0) {
    return segments.filter((s): s is string => typeof s === 'string').join(' | ');
  }

  const orderedLangs = [...langs];
  const byLang: Record<string, string[]> = {};
  for (const lang of orderedLangs) byLang[lang] = [];

  for (const segment of segments) {
    if (typeof segment === 'string') {
      const text = segment.trim();
      if (!text) continue;
      for (const lang of orderedLangs) byLang[lang].push(text);
    } else if (isTranslationArray(segment)) {
      const flat: Record<string, string> = {};
      for (const rec of segment) {
        for (const [lang, val] of Object.entries(rec)) {
          if (val != null && String(val).trim() !== '') flat[lang] = String(val).trim();
        }
      }
      for (const lang of orderedLangs) {
        if (flat[lang]) byLang[lang].push(flat[lang]);
      }
    }
  }

  const merged: Array<Record<string, string>> = [];
  for (const lang of orderedLangs) {
    const joined = byLang[lang].join(' | ');
    if (joined) merged.push({ [lang]: joined });
  }
  return merged.length > 0 ? merged : '';
}

/** Comma-separated column names → values from row concatenated with " | ". */
function getConcatenatedFromRow(
  row: unknown,
  commaSeparatedColumns: string,
  lang: string,
  defaultLang: string
): string | Array<Record<string, string>> {
  if (row == null || typeof row !== 'object' || !commaSeparatedColumns || !String(commaSeparatedColumns).trim()) {
    return '';
  }
  const r = row as Record<string, unknown>;
  const parts = commaSeparatedColumns
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean)
    .map((col) => {
      if (!(col in r) || r[col] == null || r[col] === '') return null;
      const part = cellToLabelPart(r[col], lang, defaultLang);
      return isNonEmptyLabelPart(part) ? part : null;
    })
    .filter((v): v is LabelPart => v !== null);
  return mergeLabelParts(parts);
}

/** Single column name → value from row, or undefined. */
function getSingleFromRow(
  row: unknown,
  column: string,
  lang: string,
  defaultLang: string
): string | undefined {
  if (row == null || typeof row !== 'object' || !column || !String(column).trim()) return undefined;
  const r = row as Record<string, unknown>;
  const col = column.trim();
  if (col in r && r[col] != null && r[col] !== '') {
    const resolved = cellToDisplayString(r[col], lang, defaultLang);
    return resolved || undefined;
  }
  return undefined;
}

function optionalMappedField(
  row: unknown,
  columnMap: string | undefined,
  lang: string,
  defaultLang: string
): string | Array<Record<string, string>> | undefined {
  if (!columnMap?.trim()) return undefined;
  const raw = getConcatenatedFromRow(row, columnMap, lang, defaultLang);
  if (!raw || (typeof raw === 'string' && !raw.trim())) return undefined;
  if (Array.isArray(raw) && raw.length === 0) return undefined;
  return raw;
}

/** Strip leading/trailing whitespace and CR/LF that often appear in ERP code columns. */
function sanitizeLookupCodeValue(
  value: string | Array<Record<string, string>> | undefined,
): string | Array<Record<string, string>> | undefined {
  if (value === undefined) return undefined;
  const scrub = (s: string) => s.replace(/\r\n|\r|\n/g, '').trim();
  if (typeof value === 'string') {
    const cleaned = scrub(value);
    return cleaned !== '' ? cleaned : undefined;
  }
  if (Array.isArray(value)) {
    const cleaned = value
      .map((rec) => {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(rec)) {
          if (v == null) continue;
          const c = scrub(String(v));
          if (c) out[k] = c;
        }
        return out;
      })
      .filter((rec) => Object.keys(rec).length > 0);
    return cleaned.length > 0 ? cleaned : undefined;
  }
  return value;
}

export interface SanitizeLookupOptions {
  lang?: string;
  defaultLang?: string;
}

/**
 * Map raw rows to option shape using definition column names.
 * Uses column_map_* from fetch schema: title → label (concatenated with " | "),
 * plus optional code, description, subtitle, url, icon, color when mapped.
 */
export function sanitizeLookupRows(
  rows: unknown[],
  def: LookupDefinition,
  options?: SanitizeLookupOptions
): SanitizedLookupOption[] {
  const lang = options?.lang ?? getDefaultLanguage();
  const defaultLang = options?.defaultLang ?? getDefaultLanguage();
  const get = (row: unknown, col: string): unknown => {
    if (row == null || typeof row !== 'object') return undefined;
    const r = row as Record<string, unknown>;
    if (col in r) return r[col];
    return undefined;
  };

  const firstRow = rows.length > 0 && typeof rows[0] === 'object' && rows[0] !== null ? (rows[0] as Record<string, unknown>) : null;
  const keys = firstRow ? Object.keys(firstRow) : [];

  let keyCol = def.column_map_id ?? def.resultKeyColumn ?? undefined;
  let valueCol = def.column_map_title ?? def.resultValueColumn ?? undefined;
  let valueColEN = def.resultValueColumnEN ?? undefined;

  if (!keyCol || !firstRow || !(keyCol in firstRow)) {
    if (!def.column_map_id) keyCol = inferKeyColumn(keys);
    else keyCol = (keyCol ?? '').split(',')[0]?.trim() || inferKeyColumn(keys);
  }
  keyCol = keyCol ?? inferKeyColumn(keys);

  if (!valueCol || !firstRow) {
    if (!def.column_map_title) {
      // Empty row sets leave firstRow null — never use `in` on null (options/sanitize 500).
      if (!valueCol || !firstRow || !(valueCol in firstRow)) {
        valueCol = inferValueColumn(keys, keyCol);
      }
    }
  } else if (def.column_map_title && valueCol.includes(',')) {
    valueCol = valueCol;
  } else if (valueCol && !(valueCol in firstRow)) {
    if (!def.column_map_title) valueCol = inferValueColumn(keys, keyCol);
  }
  valueCol = valueCol ?? inferValueColumn(keys, keyCol);

  if (!valueColEN && firstRow) {
    const valueColFirst = (valueCol ?? '').split(',')[0]?.trim() || (valueCol ?? '');
    const inferred = inferValueColumnEN(keys, keyCol, valueColFirst);
    if (inferred && inferred in firstRow) valueColEN = inferred;
  }

  const colorCol = def.column_map_color ?? def.resultColorColumn ?? 'color';
  const iconCol = def.column_map_icon ?? def.resultIconColumn ?? 'icon';

  const useColumnMapId = Boolean(def.column_map_id?.trim());
  const useColumnMapTitle = Boolean(def.column_map_title?.trim());

  return rows.map((row) => {
    let id: string;
    if (useColumnMapId) {
      id = resolveDisplayLabel(getConcatenatedFromRow(row, def.column_map_id!, lang, defaultLang), lang, defaultLang);
    } else {
      const rawId = get(row, keyCol);
      id = rawId != null && rawId !== '' ? cellToDisplayString(rawId, lang, defaultLang) || String(rawId) : '';
    }
    let label: string | Array<Record<string, string>>;
    if (useColumnMapTitle) {
      label = getConcatenatedFromRow(row, def.column_map_title!, lang, defaultLang);
      if (!label) label = id;
    } else {
      const value = get(row, valueCol ?? '');
      const valueEN = valueColEN ? get(row, valueColEN) : undefined;
      if (valueEN !== undefined && valueEN !== null && value !== undefined && value !== null) {
        if (isTranslationArray(value)) {
          label = value.map((rec) => ({ ...rec }));
        } else if (isTranslationArray(valueEN)) {
          label = valueEN.map((rec) => ({ ...rec }));
        } else {
          label = [{ en: String(valueEN) }, { fa: String(value) }];
        }
      } else if (value !== undefined && value !== null) {
        if (isTranslationArray(value)) {
          label = value.map((rec) => ({ ...rec }));
        } else {
          label = cellToDisplayString(value, lang, defaultLang) || id;
        }
      } else {
        label = id;
      }
    }
    const option: SanitizedLookupOption = {
      id,
      label,
      icon:
        getSingleFromRow(row, iconCol, lang, defaultLang) ??
        (typeof get(row, iconCol) === 'string' ? String(get(row, iconCol)) : undefined),
      color:
        getSingleFromRow(row, colorCol, lang, defaultLang) ??
        (typeof get(row, colorCol) === 'string' ? String(get(row, colorCol)) : undefined),
    };

    const code = sanitizeLookupCodeValue(
      optionalMappedField(row, def.column_map_code, lang, defaultLang),
    );
    if (code !== undefined) option.code = code;

    const description = optionalMappedField(row, def.column_map_description, lang, defaultLang);
    if (description !== undefined) option.description = description;

    const subtitle = optionalMappedField(row, def.column_map_subtitle, lang, defaultLang);
    if (subtitle !== undefined) option.subtitle = subtitle;

    const url = optionalMappedField(row, def.column_map_url, lang, defaultLang);
    if (url !== undefined) option.url = url;

    return option;
  });
}
