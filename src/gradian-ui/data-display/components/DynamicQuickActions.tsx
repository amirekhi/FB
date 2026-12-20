'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QuickAction, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { FormModal } from '@/gradian-ui/form-builder/components/FormModal';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getDetailEndpoint } from '@/gradian-ui/shared/utils/external-base-url';
import { replaceDynamicContext, replaceDynamicContextInObject } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { AiAgentDialog } from '@/gradian-ui/ai/builder/components/AiAgentDialog';
import { AiResponseListDialog } from '@/gradian-ui/ai/builder/components/AiResponseListDialog';
import { getEncryptedSkipKey } from '@/gradian-ui/shared/utils/skip-key-storage';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { DetailPageMetadataDialog } from '@/gradian-ui/schema-manager/components/DetailPageMetadataDialog';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useLanguageStore } from '@/stores/language.store';
import { resolveDisplayLabel, getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { toast } from '@/components/ui/sonner';
import { OperationResearchResultDialog } from '@/domains/operation-research/components/OperationResearchResultDialog';
import { resolveGoOrOpenUrlTarget } from '@/gradian-ui/data-display/utils/resolve-quick-action-url.util';

/** Sidebar quick actions — compact ghost rows (detail page rail). */
const SIDEBAR_QUICK_ACTION_BUTTON_CLASS = cn(
  'group relative h-8! min-h-8! max-h-8! w-full justify-start gap-2 overflow-hidden rounded-lg border-0',
  'bg-transparent px-2 py-0 text-start text-xs font-medium tracking-tight text-slate-700 shadow-none',
  'transition-[background-color,color,transform] duration-200 ease-out',
  'hover:bg-slate-100/90 hover:text-slate-950 active:scale-[0.99]',
  'dark:bg-transparent dark:text-slate-200 dark:hover:bg-white/[0.06] dark:hover:text-white',
  'focus-visible:ring-2 focus-visible:ring-slate-300/80 dark:focus-visible:ring-white/20',
);

const SIDEBAR_QUICK_ACTION_ICON_WELL_CLASS = cn(
  'flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
  'bg-slate-100 text-slate-600',
  'transition-[background-color,color] duration-200 ease-out',
  'group-hover:bg-slate-200/90 group-hover:text-slate-800',
  'dark:bg-white/[0.08] dark:text-slate-300',
  'dark:group-hover:bg-white/[0.12] dark:group-hover:text-slate-100',
);

const SIDEBAR_QUICK_ACTION_ICON_CLASS = 'h-3.5 w-3.5 shrink-0';

const SIDEBAR_QUICK_ACTION_DESTRUCTIVE_CLASS = cn(
  SIDEBAR_QUICK_ACTION_BUTTON_CLASS,
  'text-rose-700 hover:bg-rose-50 hover:text-rose-900',
  'dark:text-rose-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-100',
);

const SIDEBAR_QUICK_ACTION_DESTRUCTIVE_ICON_WELL_CLASS = cn(
  SIDEBAR_QUICK_ACTION_ICON_WELL_CLASS,
  'bg-rose-50 text-rose-600 group-hover:bg-rose-100 group-hover:text-rose-700',
  'dark:bg-rose-500/15 dark:text-rose-300 dark:group-hover:bg-rose-500/25 dark:group-hover:text-rose-100',
);

const SIDEBAR_QUICK_ACTIONS_CARD_CLASS = cn(
  'overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-2.5 shadow-none',
  'dark:border-white/[0.08] dark:bg-[#16141c]',
);

const SIDEBAR_QUICK_ACTIONS_LIST_CLASS = 'flex flex-col gap-0.5';
/** Match `HierarchyActionsMenu` minimal row controls (h-7 ghost icons). */
const INLINE_COMPACT_BUTTON_CLASS =
  'h-7! min-h-7! max-h-7! rounded-md bg-transparent text-slate-500 dark:text-slate-300 hover:text-violet-700 dark:hover:text-violet-200 hover:bg-violet-50 dark:hover:bg-violet-500/15 border-0 shadow-none';

const INLINE_COMPACT_DESTRUCTIVE_BUTTON_CLASS =
  'h-7! min-h-7! max-h-7! rounded-md bg-transparent text-slate-500 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-transparent dark:hover:bg-transparent border-0 shadow-none';

/** Match form toolbar submit (`Button` default size = h-10) beside compact row icons. */
const INLINE_COMPACT_ICON_LABEL_BUTTON_CLASS =
  'h-10! min-h-10! max-h-10! max-w-[min(12rem,100%)] shrink-0 gap-1.5 rounded-full px-3 text-xs font-semibold shadow-none';

const INLINE_COMPACT_ICON_LABEL_SURFACE_CLASS =
  'bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25 border-0';

const INLINE_COMPACT_ICON_LABEL_DESTRUCTIVE_SURFACE_CLASS =
  'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25 border-0';

/** Do not use `variant="square"` here — square forces w-10 and crushes icon+label. */
const INLINE_SQUIRCLE_ICON_LABEL_BUTTON_CLASS = cn(
  'inline-flex h-10! min-h-10! max-h-10! w-auto! min-w-0! max-w-[min(14rem,100%)] shrink-0 items-center justify-center gap-1.5! px-2.5! py-0!',
  'rounded-full border-2 border-slate-100 bg-slate-100 shadow-sm',
  'dark:border-slate-700 dark:bg-slate-700',
  'text-slate-500 dark:text-slate-300 hover:border-violet-200 hover:bg-violet-50',
  'dark:hover:border-violet-500/40 dark:hover:bg-violet-500/15 hover:text-violet-700! dark:hover:text-violet-200!',
);

const INLINE_SQUIRCLE_DESTRUCTIVE_ICON_LABEL_BUTTON_CLASS = cn(
  INLINE_SQUIRCLE_ICON_LABEL_BUTTON_CLASS,
  'hover:border-red-200 hover:bg-red-50 dark:hover:border-red-500/40 dark:hover:bg-red-500/15 hover:text-red-600! dark:hover:text-red-400!',
);

const INLINE_SQUIRCLE_ICON_BUTTON_CLASS =
  'relative shrink-0 gap-0! p-0 h-10! min-h-10! w-10! min-w-10! items-center justify-center [&_svg]:block';

function resolveSidebarQuickActionVariant(
  _variant: QuickAction['variant'] | undefined,
): React.ComponentProps<typeof Button>['variant'] {
  // Ghost rows; surface chrome comes from SIDEBAR_QUICK_ACTION_* classes.
  return 'ghost';
}

function isViewLikeAction(action: QuickAction, resolvedLabel?: string): boolean {
  const id = typeof action.id === 'string' ? action.id : '';
  const icon = typeof action.icon === 'string' ? action.icon : '';
  const label = typeof resolvedLabel === 'string' ? resolvedLabel : '';

  // Common conventions: id/icon naming for "view" actions (lucide uses "Eye")
  if (/\bview\b/i.test(id)) return true;
  if (/^(Eye|EyeOff|ExternalLink)$/i.test(icon)) return true;
  if (/\bview\b/i.test(label)) return true;
  return false;
}

export interface DynamicQuickActionsProps {
  actions: QuickAction[];
  schema: FormSchema;
  data: any; // Current item data
  className?: string;
  disableAnimation?: boolean;
  schemaCache?: Record<string, FormSchema>;
  // Custom action handler - if returns true, action is handled and default handler is skipped
  onActionClick?: (action: QuickAction) => boolean | void;
  /**
   * When true, renders the actions without the default Card container.
   * Useful when the parent already provides a bordered container (e.g. PopoverContent),
   * to avoid double borders.
   */
  hideContainerCard?: boolean;
  /** Optional language override for label translation (e.g. from parent that already resolved language) */
  language?: string;
  /** `sidebar` = default detail column; `inline` = compact row (list/table/cards/hierarchy) */
  layout?: 'sidebar' | 'inline';
  /**
   * When `layout` is `inline` and a quick action is icon-only, match adjacent row/card controls:
   * `squircle` = same 10x10 `square` buttons as table row menu; `compact` = 7x7 like kanban `minimalButtons` menu.
   */
  inlineActionIconDensity?: 'compact' | 'squircle';
  /** When true, only modals/handlers render (for ellipsis-menu triggered actions). */
  hideActionButtons?: boolean;
  /** Run this action once when set (e.g. from HierarchyActionsMenu ellipsis item). */
  triggeredAction?: QuickAction | null;
  onTriggeredActionHandled?: () => void;
}

export const DynamicQuickActions: React.FC<DynamicQuickActionsProps> = ({
  actions,
  schema,
  data,
  className,
  disableAnimation = false,
  schemaCache,
  onActionClick,
  hideContainerCard = false,
  language: languageProp,
  layout = 'sidebar',
  inlineActionIconDensity = 'squircle',
  hideActionButtons = false,
  triggeredAction = null,
  onTriggeredActionHandled,
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const storeLang = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const language = languageProp ?? storeLang ?? defaultLang;

  // Track loading state per action (not globally)
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);
  const [targetSchemaId, setTargetSchemaId] = useState<string | null>(null);
  const [schemaCacheState, setSchemaCacheState] = useState<Record<string, FormSchema>>(() => schemaCache || {});
  const [aiAgentAction, setAiAgentAction] = useState<QuickAction | null>(null);
  const [agentForDialog, setAgentForDialog] = useState<any | null>(null);
  const [loadingAgent, setLoadingAgent] = useState(false);
  const [formAction, setFormAction] = useState<QuickAction | null>(null);
  const [metadataEditorAction, setMetadataEditorAction] = useState<QuickAction | null>(null);
  const [showAgentErrorDialog, setShowAgentErrorDialog] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [aiResponsesListOpen, setAiResponsesListOpen] = useState(false);
  const [orResultOpen, setOrResultOpen] = useState(false);
  const [orResult, setOrResult] = useState<{
    title?: string;
    summaryMarkdown?: string | null;
    outputYaml?: string | null;
    outputJson?: unknown;
    resultFormat?: 'yaml' | 'json';
  } | null>(null);

  const hasRunAiAgentQuickAction = useMemo(
    () => actions?.some((a) => a.action === 'runAiAgent' && !!a.agentId) ?? false,
    [actions],
  );
  const showAiResponsesListAction =
    hasRunAiAgentQuickAction && !!schema?.id && data?.id != null && String(data.id).length > 0;
  const showAiResponsesLabel = getT(
    TRANSLATION_KEYS.AI_RESPONSES_SHOW_LIST,
    language,
    defaultLang,
  );
  
  // Get reference data from store (for action forms)
  const referenceData = useDynamicFormContextStore((s) => s.referenceData);

  useEffect(() => {
    if (!schemaCache) {
      return;
    }
    setSchemaCacheState((prev) => {
      const next = { ...prev };
      let hasChanges = false;
      Object.entries(schemaCache).forEach(([id, schema]) => {
        if (schema && !next[id]) {
          next[id] = schema;
          hasChanges = true;
        }
      });
      return hasChanges ? next : prev;
    });
  }, [schemaCache]);

  const openResolvedGoToUrlInNewTab = useCallback(
    (action: QuickAction) => {
      const url = resolveGoOrOpenUrlTarget(action, schema, data);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    },
    [schema, data]
  );

  /**
   * Handle action click - simplified
   */
  const handleAction = useCallback(
    async (action: QuickAction, event?: React.MouseEvent) => {
      if (onActionClick) {
        try {
          const handled = onActionClick(action);
          if (handled === true) {
            return;
          }
        } catch (error) {
          console.error('[DynamicQuickActions] Error in custom handler:', error);
        }
      }

      if (action.action === 'goToUrl' && action.targetUrl) {
        const url = resolveGoOrOpenUrlTarget(action, schema, data);
        if (!url) return;
        if (action.openInNewTab && event && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          window.open(url, '_blank', 'noopener,noreferrer');
          return;
        }
        router.push(url);
        return;
      }

      if (action.action === 'openUrl' && action.targetUrl) {
        const url = resolveGoOrOpenUrlTarget(action, schema, data);
        if (!url) return;
        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        // Deferred triggers (e.g. repeating-section Add via useEffect) lose the user
        // gesture and get popup-blocked — fall back to in-app navigation.
        if (!opened) router.push(url);
        return;
      }

      if ((action.action === 'openFormDialog' || action.action === 'openActionForm') && action.targetSchema) {
      setLoadingActionId(action.id);
      
      try {
        // Always fetch fresh schema from API to ensure we have the latest schema definition
        // This is especially important for nested modals where schemas might have been updated
        let targetSchema: FormSchema | null = null;
        
        // Fetch from API with cache disabled to get the latest schema
        const response = await apiRequest<FormSchema[]>(`/api/schemas?schemaIds=${action.targetSchema}`, {
          disableCache: true, // Always fetch fresh schema
        });
        const schemaResponse = response.data?.[0];
        if (!response.success || !Array.isArray(response.data) || !schemaResponse) {
          throw new Error(response.error || `Schema ${action.targetSchema} not found`);
        }

        targetSchema = schemaResponse;
        
        // Update both caches with fresh schema
        queryClient.setQueryData(['schemas', schemaResponse.id], schemaResponse);
        setSchemaCacheState((prev) => ({
          ...prev,
          [schemaResponse.id]: schemaResponse,
        }));

        setTargetSchemaId(action.targetSchema);
        setFormAction(action);
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to load schema for action ${action.id}: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setTimeout(() => {
          setLoadingActionId(null);
        }, 100);
      }
      }

      if (action.action === 'openMetadataEditor') {
      // Open the metadata editor dialog
      setLoadingActionId(action.id);
      setMetadataEditorAction(action);
      setTimeout(() => {
        setLoadingActionId(null);
      }, 100);
      }

      if (action.action === 'runAiAgent' && action.agentId) {
      // Invoke via dialog + /api/ai/agents|builder. Do NOT gate on tenant feature
      // AI_AGENT_BUILDER (nav/management only). Server enforces canUserUseAgent ACL.
      setLoadingActionId(action.id);
      setLoadingAgent(true);
      
      fetch(`/api/ai/agents/${action.agentId}`)
        .then(async (res) => {
          const data = await res.json();
          
          // Check if response is successful and agent data exists
          if (res.ok && data.success && data.data) {
            setAgentForDialog(data.data);
            setAiAgentAction(action);
          } else {
            // Agent not found or not available
            const errorMessage = data.error || 'AI agent is not available';
            setAgentError(errorMessage);
            setShowAgentErrorDialog(true);
            loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to load agent: ${errorMessage}`);
          }
        })
        .catch(err => {
          // Network error or other fetch errors
          const errorMessage = err instanceof Error ? err.message : 'Failed to load AI agent';
          setAgentError('The AI agent is not available or you do not have access to it.');
          setShowAgentErrorDialog(true);
          loggingCustom(LogType.CLIENT_LOG, 'error', `Error loading agent: ${errorMessage}`);
        })
        .finally(() => {
          setLoadingAgent(false);
          setLoadingActionId(null);
        });
      }

      if (action.action === 'callApi' && action.submitRoute) {
      // Check if this is a special action that should be intercepted
      // This is a fallback check in case the custom handler didn't catch it
      if (action.submitRoute.includes('configure-layout') || action.id === 'configure-page-layout') {
        console.log('[DynamicQuickActions] Detected configure-layout action, checking custom handler again');
        if (onActionClick) {
          const handled = onActionClick(action);
          if (handled === true) {
            console.log('[DynamicQuickActions] Custom handler intercepted configure-layout action');
            return;
          }
        } else {
          // If no custom handler but this is a configure-layout action, dispatch an event
          // This is a fallback for when the handler isn't passed correctly
          console.warn('[DynamicQuickActions] configure-layout action detected but no custom handler provided. Dispatching event as fallback.');
          window.dispatchEvent(new CustomEvent('configure-page-layout'));
          return;
        }
      }
      
      setLoadingActionId(action.id);
      try {
        // Fetch latest reference data if possible
        let referenceData = data;
        if (schema?.id && data?.id) {
          try {
            const entityUrl = getDetailEndpoint(schema, data.id);
            const latest = await apiRequest(entityUrl, {
              method: 'GET',
              callerName: 'DynamicQuickActions.refreshReference',
            });
            if (latest.success && latest.data) {
              referenceData = latest.data;
            }
          } catch (err) {
            loggingCustom(LogType.CLIENT_LOG, 'warn', `Failed to fetch latest reference data, falling back to provided data: ${err instanceof Error ? err.message : String(err)}`);
          }
        }

        let endpoint = replaceDynamicContext(
          action.submitRoute,
          {
            formSchema: schema,
            formData: referenceData,
            referenceData,
          } as any
        );
        
        const method = action.submitMethod || 'POST';
        let body = action.payloadTemplate
          ? replaceDynamicContextInObject(action.payloadTemplate, {
              formSchema: schema,
              formData: referenceData,
              referenceData,
            } as any)
          : referenceData;
        
        // Add encrypted skip_key to body for POST requests, or query parameter for GET requests
        if (action.passSkipKey) {
          // For body, get as object; for query params, get URL-encoded string
          const isBodyMethod = method === 'POST' || method === 'PUT' || method === 'PATCH';
          const encryptedSkipKey = getEncryptedSkipKey(!isBodyMethod); // encodeForUrl = !isBodyMethod
          
          if (encryptedSkipKey) {
            if (isBodyMethod) {
              // Add to body for POST/PUT/PATCH requests (use object, not string)
              // getEncryptedSkipKey(false) returns an object {ciphertext, iv}
              // This will be properly JSON.stringify'd by apiRequest
              body = {
                ...(typeof body === 'object' && body !== null ? body : {}),
                skip_key: encryptedSkipKey,
              };
              loggingCustom(LogType.CLIENT_LOG, 'log', `[DynamicQuickActions] Added encrypted skip_key to request body: ${JSON.stringify({
                endpoint,
                method,
                hasSkipKey: !!body.skip_key,
                skipKeyType: typeof body.skip_key,
              })}`);
            } else {
              // Add to query parameter for GET/DELETE requests (use URL-encoded string)
              const url = new URL(endpoint, window.location.origin);
              url.searchParams.set('skip_key', encryptedSkipKey as string); // Type assertion: encodeForUrl=true returns string
              endpoint = url.pathname + url.search;
              loggingCustom(LogType.CLIENT_LOG, 'log', `[DynamicQuickActions] Added encrypted skip_key to query params: ${JSON.stringify({
                endpoint,
                method,
              })}`);
            }
          } else {
            loggingCustom(LogType.CLIENT_LOG, 'warn', '[DynamicQuickActions] passSkipKey is true but encrypted skip key is not available. Make sure NEXT_PUBLIC_SKIP_KEY is set and initializeSkipKeyStorage() has been called.');
          }
        }
        
        // Debug: Log final body before sending
        if (action.passSkipKey && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
          loggingCustom(LogType.CLIENT_LOG, 'log', `[DynamicQuickActions] Final body before apiRequest: ${JSON.stringify({
            hasSkipKey: !!(body && typeof body === 'object' && 'skip_key' in body),
            bodyKeys: body && typeof body === 'object' ? Object.keys(body) : [],
            bodyStringified: JSON.stringify(body),
          })}`);
        }
        
        const result = await apiRequest(endpoint, {
          method,
          body,
          callerName: 'DynamicQuickActions.callApiAction',
        });
        if (!result.success) {
          const res = result as any;
          const message =
            (typeof res.message === 'string' && res.message) ? res.message
              : (typeof res.data?.message === 'string' && res.data?.message) ? res.data.message
              : (typeof res.error === 'string' && res.error) ? res.error
              : (typeof res.data?.error === 'string' && res.data?.error) ? res.data.error
              : 'Request failed';
          setTimeout(() => toast.error(message), 0);
        } else if (action.showResultDialog) {
          const payload = (result as any).data ?? result;
          const summaryMarkdown =
            payload.summary_markdown ?? payload.summaryMarkdown ?? null;
          const outputYaml = payload.output_yaml ?? payload.outputYaml ?? null;
          setOrResult({
            title: action.resultDialogTitle || resolveDisplayLabel(action.label, language, defaultLang),
            summaryMarkdown,
            outputYaml,
            outputJson: action.resultFormat === 'json' ? payload : undefined,
            resultFormat: action.resultFormat || 'yaml',
          });
          setOrResultOpen(true);
          if (action.saveResultToField && outputYaml && schema?.id && data?.id) {
            const fieldName = action.saveResultToField;
            const score = payload.score ?? payload.data?.score;
            const patchBody: Record<string, unknown> = { [fieldName]: outputYaml };
            if (score != null) {
              patchBody['last-score'] = score;
            }
            void apiRequest(`/api/data/${schema.id}/${data.id}`, {
              method: 'PATCH',
              body: patchBody,
              callerName: 'DynamicQuickActions.saveOrResult',
            });
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to call API for action ${action.id}: ${message}`);
        setTimeout(() => toast.error(message), 0);
      } finally {
        setLoadingActionId(null);
      }
    }
  }, [router, data, schema, schemaCacheState, queryClient, onActionClick]);

  const triggeredActionId = triggeredAction?.id ?? null;
  const handleActionRef = React.useRef(handleAction);
  const onTriggeredActionHandledRef = React.useRef(onTriggeredActionHandled);
  const triggeredActionRef = React.useRef(triggeredAction);

  React.useEffect(() => {
    handleActionRef.current = handleAction;
    onTriggeredActionHandledRef.current = onTriggeredActionHandled;
    triggeredActionRef.current = triggeredAction;
  }, [handleAction, onTriggeredActionHandled, triggeredAction]);

  React.useEffect(() => {
    if (!triggeredActionId || !triggeredActionRef.current) return;
    let cancelled = false;
    const action = triggeredActionRef.current;
    void handleActionRef.current(action).finally(() => {
      if (!cancelled) onTriggeredActionHandledRef.current?.();
    });
    return () => {
      cancelled = true;
    };
  }, [triggeredActionId]);

  if (!actions || actions.length === 0) {
    if (!showAiResponsesListAction) {
      return null;
    }
  }

  // Filter out actions with componentType === 'ai-agent-response' (these are rendered separately)
  const buttonActions = (actions ?? []).filter(
    (action) => action.componentType !== 'ai-agent-response',
  );

  if (buttonActions.length === 0 && !showAiResponsesListAction && !hideActionButtons) {
    return null;
  }

  const renderShowAiResponsesButton = (variant: 'sidebar' | 'inline') => {
    if (!showAiResponsesListAction) return null;

    if (variant === 'inline') {
      if (inlineActionIconDensity === 'compact') {
        return (
          <Button
            key="show-ai-responses"
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setAiResponsesListOpen(true)}
            title={showAiResponsesLabel}
            aria-label={showAiResponsesLabel}
            className="h-7! min-h-7! w-7! min-w-7! shrink-0 rounded-md p-0 text-slate-500 dark:text-slate-300 hover:text-violet-700 dark:hover:text-violet-200 hover:bg-transparent dark:hover:bg-transparent border-0 shadow-none"
          >
            <IconRenderer iconName="Sparkles" className="h-3.5 w-3.5" />
          </Button>
        );
      }
      return (
        <Button
          key="show-ai-responses"
          type="button"
          variant="square"
          size="icon"
          onClick={() => setAiResponsesListOpen(true)}
          title={showAiResponsesLabel}
          aria-label={showAiResponsesLabel}
          className="relative shrink-0 gap-0! p-0 h-10! min-h-10! w-10! min-w-10! items-center justify-center text-slate-500 dark:text-slate-300 hover:squircle-violet-50 hover:squircle-border-violet-200 dark:hover:squircle-violet-500/15 dark:hover:squircle-border-violet-500/40 hover:text-violet-700! dark:hover:text-violet-200!"
        >
          <IconRenderer iconName="Sparkles" className="block h-4 w-4 shrink-0" />
        </Button>
      );
    }

    return (
      <Button
        key="show-ai-responses"
        variant="ghost"
        onClick={() => setAiResponsesListOpen(true)}
        className={SIDEBAR_QUICK_ACTION_BUTTON_CLASS}
        size="sm"
      >
        <span className={SIDEBAR_QUICK_ACTION_ICON_WELL_CLASS} aria-hidden>
          <IconRenderer iconName="Sparkles" className={SIDEBAR_QUICK_ACTION_ICON_CLASS} />
        </span>
        <span className="min-w-0 flex-1 truncate text-start">{showAiResponsesLabel}</span>
      </Button>
    );
  };

  const modals = (
    <>
      {/* Create Modal - using unified FormModal */}
      {targetSchemaId && (
        <FormModal
          schemaId={targetSchemaId}
          mode="create"
          title={
            formAction
              ? resolveDisplayLabel(formAction.label, language, defaultLang)
              : undefined
          }
          getInitialSchema={(requestedId) => schemaCacheState?.[requestedId] ?? null}
          customSubmitRoute={formAction?.submitRoute}
          customSubmitMethod={formAction?.submitMethod}
          referenceEntityData={data}
          parentFormSchema={schema}
          passParentDataAs={formAction?.passParentDataAs}
          enrichData={(formData) => {
            return data?.id ? {
              ...formData,
              referenceId: data.id,
              referenceSchema: schema.id
            } : formData;
          }}
          onSuccess={() => {
            setTargetSchemaId(null);
            setFormAction(null);
          }}
          onClose={() => {
            setTargetSchemaId(null);
            setFormAction(null);
          }}
        />
      )}

      {aiAgentAction && aiAgentAction.agentId && agentForDialog && (
        <AiAgentDialog
          isOpen={!!aiAgentAction}
          onClose={() => {
            setAiAgentAction(null);
            setAgentForDialog(null);
          }}
          action={aiAgentAction}
          schema={schema}
          data={data}
          agent={agentForDialog}
          // Above FormModal (stack 2 via stackAboveElevatedDrawer).
          elevated
          elevatedStack={4}
        />
      )}

      {metadataEditorAction && (
        <DetailPageMetadataDialog
          isOpen={!!metadataEditorAction}
          onClose={() => {
            setMetadataEditorAction(null);
          }}
          schema={schema}
          metadata={
            schema.id === 'page-metadata-editor-form' && referenceData?.detailPageMetadata
              ? (typeof referenceData.detailPageMetadata === 'string'
                  ? JSON.parse(referenceData.detailPageMetadata)
                  : referenceData.detailPageMetadata)
              : schema.detailPageMetadata
          }
          onUpdate={async (updatedMetadata) => {
            const pageEntity = (schema.id === 'page-metadata-editor-form' && referenceData) 
              ? referenceData 
              : (schema.id === 'pages' ? data : null);
            
            if (pageEntity?.id) {
              try {
                const response = await apiRequest(`/api/data/pages/${pageEntity.id}`, {
                  method: 'PUT',
                  body: JSON.stringify({
                    ...pageEntity,
                    detailPageMetadata: JSON.stringify(updatedMetadata),
                  }),
                });

                if (response.success) {
                  setMetadataEditorAction(null);
                  window.location.reload();
                } else {
                  loggingCustom(LogType.CLIENT_LOG, 'error', `Failed to save page metadata: ${response.error}`);
                }
              } catch (err) {
                loggingCustom(LogType.CLIENT_LOG, 'error', `Error saving page metadata: ${err instanceof Error ? err.message : String(err)}`);
              }
            } else {
              setMetadataEditorAction(null);
            }
          }}
        />
      )}

      {showAiResponsesListAction && (
        <AiResponseListDialog
          isOpen={aiResponsesListOpen}
          onClose={() => setAiResponsesListOpen(false)}
          referenceSchemaId={schema.id}
          referenceEntityId={String(data.id)}
          language={language}
          defaultLang={defaultLang}
        />
      )}

      {orResultOpen && orResult && (
        <OperationResearchResultDialog
          isOpen={orResultOpen}
          onClose={() => {
            setOrResultOpen(false);
            setOrResult(null);
          }}
          title={orResult.title}
          summaryMarkdown={orResult.summaryMarkdown}
          outputYaml={orResult.outputYaml}
          outputJson={orResult.outputJson}
          resultFormat={orResult.resultFormat}
          instanceId={data?.id ? String(data.id) : undefined}
          schemaId={schema?.id}
        />
      )}

      <AlertDialog open={showAgentErrorDialog} onOpenChange={setShowAgentErrorDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <IconRenderer iconName="AlertCircle" className="h-5 w-5 text-amber-500" />
              AI Agent Not Available
            </AlertDialogTitle>
            <AlertDialogDescription className="pt-2">
              {agentError || 'The AI agent is not available or you do not have access to it.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => {
              setShowAgentErrorDialog(false);
              setAgentError(null);
            }}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  if (hideActionButtons) {
    return <>{modals}</>;
  }

  if (layout === 'inline') {
    return (
      <>
        <motion.div
          initial={disableAnimation ? false : { opacity: 0, y: 4 }}
          animate={disableAnimation ? false : { opacity: 1, y: 0 }}
          transition={disableAnimation ? {} : { duration: 0.2 }}
          className={cn('flex flex-wrap items-center gap-1', className)}
        >
          {buttonActions.map((action) => {
            const isLoading = loadingActionId === action.id;
            const label = resolveDisplayLabel(action.label, language, defaultLang);
            const isIconAndLabel = action.buttonType === 'iconAndLabel' && !isViewLikeAction(action, label);
            const goToUrlNewTabPointerProps =
              action.action === 'goToUrl' && action.openInNewTab
                ? {
                    onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
                      if (e.button === 1) e.preventDefault();
                    },
                    onAuxClick: (e: React.MouseEvent<HTMLButtonElement>) => {
                      if (e.button !== 1) return;
                      e.preventDefault();
                      openResolvedGoToUrlInNewTab(action);
                    },
                  }
                : {};
            if (isIconAndLabel) {
              const isDestructive = action.variant === 'destructive';
              const useCompactInline = inlineActionIconDensity === 'compact';
              return (
                <Button
                  key={action.id}
                  type="button"
                  variant={useCompactInline ? 'ghost' : 'outline'}
                  size="default"
                  {...goToUrlNewTabPointerProps}
                  onClick={(e) => {
                    void handleAction(action, e);
                  }}
                  disabled={isLoading}
                  title={label}
                  aria-label={label}
                  className={cn(
                    useCompactInline
                      ? cn(
                          INLINE_COMPACT_ICON_LABEL_BUTTON_CLASS,
                          isDestructive
                            ? INLINE_COMPACT_ICON_LABEL_DESTRUCTIVE_SURFACE_CLASS
                            : INLINE_COMPACT_ICON_LABEL_SURFACE_CLASS,
                        )
                      : isDestructive
                        ? INLINE_SQUIRCLE_DESTRUCTIVE_ICON_LABEL_BUTTON_CLASS
                        : INLINE_SQUIRCLE_ICON_LABEL_BUTTON_CLASS,
                  )}
                >
                  {action.icon && (
                    <span className="inline-flex shrink-0 items-center justify-center leading-none">
                      <IconRenderer
                        iconName={action.icon}
                        className="block h-4 w-4 shrink-0"
                      />
                    </span>
                  )}
                  <span
                    className="truncate text-xs font-medium leading-none"
                    title={isLoading ? undefined : label}
                  >
                    {isLoading ? '…' : label}
                  </span>
                </Button>
              );
            }
            const isDestructive = action.variant === 'destructive';
            if (inlineActionIconDensity === 'compact') {
              return (
                <Button
                  key={action.id}
                  type="button"
                  variant="ghost"
                  size="icon"
                  {...goToUrlNewTabPointerProps}
                  onClick={(e) => {
                    void handleAction(action, e);
                  }}
                  disabled={isLoading}
                  title={label}
                  aria-label={label}
                  className={cn(
                    'w-7! min-w-7! shrink-0 gap-0! p-0 items-center justify-center [&_svg]:block',
                    isDestructive
                      ? INLINE_COMPACT_DESTRUCTIVE_BUTTON_CLASS
                      : INLINE_COMPACT_BUTTON_CLASS,
                  )}
                >
                  {action.icon ? (
                    <IconRenderer iconName={action.icon} className="block h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <span className="text-xs font-medium leading-none">
                      {isLoading ? '…' : (label?.charAt(0) || '·')}
                    </span>
                  )}
                </Button>
              );
            }
            return (
              <Button
                key={action.id}
                type="button"
                variant="square"
                size="icon"
                {...goToUrlNewTabPointerProps}
                onClick={(e) => {
                  void handleAction(action, e);
                }}
                disabled={isLoading}
                title={label}
                aria-label={label}
                className={cn(
                  INLINE_SQUIRCLE_ICON_BUTTON_CLASS,
                  isDestructive
                    ? 'hover:squircle-red-50 hover:squircle-border-red-200 dark:hover:squircle-red-500/15 dark:hover:squircle-border-red-500/40 hover:text-red-600! dark:hover:text-red-400!'
                    : 'text-slate-500 dark:text-slate-300 hover:squircle-violet-50 hover:squircle-border-violet-200 dark:hover:squircle-violet-500/15 dark:hover:squircle-border-violet-500/40 hover:text-violet-700! dark:hover:text-violet-200!',
                )}
              >
                  {action.icon ? (
                    <IconRenderer iconName={action.icon} className="block h-4 w-4 shrink-0" />
                  ) : (
                  <span className="text-xs font-medium">{isLoading ? '…' : (label?.charAt(0) || '·')}</span>
                )}
              </Button>
            );
          })}
          {renderShowAiResponsesButton('inline')}
        </motion.div>
        {modals}
      </>
    );
  }

  return (
    <>
      <motion.div
        initial={disableAnimation ? false : { opacity: 0, y: 10 }}
        animate={disableAnimation ? false : { opacity: 1, y: 0 }}
        transition={disableAnimation ? {} : { duration: 0.3 }}
        className={cn('space-y-2', className)}
      >
        {hideContainerCard ? (
          <div className="flex flex-col gap-1">
            <h3 className="px-2 pb-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              {getT(TRANSLATION_KEYS.SCHEMA_TITLE_QUICK_ACTIONS, language, defaultLang)}
            </h3>
            <div className={SIDEBAR_QUICK_ACTIONS_LIST_CLASS}>
              {buttonActions.map((action) => {
                const isLoading = loadingActionId === action.id;
                const label = resolveDisplayLabel(action.label, language, defaultLang);
                const isDestructive = action.variant === 'destructive';
                const goToUrlNewTabPointerProps =
                  action.action === 'goToUrl' && action.openInNewTab
                    ? {
                        onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
                          if (e.button === 1) e.preventDefault();
                        },
                        onAuxClick: (e: React.MouseEvent<HTMLButtonElement>) => {
                          if (e.button !== 1) return;
                          e.preventDefault();
                          openResolvedGoToUrlInNewTab(action);
                        },
                      }
                    : {};
                return (
                  <Button
                    key={action.id}
                    variant={resolveSidebarQuickActionVariant(action.variant)}
                    {...goToUrlNewTabPointerProps}
                    onClick={(e) => {
                      void handleAction(action, e);
                    }}
                    disabled={isLoading}
                    className={cn(
                      isDestructive
                        ? SIDEBAR_QUICK_ACTION_DESTRUCTIVE_CLASS
                        : SIDEBAR_QUICK_ACTION_BUTTON_CLASS,
                    )}
                    size="sm"
                  >
                    {action.icon ? (
                      <span
                        className={
                          isDestructive
                            ? SIDEBAR_QUICK_ACTION_DESTRUCTIVE_ICON_WELL_CLASS
                            : SIDEBAR_QUICK_ACTION_ICON_WELL_CLASS
                        }
                        aria-hidden
                      >
                        <IconRenderer iconName={action.icon} className={SIDEBAR_QUICK_ACTION_ICON_CLASS} />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1 truncate text-start">
                      {isLoading ? 'Loading...' : label}
                    </span>
                  </Button>
                );
              })}
              {renderShowAiResponsesButton('sidebar')}
            </div>
          </div>
        ) : (
          <Card className={SIDEBAR_QUICK_ACTIONS_CARD_CLASS}>
            <h3 className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              {getT(TRANSLATION_KEYS.SCHEMA_TITLE_QUICK_ACTIONS, language, defaultLang)}
            </h3>
            <div className={SIDEBAR_QUICK_ACTIONS_LIST_CLASS}>
              {buttonActions.map((action) => {
                const isLoading = loadingActionId === action.id;
                const label = resolveDisplayLabel(action.label, language, defaultLang);
                const isDestructive = action.variant === 'destructive';
                const goToUrlNewTabPointerProps =
                  action.action === 'goToUrl' && action.openInNewTab
                    ? {
                        onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
                          if (e.button === 1) e.preventDefault();
                        },
                        onAuxClick: (e: React.MouseEvent<HTMLButtonElement>) => {
                          if (e.button !== 1) return;
                          e.preventDefault();
                          openResolvedGoToUrlInNewTab(action);
                        },
                      }
                    : {};
                return (
                  <Button
                    key={action.id}
                    variant={resolveSidebarQuickActionVariant(action.variant)}
                    {...goToUrlNewTabPointerProps}
                    onClick={(e) => {
                      void handleAction(action, e);
                    }}
                    disabled={isLoading}
                    className={cn(
                      isDestructive
                        ? SIDEBAR_QUICK_ACTION_DESTRUCTIVE_CLASS
                        : SIDEBAR_QUICK_ACTION_BUTTON_CLASS,
                    )}
                    size="sm"
                  >
                    {action.icon ? (
                      <span
                        className={
                          isDestructive
                            ? SIDEBAR_QUICK_ACTION_DESTRUCTIVE_ICON_WELL_CLASS
                            : SIDEBAR_QUICK_ACTION_ICON_WELL_CLASS
                        }
                        aria-hidden
                      >
                        <IconRenderer iconName={action.icon} className={SIDEBAR_QUICK_ACTION_ICON_CLASS} />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1 truncate text-start">
                      {isLoading ? 'Loading...' : label}
                    </span>
                  </Button>
                );
              })}
              {renderShowAiResponsesButton('sidebar')}
            </div>
          </Card>
        )}
      </motion.div>
      {modals}
    </>
  );
};

DynamicQuickActions.displayName = 'DynamicQuickActions';

