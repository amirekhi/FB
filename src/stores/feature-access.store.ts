import { create } from 'zustand';

import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import { CANONICAL_FEATURE_CODES } from '@/domains/auth/system-features/feature-codes';
import {
  clearFeatureManifestMemoryCache,
  primeFeatureManifestCache,
  readCachedFeatureManifest,
} from '@/gradian-ui/shared/utils/feature-manifest.cache';
import { useUserStore } from '@/stores/user.store';

type FeatureAccessState = {
  featureIds: Set<string>;
  loaded: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  reset: () => void;
};

function currentUserId(): string {
  return String(useUserStore.getState().user?.id || '').trim();
}

async function fetchManifestFromNetwork(): Promise<string[]> {
  if (DEMO_MODE) {
    return [...CANONICAL_FEATURE_CODES];
  }
  const res = await fetch('/api/system-features/manifest', { credentials: 'include', cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`manifest ${res.status}`);
  }
  const body = (await res.json()) as { success?: boolean; featureIds?: string[] };
  if (!body?.success || !Array.isArray(body.featureIds)) {
    throw new Error('manifest_invalid');
  }
  return body.featureIds.filter((x) => typeof x === 'string');
}

export const useFeatureAccessStore = create<FeatureAccessState>((set, get) => ({
  featureIds: new Set(),
  loaded: false,
  error: null,
  reset: () => {
    clearFeatureManifestMemoryCache();
    set({ featureIds: new Set<string>(), loaded: false, error: null });
  },
  refresh: async () => {
    const userId = currentUserId();

    // Stale-while-revalidate: hydrate from encrypted IndexedDB before network.
    if (userId && get().featureIds.size === 0) {
      try {
        const cached = await readCachedFeatureManifest(userId);
        if (cached && cached.length > 0) {
          set({ featureIds: new Set(cached), loaded: true, error: null });
        }
      } catch {
        // non-fatal
      }
    }

    try {
      const ids = await fetchManifestFromNetwork();
      if (userId) {
        primeFeatureManifestCache(userId, ids);
      }
      set({ featureIds: new Set(ids), loaded: true, error: null });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'manifest_failed';
      // Prefer already-hydrated store; else encrypted IndexedDB failover.
      if (get().featureIds.size === 0 && userId) {
        try {
          const cached = await readCachedFeatureManifest(userId);
          if (cached && cached.length > 0) {
            set({ featureIds: new Set(cached), loaded: true, error: message });
            return;
          }
        } catch {
          // fall through
        }
      }
      set((prev) => ({
        // Keep a previously good manifest so a 401/502 flap does not 403 licensed admins.
        featureIds: prev.featureIds,
        loaded: true,
        error: message,
      }));
    }
  },
}));
