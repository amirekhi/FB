/**
 * Client cache for CRM user-role ids (users → user-roles HAS_MEMBER).
 * Memory Map + encrypted IndexedDB; network only on miss.
 * Warmed after login / `/api/auth/me` via {@link ensureCurrentUserRoleIdsCached}.
 * Fetches `/api/users/me/roles` (BFF skips view-as on `user-roles` schema ACL).
 * Server ACL uses `@/domains/auth/server/user-role-ids-cache.server` (separate process cache).
 */

'use client';

import { apiRequest } from '@/gradian-ui/shared/utils/api';
import {
  getIndexedDbItem,
  removeIndexedDbItem,
  setIndexedDbItem,
} from '@/gradian-ui/shared/utils/indexdb-utils';

const ROLE_IDS_IDB_KEY_SUFFIX = 'role-ids';
const IDB_OPTIONS = { encryptData: true, namespace: 'user' as const };

const roleIdsMemory = new Map<string, string[]>();
const roleIdsInflight = new Map<string, Promise<string[]>>();

function normalizeUserId(userId: string | null | undefined): string {
  return typeof userId === 'string' ? userId.trim() : '';
}

function buildRoleIdsIdbKey(userId: string): string {
  return `${userId}:${ROLE_IDS_IDB_KEY_SUFFIX}`;
}

function parseRoleIdsPayload(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown; roleIds?: unknown }).data;
  const roleIds =
    Array.isArray((payload as { roleIds?: unknown }).roleIds)
      ? (payload as { roleIds: unknown[] }).roleIds
      : data && typeof data === 'object' && Array.isArray((data as { roleIds?: unknown }).roleIds)
        ? (data as { roleIds: unknown[] }).roleIds
        : [];
  return roleIds.map((id) => String(id).trim()).filter(Boolean);
}

async function fetchUserRoleIdsFromNetwork(userId: string): Promise<string[]> {
  try {
    const res = await apiRequest<{ userId?: string; roleIds?: string[] }>(
      `/api/users/me/roles?userId=${encodeURIComponent(userId)}`,
      {
        callerName: 'userRoleIdsCache',
        disableCache: true,
      },
    );
    if (!res?.success) return [];
    return parseRoleIdsPayload(res);
  } catch {
    return [];
  }
}

async function readRoleIdsFromIndexedDb(userId: string): Promise<string[] | null> {
  if (typeof window === 'undefined') return null;
  try {
    const stored = await getIndexedDbItem<string[]>(buildRoleIdsIdbKey(userId), IDB_OPTIONS);
    if (!Array.isArray(stored)) return null;
    return stored.map((id) => String(id).trim()).filter(Boolean);
  } catch {
    return null;
  }
}

async function writeRoleIdsToIndexedDb(userId: string, ids: string[]): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await setIndexedDbItem(buildRoleIdsIdbKey(userId), ids, IDB_OPTIONS);
  } catch {
    // non-fatal
  }
}

function mirrorRoleIdsOntoUserStore(userId: string, ids: string[]): void {
  try {
    void import('@/stores/user.store').then(({ useUserStore }) => {
      const current = useUserStore.getState().user;
      if (!current || current.id !== userId) return;
      useUserStore.getState().setUser({
        ...current,
        relatedUserRoles: ids.map((id) => ({ id })),
        updatedAt: new Date(),
      });
    });
  } catch {
    // non-fatal
  }
}

/**
 * Clear in-memory role-id cache (IndexedDB full wipe already happens on logout).
 */
export function clearUserRoleIdsMemoryCache(userId?: string | null): void {
  if (userId) {
    const id = normalizeUserId(userId);
    if (id) {
      roleIdsMemory.delete(id);
      roleIdsInflight.delete(id);
    }
    return;
  }
  roleIdsMemory.clear();
  roleIdsInflight.clear();
}

/**
 * Remove one user's encrypted role-ids entry from IndexedDB + memory.
 */
