'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import {
  AITextLoading,
  type AITextLoadingItem,
} from '@/components/ui/ai-text-loading';
import { Button } from '@/components/ui/button';
import { TextGenerateEffect, tokenizeTextGenerateReveal } from '@/components/ui/text-generate-effect';
import { AiBuilderMayaPresence } from '@/gradian-ui/ai/builder/components/AiBuilderMayaPresence';
import type { AiAgent } from '@/gradian-ui/ai/builder/types';
import { resolveMayaStateForBuilder } from '@/gradian-ui/ai/builder/utils/maya-builder-state.util';
import { buildAiBuilderInvokePayload } from '@/gradian-ui/ai/builder/utils/ai-builder-invoke-payload.util';
import {
  AI_RESPONSE_SUMMARY_SOURCE,
  fetchLatestAiResponseForPage,
  getCurrentAiPageRequestUrl,
} from '@/gradian-ui/ai/builder/utils/ai-page-response-cache.util';
import {
  isAiBuilderStreamResponse,
  readAiBuilderStream,
} from '@/gradian-ui/ai/builder/utils/ai-stream-utils';
import { loadAgentPreloadRoutes } from '@/gradian-ui/ai/builder/utils/load-agent-preload-routes.util';
import { MarkdownViewer } from '@/gradian-ui/data-display/markdown/components/MarkdownViewer';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import {
  replaceDynamicContext,
  replaceDynamicContextInObject,
  type DynamicContextData,
} from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { scmTranslationKeys } from '@/gradian-ui/shared/translations/scm';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT, isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/language.store';
import {
  AI_SUMMARY_INNER_CARD,
  AI_SUMMARY_RUN_BUTTON,
  AI_SUMMARY_SHELL,
  AI_SUMMARY_SUBTITLE,
  AI_SUMMARY_TITLE,
} from '@/gradian-ui/ai/builder/utils/ai-builder-chrome-styles';

export type AiResponseSummaryRagUrl =
  | string
  | {
      route: string;
      title?: string;
      description?: string;
      method?: 'GET' | 'POST';
      body?: unknown;
      queryParameters?: Record<string, string>;
      outputFormat?: 'json' | 'string' | 'toon' | 'yaml';
      includedFields?: string[];
      isMandatory?: boolean;
    };

export type AiResponseSummaryProps = {
  /** AI agent that consumes the RAG routes and returns markdown. */
  agentId: string;
  /**
   * One or more RAG preload URLs (or route configs).
   * Supports `{{formData.*}}` / `{{pageData.*}}` templates via dynamic-context-replacer.
   */
  ragUrls?: AiResponseSummaryRagUrl | AiResponseSummaryRagUrl[];
  /** Optional form bag for template replacement (merged into dynamic context). */
  formData?: Record<string, unknown>;
  /** Extra dynamic context bags (pageData, appContext, …). */
  dynamicContext?: DynamicContextData;
  /** Seed user prompt (also supports dynamic templates). */
  userPrompt?: string;
  title?: string;
  description?: string;
  className?: string;
  /** `automatic` runs on mount; `manual` waits for user action. Default: automatic. */
  runType?: 'manual' | 'automatic';
  /**
   * @deprecated No-op — this component never mounts the full AI builder chrome.
   */
  hideForm?: boolean;
  /**
   * Seed agent form/body fields (e.g. `{ data: '...' }`, `{ summary: false }`).
   * When `summary` is omitted it defaults to `true` (glance). Set `summary: false`
   * for full analytic packs (e.g. supply-chain-committee on the analytics tab).
   * Applied after dynamic-context replacement when values are strings.
   */
  initialBody?: Record<string, unknown>;
  /**
   * Build seed body at invoke time (preferred for large YAML). Wins over `initialBody`
   * when it returns a value. Lets parents avoid holding a permanent YAML string.
   */
  resolveInitialBody?: () => Record<string, unknown> | undefined;
  /**
   * Fired once the invoke path has copied seed `data` into the request payload so the
   * parent can drop its YAML snapshot from memory.
   */
  onInitialBodyConsumed?: () => void;
  /**
   * Rotating loading phrases (plain strings, translation keys, or label maps).
   * Defaults to localized SCM loading keys (not English-only agent catalog strings).
   */
  loadingTexts?: AITextLoadingItem[];
  /** Translation keys for rotating loading phrases. */
  loadingTranslationKeys?: string[];
  /**
   * Exact system prompt for this card (full / `summary: false` runs).
   * Glance mode (`summary: true`) always uses the built-in glance override.
   */
  systemPromptOverride?: string;
  /**
   * Optional page-cache key for prompt-history restore/persist.
   * Prefer a path that already encodes run identity (e.g. `/ai/ask-graph/{promptId}`)
   * because {@link getCurrentAiPageRequestUrl} strips query strings.
   */
  requestUrl?: string;
  /**
   * When false, skip restoring a prior prompt-history reply for `requestUrl`.
   * The card starts empty; `automatic` still invokes, `manual` waits for the user.
   * Default true (SCM inquiry / form embeds keep restore).
   */
  restoreCachedResponse?: boolean;
};

