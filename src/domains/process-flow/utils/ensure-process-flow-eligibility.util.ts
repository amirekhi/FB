import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';
import { useProcessFlowEligibilityStore } from '@/stores/process-flow-eligibility.store';

const probeKeys = new Set<string>();
const inflightProbes = new Map<string, Promise<void>>();

function isKnownEligible(schemaId: string): boolean {
  const state = useProcessFlowEligibilityStore.getState();
  return state.schemaIds.has(schemaId) || state.probedSchemaIds.has(schemaId);
}

/**
 * Module-level (deduped) ensure for a CRM schema id.
 * Safe to call from any surface — list, card, hierarchy, form, detail.
 * Boots a per-schema active-bindings probe once (Redis-backed BFF; no refresh bypass).
 */
export function ensureProcessFlowEligibilityForSchema(
  tenantDomain: string | null | undefined,
  schemaId: string | null | undefined,
): void {
  const tenant = tenantDomain?.trim();
  const id = schemaId?.trim();
  if (!tenant || !id) return;
  if (isKnownEligible(id)) return;

  const probeKey = `${tenant}::probe::${id}`;
  if (probeKeys.has(probeKey) || inflightProbes.has(probeKey)) return;
  probeKeys.add(probeKey);

  const probe = (async () => {
    try {
      if (isKnownEligible(id)) return;
      const res = await fetchWithAuth(
        `/api/process-flow/active-bindings/${encodeURIComponent(id)}`,
        {
          headers: { 'x-tenant-domain': tenant },
          cache: 'no-store',
        },
      );
      const json = (await res.json()) as {
        items?: Array<{ schemaId?: string }>;
        schemaIds?: string[];
      };
      if (!res.ok) return;
      const fromItems = (json.items ?? [])
        .map((item) => String(item?.schemaId ?? '').trim())
        .filter(Boolean);
      const fromIds = Array.isArray(json.schemaIds)
        ? json.schemaIds.map((value) => String(value ?? '').trim()).filter(Boolean)
        : [];
      // Only trust explicit schema ids from the probe — never treat "any items"
      // as a hit for this schema (avoids false positives on unbound CRM pages).
      const hit = fromItems.includes(id) || fromIds.includes(id);
      if (hit) {
        useProcessFlowEligibilityStore
          .getState()
          .markSchemasEligible([...fromItems, ...fromIds]);
      }
    } catch {
      // non-fatal
    } finally {
      inflightProbes.delete(probeKey);
    }
  })();

  inflightProbes.set(probeKey, probe);
}

/** Test/logout helper — clears in-memory ensure dedupe keys. */
export function resetProcessFlowEligibilityEnsureDedupe(): void {
  probeKeys.clear();
  inflightProbes.clear();
}
