export interface PaginationParamsInput {
  page?: number | string | null;
  limit?: number | string | null;
  search?: string | null;
}

export interface PaginationParams {
  page: number;
  limit: number;
  search?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasMore: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 1000;

/** True when UI/API asks for every row in one page (`'all'`). */
export const isAllPageSize = (value: unknown): value is 'all' =>
  typeof value === 'string' && value.trim().toLowerCase() === 'all';

/**
 * Map list page-size (including `'all'`) to a numeric Genora `limit`.
 * `'all'` uses maxLimit — omitting limit would fall back to DEFAULT_LIMIT (50).
 */
export const resolveFetchLimit = (
  limit: number | 'all' | string | null | undefined,
  options?: { defaultLimit?: number; maxLimit?: number },
): number => {
  const defaultLimit = options?.defaultLimit ?? DEFAULT_LIMIT;
  const maxLimit = options?.maxLimit ?? MAX_LIMIT;
  if (isAllPageSize(limit)) {
    return maxLimit;
  }
  const parsed = Number(limit);
  if (Number.isFinite(parsed) && parsed > 0) {
    return clamp(Math.floor(parsed), 1, maxLimit);
  }
  return defaultLimit;
};

export const parsePaginationParams = (
  input?: PaginationParamsInput,
  options?: { defaultLimit?: number; maxLimit?: number }
): PaginationParams => {
  const defaultLimit = options?.defaultLimit ?? DEFAULT_LIMIT;
  const maxLimit = options?.maxLimit ?? MAX_LIMIT;

  const parsedPage = Number(input?.page ?? DEFAULT_PAGE);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : DEFAULT_PAGE;
  const limit = resolveFetchLimit(input?.limit, { defaultLimit, maxLimit });

  const search = input?.search?.toString().trim();

  return {
    page: isAllPageSize(input?.limit) ? DEFAULT_PAGE : page,
    limit,
    ...(search ? { search } : {}),
  };
};

export const paginateArray = <T>(items: T[], page: number, limit: number): T[] => {
  const start = (page - 1) * limit;
  return items.slice(start, start + limit);
};

export const buildPaginationMeta = (totalItems: number, page: number, limit: number): PaginationMeta => {
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const safePage = clamp(page, 1, totalPages);
  const hasMore = safePage < totalPages;

  return {
    page: safePage,
    limit,
    totalItems,
    totalPages,
    hasMore,
  };
};

/** Legacy or partial meta from upstream APIs (e.g. `total` instead of `totalItems`). */
export type PaginationMetaInput = Partial<PaginationMeta> & {
  total?: number;
};

export const isPaginationMetaShape = (raw: unknown): raw is PaginationMetaInput => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const record = raw as Record<string, unknown>;
  return (
    'page' in record ||
    'limit' in record ||
    'totalItems' in record ||
    'total' in record ||
    'totalPages' in record ||
    'hasMore' in record
  );
};

/**
 * Normalize list pagination meta to the backend contract:
 * `{ page, limit, totalItems, totalPages, hasMore }`.
 * Maps legacy `total` → `totalItems` and derives missing fields when needed.
 */
export const normalizePaginationMeta = (
  raw: PaginationMetaInput | null | undefined,
  defaults?: Partial<Pick<PaginationMeta, 'page' | 'limit'>>,
): PaginationMeta | null => {
  if (!isPaginationMetaShape(raw)) {
    return null;
  }

  const page = Number.isFinite(Number(raw.page)) && Number(raw.page) > 0
    ? Math.floor(Number(raw.page))
    : (defaults?.page ?? DEFAULT_PAGE);

  const limit = Number.isFinite(Number(raw.limit)) && Number(raw.limit) > 0
    ? Math.floor(Number(raw.limit))
    : (defaults?.limit ?? DEFAULT_LIMIT);

  const totalItemsSource = raw.totalItems ?? raw.total;
  const totalItems = Number.isFinite(Number(totalItemsSource)) ? Number(totalItemsSource) : 0;

  const base = buildPaginationMeta(totalItems, page, limit);

  if (typeof raw.hasMore === 'boolean') {
    return { ...base, hasMore: raw.hasMore };
  }

  if (Number.isFinite(Number(raw.totalPages)) && Number(raw.totalPages) > 0) {
    return { ...base, totalPages: Math.floor(Number(raw.totalPages)) };
  }

  return base;
};

/** Attach HTTP status to the standard API response body (matches gradian-genora envelope). */
export const withStatusCode = <T extends object>(
  body: T,
  statusCode: number,
): T & { statusCode: number } => ({
  ...body,
  statusCode,
});

export type PageNumberItem = number | 'ellipsis';

/**
 * Compact page-number list that always includes the current page, and first/last
 * when there is room. `maxNumeric` is the maximum numeric buttons (ellipsis extra).
 */
export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
  maxNumeric = 5,
): PageNumberItem[] {
  if (totalPages <= 0) return [];
  const total = Math.max(1, Math.floor(totalPages));
  const current = Math.min(Math.max(1, Math.floor(currentPage) || 1), total);
  const limit = Math.max(1, Math.floor(maxNumeric) || 1);

  if (total <= limit) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (limit === 1) return [current];

  const selected = new Set<number>([1, total, current]);
  let delta = 1;
  while (selected.size < limit && delta < total) {
    const before = current - delta;
    if (before >= 1) selected.add(before);
    if (selected.size >= limit) break;
    const after = current + delta;
    if (after <= total) selected.add(after);
    delta += 1;
  }

  const sorted = [...selected].sort((a, b) => a - b);
  const items: PageNumberItem[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const page = sorted[i];
    const prev = sorted[i - 1];
    if (prev != null && page - prev > 1) {
      items.push('ellipsis');
    }
    items.push(page);
  }
  return items;
}

/**
 * How many numeric page buttons fit beside prev/next given the pager width.
 * Floor is 3 so a content-sized pager cannot collapse to “current only” and
 * then stay stuck (narrow measure → 1 button → still-narrow measure).
 */
export function maxPageButtonsForWidth(pagerWidthPx: number): number {
  const chevronPair = 64;
  const slot = 32;
  const available = Math.max(0, pagerWidthPx - chevronPair);
  const fitted = Math.floor(available / slot);
  return Math.max(3, Math.min(5, fitted > 0 ? fitted : 3));
}


