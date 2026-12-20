'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Loader2 } from 'lucide-react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PickerInput } from '@/gradian-ui/form-builder/form-elements/components/PickerInput';
import {
  normalizeOptionArray,
  type NormalizedOption,
} from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { useDashboards } from '@/gradian-ui/dashboard-manager/hooks/use-dashboards';
import {
  getDashboardLocalizedText,
  type DashboardSchema,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import {
  buildDashboardComponentRenderPath,
  parseDashboardComponentRenderPath,
} from '@/gradian-ui/analytics/analytics-embed/dashboard-component-render-url.util';
import { buildDashboardFenceMarkdown } from '@/gradian-ui/data-display/markdown/utils/build-dashboard-fence-markdown.util';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/language-utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';

export interface GradianDashboardComponentInsertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert: (markdown: string) => void;
}

type ComponentOption = {
  id: string;
  label: string;
  description?: string;
};

function collectDashboardComponentOptions(
  schema: DashboardSchema,
  language: string,
  defaultLang: string,
): ComponentOption[] {
  const out: ComponentOption[] = [];
  const seen = new Set<string>();

  const push = (id: string, label: unknown, description?: unknown) => {
    const cid = String(id ?? '').trim();
    if (!cid || seen.has(cid)) return;
    seen.add(cid);
    const resolved =
      getDashboardLocalizedText(label as any, language, defaultLang) || cid;
    const desc = description
      ? getDashboardLocalizedText(description as any, language, defaultLang)
      : undefined;
    out.push({ id: cid, label: resolved, description: desc || undefined });
  };

  for (const kpi of schema.kpis ?? []) {
    push(kpi.id, kpi.label, kpi.description);
  }
  for (const tab of schema.tabs ?? []) {
    for (const component of tab.components ?? []) {
      push(component.id, component.label, component.description);
    }
  }

  return out.sort((a, b) => a.label.localeCompare(b.label, language));
}

