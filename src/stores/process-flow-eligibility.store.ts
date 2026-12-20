import { create } from 'zustand';

import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';
import {
  buildProcessFlowEligibilityCacheKey,
  persistProcessFlowEligibilityToCache,
  readProcessFlowEligibilityFromCache,
} from '@/gradian-ui/indexdb-manager/process-flow-eligibility-cache';
import { extractEligibleSchemaIdsFromBindings } from '@/domains/process-flow/utils/extract-eligible-schema-ids.util';
import { isProcessFlowEligibleForSchema } from '@/domains/process-flow/utils/process-flow-eligibility.util';
import type { ProcessFlowActiveBinding } from '@/domains/process-flow/types/contracts';

type ProcessFlowEligibilityState = {
  /** Tenant catalog from `/active-bindings` (may be incomplete/stale). */
  schemaIds: Set<string>;
  /** Per-schema probe hits — survive catalog refresh replacing `schemaIds`. */
  probedSchemaIds: Set<string>;
  loaded: boolean;
  loading: boolean;
  error: string | null;
  cacheKey: string | null;
  refresh: (options?: { tenantDomain?: string; companyId?: string | null; force?: boolean }) => Promise<void>;
  /** Merge schema ids from a per-schema active-bindings probe. */
  markSchemasEligible: (schemaIds: string[]) => void;
  reset: () => void;
};

type ActiveBindingsResponse = {
  success?: boolean;
  items?: ProcessFlowActiveBinding[];
  schemaIds?: string[];
  error?: string;
};

let inflightRefresh: Promise<void> | null = null;

function unionEligibleIds(state: ProcessFlowEligibilityState): Set<string> {
  if (state.probedSchemaIds.size === 0) return state.schemaIds;
  const merged = new Set(state.schemaIds);
  for (const id of state.probedSchemaIds) merged.add(id);
  return merged;
}

function applyCatalogSchemaIds(
  set: (
    partial:
      | Partial<ProcessFlowEligibilityState>
      | ((state: ProcessFlowEligibilityState) => Partial<ProcessFlowEligibilityState>),
  ) => void,
  schemaIds: string[],
  cacheKey: string,
) {
  set({
    schemaIds: new Set(schemaIds),
    loaded: true,
    loading: false,
    error: null,
    cacheKey,
  });
}

export const useProcessFlowEligibilityStore = create<ProcessFlowEligibilityState>((set, get) => ({
  schemaIds: new Set(),
  probedSchemaIds: new Set(),
  loaded: false,
  loading: false,
  error: null,
  cacheKey: null,

  reset: () => {
    set({
      schemaIds: new Set(),
      probedSchemaIds: new Set(),
      loaded: false,
      loading: false,
      error: null,
      cacheKey: null,
    });
  },

  markSchemasEligible: (incoming) => {
    const next = incoming
      .map((id) => String(id ?? '').trim())
      .filter(Boolean);
    if (next.length === 0) return;
    const current = get().probedSchemaIds;
    const merged = new Set(current);
    let changed = false;
    for (const id of next) {
      if (!merged.has(id)) {
        merged.add(id);
        changed = true;
      }
    }
    if (!changed) return;
    set({
      probedSchemaIds: merged,
      loaded: true,
      error: null,
    });
  },

  refresh: async (options) => {
    const tenantDomain = options?.tenantDomain?.trim();
    if (!tenantDomain) {
      set({ loaded: true, loading: false, error: 'missing_tenant' });
      return;
    }

    const cacheKey = buildProcessFlowEligibilityCacheKey(tenantDomain, options?.companyId);
    const current = get();
    const eligibleSize = unionEligibleIds(current).size;

    if (
      !options?.force &&
      current.loaded &&
      current.cacheKey === cacheKey &&
      eligibleSize > 0
    ) {
      return;
    }

    if (inflightRefresh && !options?.force) {
      await inflightRefresh;
      return;
    }

    const fetchFromNetwork = async () => {
      // Eligibility catalog is tenant-wide (no companyId). Company-scoped publish
      // stamps must not hide Flow UX for other selected companies.
      // Steady-state uses Redis (`process_flow_bindings`). Force bypasses Redis
      // only for empty-catalog recovery after publish (see eligibility hook).
      const url = options?.force
        ? '/api/process-flow/active-bindings?refresh=1'
        : '/api/process-flow/active-bindings';
      const res = await fetchWithAuth(url, {
        headers: { 'x-tenant-domain': tenantDomain },
        cache: 'no-store',
      });
      const json = (await res.json()) as ActiveBindingsResponse;
      if (!res.ok) {
        throw new Error(json.error ?? `Failed (${res.status})`);
      }

      const fromResponse = Array.isArray(json.schemaIds) ? json.schemaIds : [];
      const fromItems = extractEligibleSchemaIdsFromBindings(json.items);
      const schemaIds = [
        ...new Set(
          [...fromResponse, ...fromItems]
            .map((id) => String(id ?? '').trim())
            .filter(Boolean),
        ),
      ].sort((a, b) => a.localeCompare(b));

      applyCatalogSchemaIds(set, schemaIds, cacheKey);
      void persistProcessFlowEligibilityToCache(cacheKey, schemaIds);
    };

    const run = async () => {
      set({ loading: true, error: null });

      let servedFreshCache = false;
      if (!options?.force) {
        try {
          const cached = await readProcessFlowEligibilityFromCache(cacheKey);
          if (cached.hit && cached.schemaIds.length > 0) {
            applyCatalogSchemaIds(set, cached.schemaIds, cacheKey);
            // Fresh IndexedDB → paint immediately, then revalidate against BFF/bindings cache.
            if (cached.fresh) {
              servedFreshCache = true;
              void fetchFromNetwork().catch(() => {
                // Keep cached eligibility when background revalidate fails.
              });
            }
          }
        } catch {
          // non-fatal — continue to network
        }
      }

      if (servedFreshCache) {
        return;
      }

      try {
        await fetchFromNetwork();
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const state = get();
        if (unionEligibleIds(state).size > 0 && state.cacheKey === cacheKey) {
          set({ loaded: true, loading: false, error: message });
          return;
        }
        set({
          schemaIds: new Set(),
          loaded: true,
          loading: false,
          error: message,
          cacheKey,
        });
      }
    };

    inflightRefresh = run().finally(() => {
      inflightRefresh = null;
    });
    await inflightRefresh;
  },
}));

/** Sync read for table utilities and non-hook call sites (after bootstrap). */
export function getProcessFlowEligibleSchemaIds(): ReadonlySet<string> {
  return unionEligibleIds(useProcessFlowEligibilityStore.getState());
}

export function isProcessFlowEligibleSchemaIdSync(
  schemaId: string | null | undefined,
  schema?: { processFlow?: { enabled?: boolean } } | null,
): boolean {
  const state = useProcessFlowEligibilityStore.getState();
  return isProcessFlowEligibleForSchema(schemaId, unionEligibleIds(state), schema);
}
