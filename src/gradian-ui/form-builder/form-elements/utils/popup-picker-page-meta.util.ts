import { normalizePaginationMeta } from '@/gradian-ui/shared/utils/pagination-utils';

const getPickerItemId = (item: { id?: unknown } | null | undefined): string =>
  String(item?.id ?? '').trim();

/** Count remote rows that would be appended (unique by id). */
export function countNewUniquePickerItems(
  prevItems: Array<{ id?: unknown } | null | undefined>,
  remoteItems: Array<{ id?: unknown } | null | undefined>,
): number {
  const existingIds = new Set(prevItems.map(getPickerItemId).filter(Boolean));
  let added = 0;
  for (const item of remoteItems) {
    const id = getPickerItemId(item);
    if (id && !existingIds.has(id)) {
      existingIds.add(id);
      added += 1;
    }
  }
  return added;
}

export type PickerPageMetaState = {
  page: number;
  limit: number;
  totalItems: number;
  hasMore: boolean;
};

/**
 * Normalize API pagination meta and force hasMore=false when scroll-load cannot grow the list.
 * Empty pages, short pages, and all-duplicate appends must stop IntersectionObserver from looping
 * even when upstream meta still claims hasMore (inflated totalCount / stale hasMore).
 */
export function resolvePickerPageMetaAfterFetch(input: {
  append: boolean;
  pageToLoad: number;
  pageLimit: number;
  dataLength: number;
  uniqueAddedCount: number;
  prev: PickerPageMetaState;
  responseMeta: unknown;
}): PickerPageMetaState {
  const {
    append,
    pageToLoad,
    pageLimit,
    dataLength,
    uniqueAddedCount,
    prev,
    responseMeta,
  } = input;

  const normalized = normalizePaginationMeta(
    responseMeta as Parameters<typeof normalizePaginationMeta>[0],
    { page: pageToLoad, limit: pageLimit },
  );

  const fallbackTotal = append
    ? (prev.totalItems || prev.page * prev.limit) + dataLength
    : dataLength;
  const base: PickerPageMetaState = normalized ?? {
    page: pageToLoad,
    limit: pageLimit,
    totalItems: fallbackTotal,
    hasMore: pageToLoad * pageLimit < fallbackTotal,
  };

  const stalledAppend = append && uniqueAddedCount === 0;
  const shortPage = dataLength < pageLimit;
  const reachedKnownTotal =
    Number.isFinite(base.totalItems) &&
    base.totalItems > 0 &&
    pageToLoad * pageLimit >= base.totalItems;
  const reachedEnd =
    dataLength === 0 || stalledAppend || shortPage || reachedKnownTotal;

  if (reachedEnd) {
    return { ...base, page: pageToLoad, hasMore: false };
  }

  return { ...base, page: pageToLoad };
}