type PreloadRoute = {
  route: string;
  title: string;
  description: string;
  isMandatory?: boolean;
  method?: 'GET' | 'POST';
  jsonPath?: string;
  body?: unknown;
  queryParameters?: Record<string, string>;
  outputFormat?: 'json' | 'string' | 'toon' | 'yaml';
  includedFields?: string[];
};

const DEFAULT_LOADING_TRANSLATION_KEYS = [
  scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING_1,
  scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING_2,
  scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING_3,
  scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING_4,
  scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING_5,
];

/** Must match `transition.duration` passed to TextGenerateEffect below. */
const TEXT_GENERATE_WORD_FADE_S = 0.4;

/**
 * TextGenerateEffect delays by token index (words + whitespace), not word count.
 * Duration must wait for the last non-whitespace token or MarkdownViewer flashes mid-reveal.
 */
function resolveTextGenerateEffectTiming(markdown: string): {
  enabled: boolean;
  revealText: string;
  staggerDuration: number;
  durationMs: number;
} {
  if (!markdown.trim()) {
    return { enabled: false, revealText: '', staggerDuration: 0.06, durationMs: 0 };
  }
  // Skip word reveal only for fenced packs (analytics / code).
  if (/```/.test(markdown)) {
    return { enabled: false, revealText: '', staggerDuration: 0.06, durationMs: 0 };
  }

  const revealText = markdown.trim();
  const tokens = tokenizeTextGenerateReveal(revealText, true);
  let wordCount = 0;
  let lastWordIndex = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i]?.kind === 'word') {
      wordCount += 1;
      lastWordIndex = i;
    }
  }
  const staggerDuration = Math.min(0.055, Math.max(0.016, 2.4 / Math.max(wordCount, 1)));
  const durationMs =
    Math.round((lastWordIndex * staggerDuration + TEXT_GENERATE_WORD_FADE_S) * 1000) + 180;
  return {
    enabled: true,
    revealText,
    staggerDuration,
    durationMs,
  };
}

function asRagUrlList(
  ragUrls: AiResponseSummaryProps['ragUrls'],
): AiResponseSummaryRagUrl[] {
  if (!ragUrls) return [];
  return Array.isArray(ragUrls) ? ragUrls : [ragUrls];
}

function normalizeRagUrl(
  entry: AiResponseSummaryRagUrl,
  index: number,
  context: DynamicContextData,
): PreloadRoute | null {
  if (typeof entry === 'string') {
    const route = replaceDynamicContext(entry, context).trim();
    if (!route || route.includes('{{')) return null;
    return {
      route,
      title: `RAG ${index + 1}`,
      description: 'Context for AI summary',
      method: 'GET',
      outputFormat: 'yaml',
      isMandatory: true,
    };
  }

  const processed = replaceDynamicContextInObject(entry, context) as AiResponseSummaryRagUrl &
    object;
  if (typeof processed !== 'object' || processed == null || Array.isArray(processed)) return null;
  const route = String((processed as { route?: string }).route ?? '').trim();
  if (!route || route.includes('{{')) return null;

  return {
    route,
    title: String((processed as { title?: string }).title ?? `RAG ${index + 1}`),
    description: String(
      (processed as { description?: string }).description ?? 'Context for AI summary',
    ),
    method: (processed as { method?: 'GET' | 'POST' }).method ?? 'GET',
    body: (processed as { body?: unknown }).body,
    queryParameters: (processed as { queryParameters?: Record<string, string> }).queryParameters,
    outputFormat: (processed as { outputFormat?: PreloadRoute['outputFormat'] }).outputFormat ?? 'yaml',
    includedFields: (processed as { includedFields?: string[] }).includedFields,
    isMandatory: (processed as { isMandatory?: boolean }).isMandatory ?? true,
  };
}

function extractResponseText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (data && typeof data === 'object') {
    const bag = data as Record<string, unknown>;
    if (typeof bag.response === 'string') return bag.response;
    if (typeof bag.agentResponse === 'string') return bag.agentResponse;
  }
  if (typeof root.response === 'string') return root.response;
  return '';
}

/** Quiet skeleton while restoring a cached summary (not the generate theater). */
function AiSummaryRestoreSkeleton() {
  return (
    <div className={AI_SUMMARY_INNER_CARD} aria-hidden>
      <div className="space-y-2.5">
        <Skeleton className="h-3.5 w-[92%] !rounded-full !bg-violet-200/55 dark:!bg-violet-400/20" />
        <Skeleton className="h-3.5 w-full !rounded-full !bg-violet-200/45 dark:!bg-violet-400/15" />
        <Skeleton className="h-3.5 w-[88%] !rounded-full !bg-violet-200/55 dark:!bg-violet-400/20" />
        <Skeleton className="h-3.5 w-[70%] !rounded-full !bg-violet-200/40 dark:!bg-violet-400/15" />
        <Skeleton className="mt-1 h-3.5 w-[80%] !rounded-full !bg-violet-200/45 dark:!bg-violet-400/15" />
        <Skeleton className="h-3.5 w-[55%] !rounded-full !bg-violet-200/35 dark:!bg-violet-400/10" />
      </div>
    </div>
  );
}

type ModernAiSummaryLoadingProps = {
  texts?: AITextLoadingItem[];
  translationKeys?: string[];
  label: string;
  eyebrow: string;
  onRetry?: () => void;
  retryLabel: string;
  canRetry?: boolean;
};

function ModernAiSummaryLoading({
  texts,
  translationKeys,
  label,
  eyebrow,
  onRetry,
  retryLabel,
  canRetry,
}: ModernAiSummaryLoadingProps) {
  return (
    <div className="relative" role="status" aria-label={label}>
      {canRetry && onRetry ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRetry}
          title={retryLabel}
          aria-label={retryLabel}
          className="absolute end-0 top-1/2 z-10 h-7 w-7 -translate-y-1/2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ) : null}

      <div className="flex items-center gap-3 pe-8">
        <AiBuilderMayaPresence variant="summary" state="working" />

        <div className="flex min-w-0 flex-col justify-center gap-1">
          <p className={AI_SUMMARY_TITLE}>{eyebrow}</p>
          <AITextLoading
            texts={texts}
            translationKeys={translationKeys}
            size="minimal"
            interval={1600}
            containerClassName="p-0"
            className="from-slate-700 via-violet-600 to-slate-800 dark:from-slate-100 dark:via-violet-200 dark:to-slate-200"
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Lightweight AI summary card: invokes an agent with RAG preload and shows
 * only the final markdown — never the full AI builder / AiBuilderResponse chrome.
 */
export function AiResponseSummary({
  agentId,
  ragUrls,
  formData,
  dynamicContext,
  userPrompt,
  title,
  description,
  className,
  runType = 'automatic',
  initialBody,
  resolveInitialBody,
  onInitialBodyConsumed,
  loadingTexts,
  loadingTranslationKeys,
  systemPromptOverride: systemPromptOverrideProp,
  requestUrl: requestUrlProp,
  restoreCachedResponse = true,
}: AiResponseSummaryProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const t = (key: string) => getT(key, language, defaultLang);
  const chromeDir = isRTL(language) ? 'rtl' : 'ltr';

  const resolvedTitle = title?.trim() || t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_TITLE);
  const resolvedDescription =
    description?.trim() || t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_HINT);
  const loadingLabel = t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_LOADING);
  const runLabel = t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_RUN);
  const rerunLabel = t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_RERUN);

  const [markdown, setMarkdown] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [revealMarkdown, setRevealMarkdown] = useState(false);
  const [generateEffectKey, setGenerateEffectKey] = useState(0);
  const [cacheStatus, setCacheStatus] = useState<'idle' | 'loading' | 'ready'>('idle');
  // Prefer explicit requestUrl (Ask Graph promptId key); else current page pathname.
  const [pageRequestUrl, setPageRequestUrl] = useState(
    () => requestUrlProp?.trim() || getCurrentAiPageRequestUrl(),
  );
  const [replaceConfirmOpen, setReplaceConfirmOpen] = useState(false);
  const trimmedAgentId = agentId?.trim() || '';
  const abortRef = useRef<AbortController | null>(null);
  const autoRanForAgentRef = useRef<string | null>(null);
  const cacheRequestIdRef = useRef(0);
  const mountedRef = useRef(false);

  /**
   * Never fetch `/api/ai/agents/:id` from this card — system prompts are confidential
   * and must stay server-side. Builder invoke loads the agent definition on the server.
   */
  const invokeAgent = useMemo((): AiAgent | null => {
    if (!trimmedAgentId) return null;
    return {
      id: trimmedAgentId,
      label: trimmedAgentId,
      icon: 'Sparkles',
      description: '',
      requiredOutputFormat: 'string',
      preloadRoutes: [],
      passOrganizationalRag: false,
    };
  }, [trimmedAgentId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const next = requestUrlProp?.trim() || getCurrentAiPageRequestUrl();
    if (next && next !== pageRequestUrl) {
      setPageRequestUrl(next);
      // New page key → allow automatic re-run; do not keep a previous reply.
      setMarkdown('');
      setGenerateError(null);
      autoRanForAgentRef.current = null;
      setCacheStatus('idle');
    } else if (!pageRequestUrl && next) {
      setPageRequestUrl(next);
    }
  }, [requestUrlProp, pageRequestUrl]);

  useEffect(() => {
    autoRanForAgentRef.current = null;
  }, [trimmedAgentId]);

  const context = useMemo<DynamicContextData>(
    () => ({
      ...dynamicContext,
      formData: formData ?? dynamicContext?.formData,
    }),
    [dynamicContext, formData],
  );

  const preloadRoutes = useMemo(() => {
    return asRagUrlList(ragUrls)
      .map((entry, index) => normalizeRagUrl(entry, index, context))
      .filter((route): route is PreloadRoute => Boolean(route));
  }, [ragUrls, context]);

  // Glance by default; full packs set initialBody.summary = false explicitly.
  const summaryMode = useMemo(() => {
    if (!initialBody || typeof initialBody !== 'object') return true;
    if (!('summary' in initialBody)) return true;
    return Boolean(initialBody.summary);
  }, [initialBody]);

  const resolvedInitialBody = useMemo((): Record<string, unknown> => {
    if (!initialBody || typeof initialBody !== 'object') {
      return { summary: true };
    }
    const replaced = replaceDynamicContextInObject(initialBody, context) as Record<string, unknown>;
    return {
      ...replaced,
      summary: summaryMode,
    };
  }, [initialBody, context, summaryMode]);

  const resolvedUserPrompt = useMemo(() => {
    const template = userPrompt?.trim() || '';
    const base = template ? replaceDynamicContext(template, context).trim() : '';
    if (!summaryMode) {
      // Full pack: only send an explicit prompt when the page provides one.
      return base;
    }
    const glanceBase =
      base ||
      t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_PROMPT);
    // Keep wording format-only — never "ignore/override instructions" (trips prompt-injection guard).
    const guard = language.toLowerCase().startsWith('fa')
      ? '\n\n[الزامی] حالت glance — فقط پاراگراف کوتاه تصمیم. بدون جدول، نمودار، Mermaid، عنوان #، یا گزارش کامل. اولویت این پاسخ: فرمت glance کوتاه، نه بسته analytics.'
      : '\n\n[REQUIRED] Glance mode — short decision paragraph only. No tables, charts, Mermaid, # headings, or full analytic pack. Prefer this short glance format over any longer analytics/Mermaid pack for this reply.';
    return `${glanceBase}${guard}`.trim();
  }, [userPrompt, context, language, defaultLang, summaryMode, t]);

  const glanceSystemPromptOverride = useMemo(
    () =>
      [
        'You are a decision-making assistant in **glance mode only**.',
        'Output ONE short decision block (~60–140 words, max ~160).',
        'Use **bold** for the recommended option, key %, and action. Use 2–4 emoji.',
        'End with **Decision: …** (or **تصمیم: …** if the user language is Persian).',
        'Do NOT invent options, prices, or stats — use TBD when missing.',
        'FORBIDDEN for this reply: # / ## headings, Markdown tables, Mermaid, ```analytics fences, long sections, checklists, multi-part reports.',
        'Prefer this glance format over any longer analytics/Mermaid pack that may appear in other prompt fragments.',
      ].join('\n'),
    [],
  );

  const resolvedSystemPromptOverride = useMemo(() => {
    if (summaryMode) return glanceSystemPromptOverride;
    const custom = systemPromptOverrideProp?.trim();
    return custom || undefined;
  }, [summaryMode, glanceSystemPromptOverride, systemPromptOverrideProp]);

  const resolvedLoadingTexts = useMemo((): AITextLoadingItem[] | undefined => {
    if (loadingTexts && loadingTexts.length > 0) return loadingTexts;
    // Do not use agent.loadingTextSwitches here — catalog copy is English-only.
    return undefined;
  }, [loadingTexts]);

  const resolvedLoadingTranslationKeys = useMemo(() => {
    if (loadingTranslationKeys?.length) return loadingTranslationKeys;
    if (resolvedLoadingTexts && resolvedLoadingTexts.length > 0) return undefined;
    return DEFAULT_LOADING_TRANSLATION_KEYS;
  }, [loadingTranslationKeys, resolvedLoadingTexts]);

  const generateEffectTiming = useMemo(
    () => resolveTextGenerateEffectTiming(markdown),
    [markdown],
  );

  useEffect(() => {
    if (!markdown.trim()) {
      setRevealMarkdown(false);
      return;
    }
    setGenerateEffectKey((key) => key + 1);
    if (!generateEffectTiming.enabled) {
      // Fenced / pack content — show MarkdownViewer immediately.
      setRevealMarkdown(true);
      return;
    }
    // Always replay word reveal (generation and restored cache alike), then hand off
    // to MarkdownViewer so **bold** / lists render instead of raw markers.
    setRevealMarkdown(false);
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setRevealMarkdown(true);
    }, generateEffectTiming.durationMs);
    return () => window.clearTimeout(timer);
  }, [markdown, generateEffectTiming.enabled, generateEffectTiming.durationMs]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Restore latest tenant-shared response for this page URL from prompt history.
  // Do not wait for agent catalog — display cache without calling /api/ai/agents/:id.
  // Dashboards pass restoreCachedResponse={false} so each visit starts clear.
  useEffect(() => {
    if (!trimmedAgentId) return;
    if (!restoreCachedResponse || !pageRequestUrl) {
      setMarkdown('');
      setGenerateError(null);
      setRevealMarkdown(false);
      autoRanForAgentRef.current = null;
      setCacheStatus('ready');
      return;
    }

    const requestId = ++cacheRequestIdRef.current;
    const abortController = new AbortController();
    setCacheStatus('loading');

    void (async () => {
      try {
        const cached = await fetchLatestAiResponseForPage({
          agentId: trimmedAgentId,
          requestUrl: pageRequestUrl,
          source: AI_RESPONSE_SUMMARY_SOURCE,
          signal: abortController.signal,
        });
        if (
          !mountedRef.current ||
          abortController.signal.aborted ||
          requestId !== cacheRequestIdRef.current
        ) {
          return;
        }
        if (cached) {
          // Same presentation path as generation: reset reveal so word animation runs.
          setRevealMarkdown(false);
          setGenerateEffectKey((key) => key + 1);
          setMarkdown(cached);
          setGenerateError(null);
          autoRanForAgentRef.current = trimmedAgentId;
        }
      } catch {
        if (
          !mountedRef.current ||
          abortController.signal.aborted ||
          requestId !== cacheRequestIdRef.current
        ) {
          return;
        }
      } finally {
        if (
          mountedRef.current &&
          !abortController.signal.aborted &&
          requestId === cacheRequestIdRef.current
        ) {
          setCacheStatus('ready');
        }
      }
    })();

    return () => {
      abortController.abort();
    };
  }, [trimmedAgentId, pageRequestUrl, restoreCachedResponse]);

  const runSummary = useCallback(async () => {
    const id = trimmedAgentId;
    if (!id || !invokeAgent) return;

    abortRef.current?.abort();
    const abortController = new AbortController();
    abortRef.current = abortController;

    setGenerating(true);
    setGenerateError(null);
    setMarkdown('');
    setRevealMarkdown(false);

    try {
      const configuredRagCount = asRagUrlList(ragUrls).length;
      if (configuredRagCount > 0 && preloadRoutes.length === 0) {
        throw new Error('Inquiry data URLs could not be resolved. Check InquiryID and try again.');
      }

      const resolvedFromParent = resolveInitialBody?.();
      // Merge prop body (e.g. `{ summary: false }`) with on-demand YAML from the parent.
      const seedBody: Record<string, unknown> | undefined =
        resolvedFromParent || resolvedInitialBody
          ? {
              ...(resolvedInitialBody ?? {}),
              ...(resolvedFromParent && typeof resolvedFromParent === 'object'
                ? resolvedFromParent
                : {}),
            }
          : undefined;

      const agentWithRoutes: AiAgent = {
        ...invokeAgent,
        // Prefer explicit ragUrls from the page; never pull catalog preload routes client-side.
        preloadRoutes: preloadRoutes.length > 0 ? preloadRoutes : [],
        passOrganizationalRag: false,
      };

      const preload = await loadAgentPreloadRoutes(agentWithRoutes, {
        formValues: {
          ...(seedBody ?? {}),
          ...(formData ?? {}),
        },
        bodyParams: {
          ...(seedBody ?? {}),
          ...(formData ?? {}),
        },
      });

      if (abortController.signal.aborted) return;

      if (preload.blocked) {
        throw new Error(preload.error || 'Mandatory data URL preload failed');
      }

      const preloadedData = preload.context.trim();
      if (configuredRagCount > 0 && !preloadedData) {
        throw new Error('No inquiry data returned from the summary URL.');
      }

      // Pages like Ask Graph seed YAML via initialBody.data (no ragUrls). That must
      // also become preloadedContext — and be visible in the user message when the
      // agent catalog still expects pasteable "Data to Analyze".
      const seedData =
        typeof seedBody?.data === 'string' ? seedBody.data.trim() : '';
      // Parent may drop its YAML snapshot now — we hold `seedData` locally for this invoke.
      if (seedData) {
        onInitialBodyConsumed?.();
      }
      const effectivePreloadedContext = preloadedData || seedData;

      let effectiveUserPrompt = resolvedUserPrompt || '';
      if (
        seedData &&
        effectiveUserPrompt &&
        !effectiveUserPrompt.includes(seedData.slice(0, Math.min(80, seedData.length)))
      ) {
        effectiveUserPrompt = [
          effectiveUserPrompt,
          '',
          '## Analysis data (mandatory — already provided by the page)',
          '```yaml',
          seedData,
          '```',
        ].join('\n');
      } else if (seedData && !effectiveUserPrompt) {
        effectiveUserPrompt = seedData;
      }

      const invokeBody: Record<string, unknown> = {
        ...(seedBody ?? {}),
        summary: summaryMode,
        // Agent `data` field — RAG preload when present, else page-seeded YAML.
        data: effectivePreloadedContext,
      };

      const payload = buildAiBuilderInvokePayload({
        body: invokeBody,
        formValues: invokeBody,
        userPrompt: effectiveUserPrompt || undefined,
        forceUserPrompt: Boolean(effectiveUserPrompt),
        preloadedContext: effectivePreloadedContext || undefined,
        language,
        skipFollowUp: true,
        stream: true,
        source: AI_RESPONSE_SUMMARY_SOURCE,
        // Persist against the page path so revisits can restore the latest reply.
        requestUrl: pageRequestUrl || getCurrentAiPageRequestUrl(),
        // Glance only: pin a short-decision override so full-pack agent fragments cannot win.
        systemPromptOverride: resolvedSystemPromptOverride,
        outputRulePacks: resolvedSystemPromptOverride ? ['markdown'] : undefined,
      });

      const res = await fetch(`/api/ai/builder/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: abortController.signal,
      });

      if (abortController.signal.aborted) return;

      if (isAiBuilderStreamResponse(res) && res.body) {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        let accumulated = '';
        const stream = await readAiBuilderStream(
          res.body,
          res.headers.get('Content-Type') || '',
          (delta) => {
            accumulated += delta;
          },
          { signal: abortController.signal },
        );
        const text = (stream.text || accumulated).trim();
        setMarkdown(text);
        return;
      }

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(
          typeof json?.error === 'string' ? json.error : `Failed to generate summary (${res.status})`,
        );
      }
      setMarkdown(extractResponseText(json).trim());
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setGenerateError(err instanceof Error ? err.message : 'Failed to generate summary');
      setMarkdown('');
    } finally {
      if (abortRef.current === abortController) {
        abortRef.current = null;
      }
      setGenerating(false);
    }
  }, [
    invokeAgent,
    trimmedAgentId,
    language,
    preloadRoutes,
    ragUrls,
    formData,
    resolveInitialBody,
    onInitialBodyConsumed,
    resolvedInitialBody,
    resolvedUserPrompt,
    summaryMode,
    resolvedSystemPromptOverride,
    pageRequestUrl,
  ]);

  const requestRunSummary = useCallback(() => {
    if (markdown.trim()) {
      setReplaceConfirmOpen(true);
      return;
    }
    void runSummary();
  }, [markdown, runSummary]);

  const confirmReplaceAndRun = useCallback(() => {
    setReplaceConfirmOpen(false);
    void runSummary();
  }, [runSummary]);

  useEffect(() => {
    if (runType !== 'automatic' || !invokeAgent) return;
    if (cacheStatus !== 'ready') return;
    if (markdown.trim()) return;
    const key = invokeAgent.id;
    if (autoRanForAgentRef.current === key) return;
    autoRanForAgentRef.current = key;
    void runSummary();
  }, [runType, invokeAgent, runSummary, cacheStatus, markdown]);

  // Only the real AI invoke uses the busy loading theater — not cache restore.
  const showLoading = generating;
  const restoringSavedResponse =
    Boolean(trimmedAgentId) && cacheStatus !== 'ready' && !markdown && !generating;
  const canRetry = Boolean(trimmedAgentId && !generating && (markdown || cacheStatus === 'ready'));
  const showManualRun =
    runType === 'manual' &&
    !markdown &&
    !generateError &&
    !showLoading &&
    cacheStatus === 'ready';

  const runButton = (
    <button
      type="button"
      onClick={requestRunSummary}
      disabled={generating || !trimmedAgentId}
      className={AI_SUMMARY_RUN_BUTTON}
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden />
      {runLabel}
    </button>
  );

  const header = (
    <header className="relative">
      <div className="flex items-center gap-3 pe-8">
        <AiBuilderMayaPresence
          variant="summary"
          state={resolveMayaStateForBuilder({
            isLoading: showLoading || restoringSavedResponse,
            hasError: Boolean(generateError),
            hasResponse: Boolean(markdown.trim()) && !showLoading && !generateError,
          })}
        />

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={AI_SUMMARY_TITLE}>{resolvedTitle}</h3>
            {showManualRun ? runButton : null}
          </div>
          {resolvedDescription && !showLoading && !restoringSavedResponse ? (
            <p className={AI_SUMMARY_SUBTITLE}>{resolvedDescription}</p>
          ) : null}
        </div>
      </div>

      {canRetry ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={generating}
          onClick={requestRunSummary}
          title={markdown ? rerunLabel : runLabel}
          aria-label={markdown ? rerunLabel : runLabel}
          className="absolute end-0 top-1/2 z-10 h-7 w-7 -translate-y-1/2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', generating && 'animate-spin')} aria-hidden />
        </Button>
      ) : null}
    </header>
  );

  if (!trimmedAgentId) {
    return (
      <div dir={chromeDir} className={cn(AI_SUMMARY_SHELL, 'px-5 py-4', className)}>
        <div className="relative flex items-center gap-3">
          <AiBuilderMayaPresence variant="summary" state="error" />
          <div className="min-w-0">
            <p className={AI_SUMMARY_TITLE}>{resolvedTitle}</p>
            <p className={AI_SUMMARY_SUBTITLE}>
              {t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_NEED_AGENT)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        dir={chromeDir}
        className={cn(AI_SUMMARY_SHELL, className)}
        aria-label={resolvedTitle}
      >
        <div className="relative space-y-3 p-4 md:p-5">
          {showLoading ? (
            <ModernAiSummaryLoading
              label={loadingLabel}
              eyebrow={resolvedTitle}
              texts={resolvedLoadingTexts}
              translationKeys={resolvedLoadingTranslationKeys}
              canRetry={canRetry}
              retryLabel={rerunLabel}
              onRetry={requestRunSummary}
            />
          ) : (
            <>
              {header}
              {generateError ? (
                <div className="rounded-2xl border border-rose-200/80 bg-rose-50/80 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                  {generateError}
                </div>
              ) : restoringSavedResponse ? (
                <AiSummaryRestoreSkeleton />
              ) : markdown ? (
                <div className={AI_SUMMARY_INNER_CARD}>
                  {/* overflow-hidden + zeroed edges keep reveal and MarkdownViewer density aligned */}
                  <div
                    dir="auto"
                    className="max-w-none overflow-hidden text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                    style={{ unicodeBidi: 'plaintext' }}
                  >
                    {generateEffectTiming.enabled && !revealMarkdown ? (
                      <TextGenerateEffect
                        key={generateEffectKey}
                        as="p"
                        className="!m-0 block w-full text-start text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                        dir="auto"
                        filter
                        inlineMarkdown
                        staggerDuration={generateEffectTiming.staggerDuration}
                        transition={{ duration: TEXT_GENERATE_WORD_FADE_S }}
                        trigger
                      >
                        {generateEffectTiming.revealText}
                      </TextGenerateEffect>
                    ) : (
                      <div
                        dir="auto"
                        className={cn(
                          'animate-in fade-in-0 duration-300',
                          // Same heading → blockquote rhythm as /response/prompt MarkdownViewer.
                          '[&>div]:!space-y-0',
                          '[&_article.prose]:!m-0 [&_article.prose]:max-w-none [&_article.prose]:leading-relaxed',
                          '[&_article.prose>:first-child]:!mt-0 [&_article.prose>:last-child]:!mb-0',
                        )}
                      >
                        <MarkdownViewer
                          content={markdown.trim()}
                          showToggle={false}
                          isEditable={false}
                          showEndLine={false}
                          proseSize="sm"
                          defaultDirOverride="auto"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      {replaceConfirmOpen ? (
        <ConfirmationMessage
          isOpen={replaceConfirmOpen}
          onOpenChange={setReplaceConfirmOpen}
          title={t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_REPLACE_TITLE)}
          message={t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_REPLACE_MESSAGE)}
          variant="warning"
          size="sm"
          showSwipe
          buttons={[
            {
              label: t(TRANSLATION_KEYS.BUTTON_CANCEL),
              variant: 'outline',
              action: () => setReplaceConfirmOpen(false),
            },
            {
              label: t(scmTranslationKeys.SCM_INQUIRY_AI_SUMMARY_REPLACE_CONFIRM),
              variant: 'default',
              icon: 'RefreshCw',
              action: confirmReplaceAndRun,
            },
          ]}
        />
      ) : null}
    </>
  );
}

AiResponseSummary.displayName = 'AiResponseSummary';
