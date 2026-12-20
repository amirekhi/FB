/**
 * Client cache for GET /api/system-features/manifest.
 * Memory + encrypted IndexedDB; network on miss / force refresh.
 */

'use client';

import {
  getIndexedDbItem,
  removeIndexedDbItem,
  setIndexedDbItem,
} from '@/gradian-ui/shared/utils/indexdb-utils';

const MANIFEST_IDB_KEY_SUFFIX = 'feature-manifest';
const IDB_OPTIONS = { encryptData: true, namespace: 'user' as const };

const manifestMemory = new Map<string, string[]>();
const manifestInflight = new Map<string, Promise<string[]>>();

function normalizeUserId(userId: string | null | undefined): string {
  return typeof userId === 'string' ? userId.trim() : '';
}

function resolveHost(): string {
  if (typeof window === 'undefined') return '';
  return String(window.location.hostname || '')
    .trim()
    .toLowerCase();
}

function buildManifestCacheKey(userId: string): string {
  const host = resolveHost();
  return host ? `${host}:${userId}:${MANIFEST_IDB_KEY_SUFFIX}` : `${userId}:${MANIFEST_IDB_KEY_SUFFIX}`;
}

function cleanFeatureIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return ids.map((id) => String(id).trim()).filter(Boolean);
}

async function readManifestFromIndexedDb(cacheKey: string): Promise<string[] | null> {
  if (typeof window === 'undefined') return null;
  try {
    const stored = await getIndexedDbItem<string[]>(cacheKey, IDB_OPTIONS);
    if (!Array.isArray(stored)) return null;
    return cleanFeatureIds(stored);
  } catch {
    return null;
  }
}

async function writeManifestToIndexedDb(cacheKey: string, ids: string[]): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await setIndexedDbItem(cacheKey, ids, IDB_OPTIONS);
  } catch {
    // non-fatal
  }
}

/**
 * Clear in-memory feature-manifest cache (IndexedDB full wipe already happens on logout).
 */
export function clearFeatureManifestMemoryCache(userId?: string | null): void {
  if (userId) {
    const id = normalizeUserId(userId);
    if (!id) return;
    const suffix = `:${id}:${MANIFEST_IDB_KEY_SUFFIX}`;
    const bare = `${id}:${MANIFEST_IDB_KEY_SUFFIX}`;
    for (const key of [...manifestMemory.keys()]) {
      if (key === bare || key.endsWith(suffix)) {
        manifestMemory.delete(key);
        manifestInflight.delete(key);
      }
    }
    return;
  }
  manifestMemory.clear();
  manifestInflight.clear();
}

/**
 * Remove one user's encrypted feature-manifest entry from IndexedDB + memory.
 */
export async function clearCachedFeatureManifest(userId: string | null | undefined): Promise<void> {
  const id = normalizeUserId(userId);
  if (!id) return;
  const cacheKey = buildManifestCacheKey(id);
  clearFeatureManifestMemoryCache(id);
  if (typeof window === 'undefined') return;
  try {
    await removeIndexedDbItem(cacheKey, IDB_OPTIONS);
  } catch {
    // non-fatal
  }
}

/**
 * Seed memory + IndexedDB from a successful network manifest.
 */
export function primeFeatureManifestCache(
  userId: string | null | undefined,
  featureIds: string[],
): void {
  const id = normalizeUserId(userId);
  if (!id) return;
  const cleaned = cleanFeatureIds(featureIds);
  const cacheKey = buildManifestCacheKey(id);
  manifestMemory.set(cacheKey, cleaned);
  void writeManifestToIndexedDb(cacheKey, cleaned);
}

/**
 * Synchronous memory read (null when never hydrated for this host+user).
 */
export function getCachedFeatureManifestSync(userId: string | null | undefined): string[] | null {
  const id = normalizeUserId(userId);
  if (!id) return null;
  const cacheKey = buildManifestCacheKey(id);
  return manifestMemory.has(cacheKey) ? (manifestMemory.get(cacheKey) ?? []) : null;
}

/**
 * Resolve feature ids from memory → encrypted IndexedDB (no network).
 */
export async function readCachedFeatureManifest(
  userId: string | null | undefined,
): Promise<string[] | null> {
  const id = normalizeUserId(userId);
  if (!id) return null;
  const cacheKey = buildManifestCacheKey(id);

  const mem = manifestMemory.get(cacheKey);
  if (mem) return mem;

  const inflight = manifestInflight.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async (): Promise<string[]> => {
    try {
      const fromIdb = await readManifestFromIndexedDb(cacheKey);
      if (fromIdb) {
        manifestMemory.set(cacheKey, fromIdb);
        return fromIdb;
      }
      return [];
    } finally {
      manifestInflight.delete(cacheKey);
    }
  })();

  manifestInflight.set(cacheKey, promise);
  const ids = await promise;
  return ids.length > 0 || manifestMemory.has(cacheKey) ? ids : null;
}
