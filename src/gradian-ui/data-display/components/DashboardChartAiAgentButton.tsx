'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Sparkles } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { AiAgentDialog } from '@/gradian-ui/ai/builder/components/AiAgentDialog';
import type { AiAgent } from '@/gradian-ui/ai/builder/types';
import type { FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import type { DashboardDateCalendarType } from '@/gradian-ui/data-display/types/dashboard-schema';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { buildDashboardChartAiContextToon } from '@/gradian-ui/data-display/utils/dashboard-chart-ai-context';
import { appendDashboardContextQueryParams } from '@/gradian-ui/data-display/utils/dashboard-overall-ai-agent-utils';
import { buildTileCustomOutputByDataSourceRoute } from '@/gradian-ui/data-display/utils/tile-custom-output-route';
import type { DashboardComponentConfig } from '@/gradian-ui/data-display/types/dashboard-schema';
import { buildChartCustomOutputForTile } from '@/gradian-ui/analytics/charts/shared/utils/chart-custom-output-dispatch';
import { readCategoryDrillFromContextQuery } from '@/gradian-ui/analytics/charts/shared/utils/drill-down-utils';
import { readCompareSelectedIdsFromContextQuery } from '@/gradian-ui/analytics/charts/shared/utils/chart-compare-mode';
import { resolveXTenantDomainHeader } from '@/domains/auth/utils/tenant-domain-header.util';
import { useTenantStore } from '@/stores/tenant.store';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';
import {
  resolveEffectiveDashboardCalendar,
  rewriteDatasetDatesToGregorianForExport,
} from '@/gradian-ui/analytics/charts/shared/utils/chart-date-utils';

function buildDashboardAiFetchHeaders(): HeadersInit {
  const headers: Record<string, string> = { Accept: 'application/json' };
  try {
    const tenant = resolveXTenantDomainHeader(useTenantStore.getState().selectedTenant);
    if (tenant) headers['X-Tenant-Domain'] = tenant;
  } catch {
    // tenant store may be unavailable during SSR/hydration
  }
  return headers;
}
/** Shared stub schema for `AiAgentDialog` when context is dashboard chart data (not a form record). */
export const DASHBOARD_AI_STUB_SCHEMA = {
  id: 'dashboard-ai-context',
  singular_name: 'Dashboard chart',
  plural_name: 'Dashboard charts',
  fields: [],
  sections: [],
} as FormSchema;

/** Inline YAML/embed: dataset already in memory — no dashboard registry or preload GET. */
function buildInlineDatasetQuickAction(agentId: string, chartLabel: string): QuickAction {
  return {
    id: `inline-ai-${agentId}-${Date.now()}`,
    label: 'AI',
    action: 'runAiAgent',
    agentId,
    runType: 'manual',
    displayType: 'hideForm',
    preloadRoutes: [],
  };
}

export interface DashboardChartAiAgentButtonProps {
  /** Resolved agent id from component/KPI (`aiAgentId` or legacy `agentId` for tab components). */
  aiAgentId?: string;
  /** Dashboard schema id (URL segment). Omit when using `preloadDataSourceUrl`. */
  dashboardId?: string;
  /** KPI `id` or tab component `id` — matches `/api/dashboards/.../[component-id]/custom-output`. */
  tileId?: string;
  /**
   * When set (e.g. presentation analytics), AI preload uses
   * `GET /api/analytics/tile-custom-output?dataSourceUrl=...` instead of the dashboard registry.
   */
  preloadDataSourceUrl?: string;
  /**
   * When true (or when dataset is present without a real dashboard id), build custom-output
   * client-side from `dataset` — used by YAML/markdown analytics embeds.
   * Preferring in-memory `dataset` whenever present (dashboard tiles included).
   */
  useInlineDataset?: boolean;
  /** Required with `preloadDataSourceUrl` — e.g. `line`, `indicator`, `insight`. */
  componentType?: string;
  /** Optional chart key appended to the data source fetch. */
  chartKey?: string;
  /** Localized tile title = `component.label` or KPI `label` (shown in TOON as `component_label`). */
  chartLabel: string;
  /** Localized dashboard title (schema `title`). */
  dashboardTitle: string;
  /** Localized dashboard subtitle when present (schema `subtitle`). */
  dashboardSubtitle?: string;
  /** Localized tile description = `component.description` or KPI `description` if any (TOON `component_description`). */
  chartDescription?: string;
  /** Optional; superseded by GET custom-output when opening the dialog. */
  dataset?: unknown;
  /** When the tile has a date category axis, pass Chart Setting values so the AI prompt includes calendar + hierarchy (e.g. Date, Year > Month > Date). */
  dateCalendarType?: DashboardDateCalendarType;
  dateHierarchyId?: string;
  /** When the chart supports “Show today” and the category is date: whether the vertical today line is on. */
  showTodayLine?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
  /**
   * `square` — compact header control on chart cards (default).
   * `ghost` — plain icon like refresh/maximize on KPI indicator tiles.
   */
  buttonAppearance?: 'square' | 'ghost';
  /**
   * Forwarded as query params on `custom-output` (e.g. schemaId / instanceId for
   * instance-scoped dashboards, live category drill depth).
   */
  contextQuery?: Record<string, unknown> | null;
  /** Used for inline custom-output (YAML embeds) so box-plot drill matches the viewer. */
  component?: DashboardComponentConfig;
}

export function DashboardChartAiAgentButton({
  aiAgentId,
  dashboardId,
  tileId,
  preloadDataSourceUrl,
  useInlineDataset: _useInlineDataset = false,
  componentType,
  chartKey,
  chartLabel,
  dashboardTitle,
  dashboardSubtitle,
  chartDescription,
  dataset,
  dateCalendarType,
  dateHierarchyId,
  showTodayLine,
  disabled = false,
  'aria-label': ariaLabel = 'Open AI agent for this chart',
  buttonAppearance = 'square',
  contextQuery,
  component,
}: DashboardChartAiAgentButtonProps) {
  const [open, setOpen] = useState(false);
  const [agent, setAgent] = useState<AiAgent | null>(null);
  const [action, setAction] = useState<QuickAction | null>(null);
  const [dialogData, setDialogData] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const resolvedCalendar = resolveEffectiveDashboardCalendar({
    language,
    explicitCalendar: dateCalendarType,
  });

  const promptPrefix = useMemo(
    () =>
      buildDashboardChartAiContextToon({
        dashboardTitle,
        dashboardSubtitle,
        tileLabel: chartLabel,
        tileDescription: chartDescription,
        uiLanguage: language,
        dateCalendarType: resolvedCalendar,
        dateHierarchyId,
        showTodayLine,
      }),
    [
      dashboardTitle,
      dashboardSubtitle,
      chartLabel,
      chartDescription,
      language,
      resolvedCalendar,
      dateHierarchyId,
      showTodayLine,
    ]
  );

  const handleOpen = useCallback(async () => {
    const id = aiAgentId?.trim();
    const preloadUrl = preloadDataSourceUrl?.trim();
    const ctype = componentType?.trim();
    const did = dashboardId?.trim();
    const tid = tileId?.trim();
    const hasRealDashboard = Boolean(did && tid && did !== 'analytics-embed');
    // Prefer in-memory tile data so the sparkle does not wait on custom-output GET.
    const canUseInline = dataset != null && Boolean(ctype);

    if (!id) {
      toast.error('AI agent is not configured.');
      return;
    }
    if (preloadUrl) {
      if (!ctype) {
        toast.error('Chart type is not configured for AI preload.');
        return;
      }
    } else if (!canUseInline && !hasRealDashboard) {
      toast.error('AI agent or chart data is not configured.');
      return;
    }

    setLoading(true);
    try {
      if (canUseInline) {
        const agentRes = await fetch(`/api/ai/agents/${encodeURIComponent(id)}`, {
          method: 'GET',
          headers: buildDashboardAiFetchHeaders(),
          credentials: 'include',
        });
        const agentText = await agentRes.text();
        let agentJson: { success?: boolean; data?: unknown; error?: string } | null = null;
        if (agentText.trim()) {
          try {
            agentJson = JSON.parse(agentText) as {
              success?: boolean;
              data?: unknown;
              error?: string;
            };
          } catch {
            toast.error('AI agent response was not valid JSON');
            return;
          }
        }
        if (!agentRes.ok || !agentJson?.success || !agentJson?.data) {
          const msg = agentJson?.error || 'AI agent is not available';
          toast.error(String(msg));
          loggingCustom(LogType.CLIENT_LOG, 'error', `[DashboardChartAiAgentButton] ${msg}`);
          return;
        }
        const categoryDrill = readCategoryDrillFromContextQuery(contextQuery);
        const compareSelectedIds = readCompareSelectedIdsFromContextQuery(contextQuery);
        const envelope = buildChartCustomOutputForTile({
          componentType: ctype!,
          dataset,
          component,
          ...categoryDrill,
          compareSelectedIds,
          calendar: resolvedCalendar,
        });
        const loaded = agentJson.data as AiAgent;
        const canonicalId = String(loaded.id ?? id).trim() || id;
        setAgent(loaded);
        setDialogData(envelope as unknown as Record<string, unknown>);
        setAction(buildInlineDatasetQuickAction(canonicalId, chartLabel));
        setOpen(true);
        return;
      }

      // Opt into format=json: endpoint defaults to text/yaml; dialog needs the envelope.
      const jsonQuery = { ...(contextQuery ?? {}), format: 'json' };
      const customOutputUrl = preloadUrl
        ? appendDashboardContextQueryParams(
            buildTileCustomOutputByDataSourceRoute({
              dataSourceUrl: preloadUrl,
              componentType: ctype!,
              chartKey: chartKey?.trim() || undefined,
            }),
            jsonQuery,
          )
        : appendDashboardContextQueryParams(
            `/api/dashboards/${encodeURIComponent(did!)}/${encodeURIComponent(tid!)}/custom-output`,
            jsonQuery,
          );

      const [agentRes, customRes] = await Promise.all([
        fetch(`/api/ai/agents/${encodeURIComponent(id)}`, {
          method: 'GET',
          headers: buildDashboardAiFetchHeaders(),
          credentials: 'include',
        }),
        fetch(customOutputUrl, {
          method: 'GET',
          headers: buildDashboardAiFetchHeaders(),
          credentials: 'include',
        }),
      ]);
      const parseJsonBody = async (res: Response) => {
        const text = await res.text();
        if (!text.trim()) return null;
        return JSON.parse(text) as { success?: boolean; data?: unknown; error?: string };
      };
      let agentJson: { success?: boolean; data?: unknown; error?: string } | null = null;
      let customJson: { success?: boolean; data?: unknown; error?: string } | null = null;
      try {
        agentJson = await parseJsonBody(agentRes);
      } catch {
        toast.error('AI agent response was not valid JSON');
        return;
      }
      try {
        customJson = await parseJsonBody(customRes);
      } catch {
        toast.error('Tile data response was not valid JSON');
        return;
      }

      if (!agentRes.ok || !agentJson?.success || !agentJson?.data) {
        const msg = agentJson?.error || 'AI agent is not available';
        toast.error(String(msg));
        loggingCustom(LogType.CLIENT_LOG, 'error', `[DashboardChartAiAgentButton] ${msg}`);
        return;
      }
      if (!customRes.ok || !customJson?.success) {
        const msg = customJson?.error || 'Failed to load tile data for AI';
        toast.error(String(msg));
        loggingCustom(LogType.CLIENT_LOG, 'error', `[DashboardChartAiAgentButton] ${msg}`);
        return;
      }
      const loaded = agentJson.data as AiAgent;
      const canonicalId = String(loaded.id ?? id).trim() || id;
      setAgent(loaded);
      const payload = (customJson.data ?? {}) as Record<string, unknown>;
      if (payload.dataset !== undefined) {
        payload.dataset = rewriteDatasetDatesToGregorianForExport(payload.dataset);
      }
      payload.calendar = resolvedCalendar;
      setDialogData(payload);
      // Data already fetched — use inline action so "Do the magic" does not re-GET custom-output.
      setAction(buildInlineDatasetQuickAction(canonicalId, chartLabel));
      setOpen(true);
    } catch (e) {
      toast.error('Failed to load AI agent');
      loggingCustom(
        LogType.CLIENT_LOG,
        'error',
        `[DashboardChartAiAgentButton] ${e instanceof Error ? e.message : String(e)}`
      );
    } finally {
      setLoading(false);
    }
  }, [
    aiAgentId,
    chartKey,
    chartLabel,
    component,
    componentType,
    contextQuery,
    dashboardId,
    dataset,
    preloadDataSourceUrl,
    resolvedCalendar,
    tileId,
  ]);

  const handleClose = useCallback(() => {
    setOpen(false);
    setAgent(null);
    setAction(null);
    setDialogData({});
  }, []);

  if (!aiAgentId?.trim()) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant={buttonAppearance === 'ghost' ? 'ghost' : 'square'}
        size={buttonAppearance === 'ghost' ? 'xs' : 'icon'}
        className={
          buttonAppearance === 'ghost'
            ? 'bg-transparent hover:bg-transparent dark:hover:bg-transparent p-0 text-slate-500 dark:text-slate-300 shrink-0'
            : 'shrink-0'
        }
        onClick={(e) => {
          e.stopPropagation();
          void handleOpen();
        }}
        disabled={disabled || loading}
        aria-busy={loading}
        aria-label={loading ? 'Loading AI agent…' : ariaLabel}
        title={loading ? 'Loading AI agent…' : ariaLabel}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Sparkles className="h-4 w-4" aria-hidden />
        )}
      </Button>

      {open && agent && action ? (
        <AiAgentDialog
          isOpen={open}
          onClose={handleClose}
          action={action}
          schema={DASHBOARD_AI_STUB_SCHEMA}
          data={Object.keys(dialogData).length > 0 ? dialogData : (dataset ?? {})}
          agent={agent}
          defaultMaximized
          promptPrefix={promptPrefix}
        />
      ) : null}
    </>
  );
}
