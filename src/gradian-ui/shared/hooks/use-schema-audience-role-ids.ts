'use client';

import { useEffect, useState } from 'react';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import {
  collectAudienceRoleIds,
} from '@/gradian-ui/shared/utils/schema-access-mappings.util';

/**
 * Loads schema and returns `audienceRoleIds` for sticky/discussion audience role pickers.
 * Prefers BFF projection; falls back to collecting from mappings when present (e.g. System Admin).
 */
export function useSchemaAudienceRoleIds(
  schemaId: string | null | undefined,
  enabled = true,
): { audienceRoleIds: string[]; loading: boolean } {
  const [audienceRoleIds, setAudienceRoleIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = schemaId?.trim() ?? '';
    if (!enabled || !id) {
      setAudienceRoleIds([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const schema = await getSchemaWithClientCache(id);
        if (cancelled) return;
        const projected = Array.isArray(schema?.audienceRoleIds)
          ? schema!.audienceRoleIds!
              .map((r) => String(r ?? '').trim())
              .filter(Boolean)
          : [];
        if (projected.length > 0) {
          setAudienceRoleIds([...new Set(projected)]);
          return;
        }
        if (schema?.schemaAccessMappings) {
          setAudienceRoleIds(collectAudienceRoleIds(schema.schemaAccessMappings));
          return;
        }
        setAudienceRoleIds([]);
      } catch {
        if (!cancelled) setAudienceRoleIds([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [schemaId, enabled]);

  return { audienceRoleIds, loading };
}
