'use client';

import { createIndexedDbStore } from '@/gradian-ui/shared/utils/indexdb-utils';
import { isClientStorageEncryptionEnabled } from '@/gradian-ui/indexdb-manager/utils/crypto';
import type { OutgoingRelationKind } from '@/gradian-ui/shared/domain/utils/outgoing-relation-kinds.util';

/**
 * Thin IndexedDB cache for outgoing relation kinds.
 * Kept separate from `outgoing-kinds-to-relation-menu` so logout / React Query
 * cache wipes do not dynamically import the heavy menu builder (Turbopack HMR
 * was warning when that async loader outlived a deleted provider module).
 */

let outgoingKindsStoreCache: ReturnType<typeof createIndexedDbStore<OutgoingRelationKind[]>> | null =
  null;

function getOutgoingKindsStore() {
  if (!outgoingKindsStoreCache) {
    outgoingKindsStoreCache = createIndexedDbStore<OutgoingRelationKind[]>({
      namespace: 'relation-outgoing-kinds',
      encryptData: isClientStorageEncryptionEnabled(),
    });
  }
  return outgoingKindsStoreCache;
}

export async function clearOutgoingKindsCache(): Promise<void> {
  try {
    const store = getOutgoingKindsStore();
    await store.clear();
  } catch {
    // ignore — cache is optional
  }
}

export async function readCachedOutgoingKinds(
  sourceSchema: string,
): Promise<OutgoingRelationKind[] | null> {
  try {
    const store = getOutgoingKindsStore();
    const cached = await store.get(sourceSchema);
    return Array.isArray(cached) ? cached : null;
  } catch {
    return null;
  }
}

export async function writeCachedOutgoingKinds(
  sourceSchema: string,
  rows: OutgoingRelationKind[],
): Promise<void> {
  try {
    const store = getOutgoingKindsStore();
    await store.set(sourceSchema, rows);
  } catch {
    // ignore
  }
}
