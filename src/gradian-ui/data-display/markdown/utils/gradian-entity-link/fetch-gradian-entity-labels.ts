import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { getSingleValueByRole } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { resolveEntityRecordPageHref } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaTranslatedSingularName } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import {
  entityLabelKey,
  formatResolvedGradianLinkLabel,
  placeholderGradianLinkLabel,
  shortEntityId,
  type GradianEntityLabelEntry,
} from './gradian-entity-link.util';
import { encodeGradianPayload } from '@/gradian-ui/barcode-management/gradian-payload/utils/gradian-payload';

function asRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((r): r is Record<string, unknown> => r != null && typeof r === 'object');
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      return obj.data.filter((r): r is Record<string, unknown> => r != null && typeof r === 'object');
    }
    if (Array.isArray(obj.items)) {
      return obj.items.filter((r): r is Record<string, unknown> => r != null && typeof r === 'object');
    }
  }
  return [];
}

function resolveSingularName(
  schema: FormSchema | null,
  schemaId: string,
  language: string,
): string {
  if (!schema) return schemaId;
  const name = getSchemaTranslatedSingularName(schema, language, schemaId).trim();
  return name || schemaId;
}

/**
 * Fetch labels for gradian entity refs grouped by schema.
 * No persistent cache — callers should debounce content changes.
 * Coalesces in-flight requests for the same fingerprint only.
 */
const inflight = new Map<string, Promise<Map<string, GradianEntityLabelEntry>>>();

export async function fetchGradianEntityLabels(
  bySchema: Map<string, string[]>,
  language?: string,
): Promise<Map<string, GradianEntityLabelEntry>> {
  const lang = (language || getDefaultLanguage() || 'en').trim() || 'en';
  const fingerprint = `${lang}|${[...bySchema.entries()]
    .map(([schemaId, ids]) => `${schemaId}=${[...ids].sort().join(',')}`)
    .sort()
    .join('|')}`;

  if (!fingerprint || fingerprint === `${lang}|`) return new Map();

  const existing = inflight.get(fingerprint);
  if (existing) return existing;

  const promise = (async () => {
    const result = new Map<string, GradianEntityLabelEntry>();

    await Promise.all(
      [...bySchema.entries()].map(async ([schemaId, entityIds]) => {
        const uniqueIds = [...new Set(entityIds.filter(Boolean))];
        if (uniqueIds.length === 0) return;

        let schema: FormSchema | null = null;
        try {
          schema = await getSchemaWithClientCache(schemaId);
        } catch {
          schema = null;
        }
        const singular = resolveSingularName(schema, schemaId, lang);

        let rows: Record<string, unknown>[] = [];
        try {
          const qs = new URLSearchParams({ includeIds: uniqueIds.join(',') });
          const res = await apiRequest<unknown>(
            `/api/data/${encodeURIComponent(schemaId)}?${qs.toString()}`,
            { callerName: 'fetchGradianEntityLabels' },
          );
          if (res?.success) {
            rows = asRows(res.data);
          }
        } catch {
          rows = [];
        }

        const byId = new Map<string, Record<string, unknown>>();
        for (const row of rows) {
          const id = row.id != null ? String(row.id) : '';
          if (id) byId.set(id, row);
        }

        for (const entityId of uniqueIds) {
          const key = entityLabelKey(schemaId, entityId);
          const row = byId.get(entityId) ?? null;
          const pageHref =
            resolveEntityRecordPageHref(row ?? { id: entityId }, schema) ??
            `/page/${encodeURIComponent(schemaId)}/${encodeURIComponent(entityId)}`;
          const href = encodeGradianPayload(schemaId, entityId);

          if (!row) {
            result.set(key, {
              schemaId,
              entityId,
              schemaSingular: singular,
              title: '',
              label: `Unavailable · ${placeholderGradianLinkLabel(schemaId, entityId)}`,
              href,
              pageHref,
              status: 'unavailable',
            });
            continue;
          }

          const title = schema
            ? getSingleValueByRole(schema, row, 'title', '').trim() ||
              shortEntityId(entityId)
            : shortEntityId(entityId);

          result.set(key, {
            schemaId,
            entityId,
            schemaSingular: singular,
            title,
            label: formatResolvedGradianLinkLabel(singular, title),
            href,
            pageHref,
            status: 'ready',
          });
        }
      }),
    );

    return result;
  })();

  inflight.set(fingerprint, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(fingerprint);
  }
}