export function GradianDashboardComponentInsertDialog({
  open,
  onOpenChange,
  onInsert,
}: GradianDashboardComponentInsertDialogProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = useCallback(
    (key: string, replacements?: Record<string, string | number>) => {
      const raw = getT(key, language, defaultLang);
      if (!replacements) return raw;
      return Object.entries(replacements).reduce(
        (message, [name, value]) => message.replaceAll(`{{${name}}}`, String(value)),
        raw,
      );
    },
    [language, defaultLang],
  );

  const [urlInput, setUrlInput] = useState('');
  const [dashboardIdInput, setDashboardIdInput] = useState('');
  const [componentIdInput, setComponentIdInput] = useState('');
  const [dashboardSelection, setDashboardSelection] = useState<NormalizedOption[]>([]);
  const [componentSelection, setComponentSelection] = useState<NormalizedOption[]>([]);
  const [componentOptions, setComponentOptions] = useState<ComponentOption[]>([]);
  const [componentsLoading, setComponentsLoading] = useState(false);
  const [componentsError, setComponentsError] = useState<string | null>(null);

  const { dashboards, isLoading: dashboardsLoading } = useDashboards({
    summary: true,
    enabled: open,
    callerName: 'GradianDashboardComponentInsertDialog',
  });

  const dashboardOptions = useMemo(() => {
    const options: Array<{ id: string; label: string; description?: string }> = [];
    for (const dashboard of dashboards) {
      const id = String(dashboard.id ?? '').trim();
      if (!id) continue;
      const label =
        getDashboardLocalizedText(dashboard.title, language, defaultLang) || id;
      const description =
        getDashboardLocalizedText(
          dashboard.description ?? dashboard.subtitle,
          language,
          defaultLang,
        ) || undefined;
      options.push({ id, label, description });
    }
    return options.sort((a, b) => a.label.localeCompare(b.label, language));
  }, [dashboards, language, defaultLang]);

  const dashboardPickerConfig = useMemo(
    () => ({
      name: 'gradian-dashboard-picker',
      label: t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_DASHBOARD),
      component: 'picker',
      showAddButton: false,
      options: dashboardOptions,
      metadata: { allowMultiselect: false },
    }),
    [dashboardOptions, t],
  );

  const componentPickerConfig = useMemo(() => {
    if (!dashboardIdInput.trim()) return null;
    return {
      name: 'gradian-dashboard-component-picker',
      label: t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_COMPONENT),
      component: 'picker',
      showAddButton: false,
      options: componentOptions,
      metadata: { allowMultiselect: false },
    };
  }, [dashboardIdInput, componentOptions, t]);

  const parsedRef = useMemo(() => {
    const fromUrl = parseDashboardComponentRenderPath(urlInput.trim());
    if (fromUrl) return fromUrl;
    const did = dashboardIdInput.trim();
    const cid = componentIdInput.trim();
    if (!did || !cid) return null;
    try {
      buildDashboardComponentRenderPath(did, cid);
      return { dashboardId: did, componentId: cid };
    } catch {
      return null;
    }
  }, [urlInput, dashboardIdInput, componentIdInput]);

  const validationError = useMemo(() => {
    const urlTrimmed = urlInput.trim();
    const did = dashboardIdInput.trim();
    const cid = componentIdInput.trim();
    if (!urlTrimmed && !did && !cid) return null;
    if (urlTrimmed && !parseDashboardComponentRenderPath(urlTrimmed)) {
      return t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_ERR_URL);
    }
    if ((did || cid) && (!did || !cid)) {
      return t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_ERR_BOTH_IDS);
    }
    if (did && cid) {
      try {
        buildDashboardComponentRenderPath(did, cid);
      } catch {
        return t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_ERR_IDS);
      }
    }
    return null;
  }, [urlInput, dashboardIdInput, componentIdInput, t]);

  const reset = useCallback(() => {
    setUrlInput('');
    setDashboardIdInput('');
    setComponentIdInput('');
    setDashboardSelection([]);
    setComponentSelection([]);
    setComponentOptions([]);
    setComponentsError(null);
    setComponentsLoading(false);
  }, []);

  const handleClose = useCallback(() => {
    onOpenChange(false);
    reset();
  }, [onOpenChange, reset]);

  const handleConfirm = useCallback(() => {
    if (!parsedRef) return;
    const path = buildDashboardComponentRenderPath(
      parsedRef.dashboardId,
      parsedRef.componentId,
    );
    onInsert(buildDashboardFenceMarkdown(path));
    handleClose();
  }, [parsedRef, onInsert, handleClose]);

  const syncUrlFromIds = useCallback((dashboardId: string, componentId: string) => {
    const did = dashboardId.trim();
    const cid = componentId.trim();
    if (!did || !cid) return;
    try {
      setUrlInput(buildDashboardComponentRenderPath(did, cid));
    } catch {
      /* ignore invalid while typing */
    }
  }, []);

  const handleUrlChange = useCallback(
    (value: string) => {
      setUrlInput(value);
      const ref = parseDashboardComponentRenderPath(value.trim());
      if (!ref) return;
      setDashboardIdInput(ref.dashboardId);
      setComponentIdInput(ref.componentId);
      const dashOpt = dashboardOptions.find((d) => d.id === ref.dashboardId);
      setDashboardSelection(
        dashOpt
          ? [{ id: dashOpt.id, label: dashOpt.label, description: dashOpt.description }]
          : [{ id: ref.dashboardId, label: ref.dashboardId }],
      );
      setComponentSelection([{ id: ref.componentId, label: ref.componentId }]);
    },
    [dashboardOptions],
  );

  const loadComponentsForDashboard = useCallback(
    async (dashboardId: string) => {
      const did = dashboardId.trim();
      if (!did) {
        setComponentOptions([]);
        return;
      }
      setComponentsLoading(true);
      setComponentsError(null);
      try {
        const response = await apiRequest<DashboardSchema>(
          `/api/dashboards/${encodeURIComponent(did)}`,
          {
            disableCache: true,
            callerName: 'GradianDashboardComponentInsertDialog.components',
          },
        );
        if (!response.success || !response.data) {
          throw new Error(
            response.error || t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_ERR_LOAD),
          );
        }
        setComponentOptions(
          collectDashboardComponentOptions(response.data, language, defaultLang),
        );
      } catch (error) {
        setComponentOptions([]);
        setComponentsError(
          error instanceof Error
            ? error.message
            : t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_ERR_LOAD),
        );
      } finally {
        setComponentsLoading(false);
      }
    },
    [language, defaultLang, t],
  );

  useEffect(() => {
    if (!open) return;
    const did = dashboardIdInput.trim();
    if (!did) {
      setComponentOptions([]);
      setComponentsError(null);
      return;
    }
    void loadComponentsForDashboard(did);
  }, [open, dashboardIdInput, loadComponentsForDashboard]);

  useEffect(() => {
    if (!open || !componentIdInput.trim() || componentOptions.length === 0) return;
    const match = componentOptions.find((c) => c.id === componentIdInput.trim());
    if (!match) return;
    setComponentSelection((prev) => {
      if (prev[0]?.id === match.id && prev[0]?.label === match.label) return prev;
      return [{ id: match.id, label: match.label, description: match.description }];
    });
  }, [open, componentIdInput, componentOptions]);

  const handleDashboardChange = useCallback(
    (value: unknown) => {
      const next = normalizeOptionArray(value);
      setDashboardSelection(next);
      const did = next[0]?.id ? String(next[0].id) : '';
      setDashboardIdInput(did);
      setComponentIdInput('');
      setComponentSelection([]);
      setUrlInput('');
    },
    [],
  );

  const handleComponentChange = useCallback(
    (value: unknown) => {
      const next = normalizeOptionArray(value);
      setComponentSelection(next);
      const cid = next[0]?.id ? String(next[0].id) : '';
      setComponentIdInput(cid);
      syncUrlFromIds(dashboardIdInput, cid);
    },
    [dashboardIdInput, syncUrlFromIds],
  );

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      title={
        <span className="inline-flex items-center gap-2">
          <LayoutDashboard
            className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-400"
            aria-hidden
          />
          {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_TITLE)}
        </span>
      }
      size="sm"
      className="!h-auto max-h-[min(70dvh,32rem)] sm:max-w-lg lg:max-w-lg"
      stackAboveElevatedDrawer
      footerLeftActions={
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={!parsedRef || Boolean(validationError)}
        >
          {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_INSERT)}
        </Button>
      }
    >
      <div className="space-y-4 px-3 py-0 sm:px-4">
        <div className="space-y-2">
          {dashboardsLoading && dashboardOptions.length === 0 ? (
            <p className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_LOADING_DASHBOARDS)}
            </p>
          ) : (
            <PickerInput
              config={dashboardPickerConfig}
              value={dashboardSelection}
              onChange={handleDashboardChange}
            />
          )}
          {componentPickerConfig ? (
            componentsLoading ? (
              <p className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_LOADING_COMPONENTS)}
              </p>
            ) : (
              <PickerInput
                key={dashboardIdInput}
                config={componentPickerConfig}
                value={componentSelection}
                onChange={handleComponentChange}
              />
            )
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_PICK_DASHBOARD_HINT)}
            </p>
          )}
          {componentsError ? (
            <p className="text-sm text-red-600 dark:text-red-400">{componentsError}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="gradian-dashboard-component-url">
            {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_RENDER_URL)}
          </Label>
          <Input
            id="gradian-dashboard-component-url"
            value={urlInput}
            onChange={(event) => handleUrlChange(event.target.value)}
            placeholder={t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_URL_PLACEHOLDER)}
            autoComplete="off"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_URL_HINT)}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="gradian-dashboard-id">
              {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_DASHBOARD_ID)}
            </Label>
            <Input
              id="gradian-dashboard-id"
              value={dashboardIdInput}
              onChange={(event) => {
                const did = event.target.value;
                setDashboardIdInput(did);
                setDashboardSelection(
                  did.trim()
                    ? [
                        {
                          id: did.trim(),
                          label:
                            dashboardOptions.find((d) => d.id === did.trim())?.label ||
                            did.trim(),
                        },
                      ]
                    : [],
                );
                setComponentIdInput('');
                setComponentSelection([]);
                setUrlInput('');
              }}
              placeholder="lims-analytics"
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gradian-dashboard-component-id">
              {t(TRANSLATION_KEYS.MARKDOWN_DASHBOARD_COMPONENT_COMPONENT_ID)}
            </Label>
            <Input
              id="gradian-dashboard-component-id"
              value={componentIdInput}
              onChange={(event) => {
                const cid = event.target.value;
                setComponentIdInput(cid);
                setComponentSelection(
                  cid.trim()
                    ? [
                        {
                          id: cid.trim(),
                          label:
                            componentOptions.find((c) => c.id === cid.trim())?.label ||
                            cid.trim(),
                        },
                      ]
                    : [],
                );
                syncUrlFromIds(dashboardIdInput, cid);
              }}
              placeholder="limsAssayControlChart"
              autoComplete="off"
            />
          </div>
        </div>
        {validationError ? (
          <p className="text-sm text-red-600 dark:text-red-400">{validationError}</p>
        ) : null}
      </div>
    </Modal>
  );
}