export async function clearCachedUserRoleIds(userId: string | null | undefined): Promise<void> {
  const id = normalizeUserId(userId);
  if (!id) return;
  clearUserRoleIdsMemoryCache(id);
  if (typeof window === 'undefined') return;
  try {
    await removeIndexedDbItem(buildRoleIdsIdbKey(id), IDB_OPTIONS);
  } catch {
    // non-fatal
  }
}

/**
 * Synchronous memory read (null when never hydrated for this user).
 */
export function getCachedUserRoleIdsSync(userId: string | null | undefined): string[] | null {
  const id = normalizeUserId(userId);
  if (!id) return null;
  return roleIdsMemory.has(id) ? (roleIdsMemory.get(id) ?? []) : null;
}

/**
 * Seed / refresh memory + IndexedDB from an already-fetched role-id list (e.g. profile live load).
 * Empty lists clear the cache instead of sticky-poisoning ACL (Viewer-only until next wipe).
 */
export function primeUserRoleIdsMemoryCache(
  userId: string | null | undefined,
  ids: string[],
): void {
  const id = normalizeUserId(userId);
  if (!id) return;
  const cleaned = ids.map((x) => String(x).trim()).filter(Boolean);
  if (cleaned.length === 0) {
    clearUserRoleIdsMemoryCache(id);
    void removeIndexedDbItem(buildRoleIdsIdbKey(id), IDB_OPTIONS).catch(() => {});
    return;
  }
  roleIdsMemory.set(id, cleaned);
  mirrorRoleIdsOntoUserStore(id, cleaned);
  void writeRoleIdsToIndexedDb(id, cleaned);
}

async function loadAndCacheUserRoleIds(
  userId: string,
  options?: { forceNetwork?: boolean },
): Promise<string[]> {
  if (!options?.forceNetwork) {
    const mem = roleIdsMemory.get(userId);
    // [] is truthy — only treat non-empty memory as a hit.
    if (mem && mem.length > 0) return mem;

    const inflight = roleIdsInflight.get(userId);
    if (inflight) return inflight;
  }

  const promise = (async (): Promise<string[]> => {
    try {
      if (!options?.forceNetwork) {
        const fromIdb = await readRoleIdsFromIndexedDb(userId);
        // Do not sticky-hit on empty IDB payloads (same as server role-id cache).
        if (fromIdb && fromIdb.length > 0) {
          roleIdsMemory.set(userId, fromIdb);
          return fromIdb;
        }
      }

      const fromNetwork = await fetchUserRoleIdsFromNetwork(userId);
      if (fromNetwork.length > 0) {
        roleIdsMemory.set(userId, fromNetwork);
        await writeRoleIdsToIndexedDb(userId, fromNetwork);
      } else {
        roleIdsMemory.delete(userId);
        try {
          await removeIndexedDbItem(buildRoleIdsIdbKey(userId), IDB_OPTIONS);
        } catch {
          // non-fatal
        }
      }
      return fromNetwork;
    } finally {
      roleIdsInflight.delete(userId);
    }
  })();

  roleIdsInflight.set(userId, promise);
  return promise;
}

/**
 * Resolve role ids: memory → IndexedDB → network. Dedupes concurrent fetches.
 */
export async function getCachedUserRoleIds(
  userId: string | null | undefined,
): Promise<string[]> {
  const id = normalizeUserId(userId);
  if (!id) return [];
  return loadAndCacheUserRoleIds(id);
}

/**
 * Warm cache after login / `/api/auth/me`. Optionally force a network refresh.
 */
export async function ensureCurrentUserRoleIdsCached(
  userId: string | null | undefined,
  options?: { forceRefresh?: boolean },
): Promise<string[]> {
  const id = normalizeUserId(userId);
  if (!id) return [];

  if (options?.forceRefresh) {
    clearUserRoleIdsMemoryCache(id);
  }

  const ids = await loadAndCacheUserRoleIds(id, {
    forceNetwork: options?.forceRefresh === true,
  });
  mirrorRoleIdsOntoUserStore(id, ids);
  return ids;
}
