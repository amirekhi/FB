/**
 * Quick actions for bulk dashboard AI analysis — preload routes point at
 * `GET /api/dashboards/:dashboardId/:tileId/custom-output` (stable, hides raw data URLs).
 */

import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';

/** Appends non-empty formData fields (e.g. schemaId, instanceId) as query params. */
export function appendDashboardContextQueryParams(
  route: string,
  formData?: Record<string, unknown> | null,
): string {
  const base = route.trim();
  if (!base || !formData) return base;
  const entries = Object.entries(formData)
    .map(([key, value]) => [key, value == null ? '' : String(value).trim()] as const)
    .filter(([, value]) => Boolean(value));
  if (entries.length === 0) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    for (const [key, value] of entries) {
      resolved.searchParams.set(key, value);
    }
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return base;
  }
}

export function buildDashboardOverallQuickAction(
  agentId: string,
  dashboardId: string,
  routeItems: Array<{
    tileId: string;
    label: string;
    /** Merged on top of `contextQuery` for this tile (e.g. live compare selection). */
    tileContextQuery?: Record<string, unknown> | null;
  }>,
  /** Forwarded to custom-output so instance-scoped dashboards resolve dataSourceUrl templates. */
  contextQuery?: Record<string, unknown> | null,
  language?: string,
  fallbackLanguage?: string,
): QuickAction {
  const byTile = new Map<string, { labels: string[]; tileContextQuery?: Record<string, unknown> | null }>();
  for (const { tileId, label, tileContextQuery } of routeItems) {
    const id = tileId?.trim();
    if (!id) continue;
    const prev = byTile.get(id);
    if (!prev) {
      byTile.set(id, { labels: [label], tileContextQuery });
    } else {
      prev.labels.push(label);
      if (tileContextQuery && Object.keys(tileContextQuery).length > 0) {
        prev.tileContextQuery = { ...(prev.tileContextQuery ?? {}), ...tileContextQuery };
      }
    }
  }

  const tileSummaryDescription = getT(
    TRANSLATION_KEYS.DASHBOARD_AI_TILE_SUMMARY_DESCRIPTION,
    language,
    fallbackLanguage,
  );

  const did = dashboardId.trim();
  const preloadRoutes = [...byTile.entries()].map(([tileId, { labels, tileContextQuery }]) => {
    const mergedQuery =
      contextQuery || tileContextQuery
        ? { ...(contextQuery ?? {}), ...(tileContextQuery ?? {}), format: 'yaml' }
        : { format: 'yaml' };
    const route = appendDashboardContextQueryParams(
      `/api/dashboards/${encodeURIComponent(did)}/${encodeURIComponent(tileId)}/custom-output`,
      mergedQuery,
    );
    const title =
      labels.length > 1 ? `${labels[0]} (+${labels.length - 1} more)` : labels[0] || tileId;
    return {
      route,
      title,
      description: tileSummaryDescription,
      method: 'GET' as const,
      outputFormat: 'yaml' as const,
    };
  });

  return {
    id: `dashboard-overall-ai-${Date.now()}`,
    label: 'Analyse dashboard',
    action: 'runAiAgent',
    agentId,
    runType: 'manual',
    displayType: 'hideForm',
    preloadRoutes,
  };
}

/**
 * Overall analyse when tile custom-output payloads were already fetched client-side.
 * Empty preloadRoutes so "Do the magic" does not re-fetch before first token.
 */
export function buildDashboardOverallInlineQuickAction(agentId: string): QuickAction {
  return {
    id: `dashboard-overall-ai-inline-${Date.now()}`,
    label: 'Analyse dashboard',
    action: 'runAiAgent',
    agentId,
    runType: 'manual',
    displayType: 'hideForm',
    preloadRoutes: [],
  };
}
