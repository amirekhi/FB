'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AiBuilderResponse } from '@/gradian-ui/ai/builder/components/AiBuilderResponse';
import type { AiAgent, TokenUsage } from '@/gradian-ui/ai/builder/types';
import {
  parseStoredCost,
  parseStoredDuration,
  parseStoredTokenUsage,
  readFormDataField,
} from '@/gradian-ui/ai/builder/utils/ai-response-metrics.util';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';
import { cn } from '@/gradian-ui/shared/utils';
import type { AiResponseRatingTarget } from '@/gradian-ui/ai/builder/types/ai-response-rating.types';
import {
  normalizeRatingValue,
  resolveOwnerUserIdFromFormData,
  resolveRatingTargetFromFormData,
} from '@/gradian-ui/ai/builder/utils/ai-response-rating.util';

const OUTPUT_FORMATS = new Set([
  'string',
  'json',
  'table',
  'image',
  'video',
  'graph',
  'opc-designer',
  'presentation',
  'webpage',
  'search-results',
  'search-card',
]);

function normalizeOutputFormat(value: unknown): AiAgent['requiredOutputFormat'] | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || !OUTPUT_FORMATS.has(trimmed)) return undefined;
  return trimmed as AiAgent['requiredOutputFormat'];
}

function resolveTemplateValue(
  template: string | undefined,
  formData?: Record<string, unknown>,
): string | undefined {
  if (!template?.trim()) return undefined;
  if (!template.includes('{{') || !formData) {
    return template.trim() || undefined;
  }
  const resolved = replaceDynamicContext(template, { formData }).trim();
  return resolved || undefined;
}

function coerceResponseText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function buildStubAgent(
  agentId: string,
  outputFormat: AiAgent['requiredOutputFormat'],
): AiAgent {
  return {
    id: agentId,
    label: agentId,
    requiredOutputFormat: outputFormat,
  } as AiAgent;
}

export interface AiBuilderResponseViewerProps {
  /** Raw AI response payload (markdown, JSON, base64 image, etc.). */
  response?: unknown;
  /** Explicit output format; overrides template / row when set. */
  outputFormat?: string;
  /** Agent id for labels and format fallback. */
  agentId?: string;
  /** Entity row used to resolve `{{formData.*}}` templates. */
  formData?: Record<string, unknown>;
  /** Field-level template, e.g. `"{{formData.outputFormat}}"`. */
  outputFormatTemplate?: string;
  /** Field-level template, e.g. `"{{formData.agentId}}"`. */
  agentIdTemplate?: string;
  /** Template or path for token usage object, e.g. `"{{formData.tokenUsage}}"`. */
  tokenUsageTemplate?: string;
  /** Template or path for duration (ms), e.g. `"{{formData.duration}}"`. */
  durationTemplate?: string;
  /** Template or path for total cost, e.g. `"{{formData.cost}}"`. */
  costTemplate?: string;
  className?: string;
  ratingTarget?: AiResponseRatingTarget | null;
  responseRating?: number | null;
  ratingOwnerUserId?: string;
}

export const AiBuilderResponseViewer: React.FC<AiBuilderResponseViewerProps> = ({
  response,
  outputFormat,
  agentId,
  formData,
  outputFormatTemplate,
  agentIdTemplate,
  tokenUsageTemplate,
  durationTemplate,
  costTemplate,
  className,
  ratingTarget,
  responseRating,
  ratingOwnerUserId,
}) => {
  const responseText = coerceResponseText(response);

  const resolvedAgentId = useMemo(() => {
    const fromProp = agentId?.trim();
    if (fromProp) return fromProp;
    const fromTemplate = resolveTemplateValue(agentIdTemplate, formData);
    if (fromTemplate) return fromTemplate;
    const fromRow =
      typeof formData?.agentId === 'string' ? formData.agentId.trim() : '';
    return fromRow || 'ai-response';
  }, [agentId, agentIdTemplate, formData]);

  const resolvedOutputFormatFromProps = useMemo(() => {
    const direct = normalizeOutputFormat(outputFormat);
    if (direct) return direct;
    const fromTemplate = normalizeOutputFormat(
      resolveTemplateValue(outputFormatTemplate, formData),
    );
    if (fromTemplate) return fromTemplate;
    const fromRow = normalizeOutputFormat(formData?.outputFormat);
    if (fromRow) return fromRow;
    return undefined;
  }, [outputFormat, outputFormatTemplate, formData]);

  const resolvedTokenUsage = useMemo((): TokenUsage | null => {
    const raw =
      readFormDataField(formData, tokenUsageTemplate) ??
      formData?.tokenUsage;
    return parseStoredTokenUsage(raw);
  }, [formData, tokenUsageTemplate]);

  const resolvedDuration = useMemo((): number | null => {
    const raw =
      readFormDataField(formData, durationTemplate) ?? formData?.duration;
    return parseStoredDuration(raw);
  }, [formData, durationTemplate]);

  const resolvedCost = useMemo((): number | null => {
    const raw = readFormDataField(formData, costTemplate) ?? formData?.cost;
    const stored = parseStoredCost(raw);
    if (stored != null) return stored;
    const tokenCost = resolvedTokenUsage?.pricing?.total_cost;
    return tokenCost != null && Number.isFinite(tokenCost) ? tokenCost : null;
  }, [formData, costTemplate, resolvedTokenUsage]);

  const tokenUsageForDisplay = useMemo((): TokenUsage | null => {
    if (resolvedTokenUsage) {
      if (
        resolvedCost != null &&
        (!resolvedTokenUsage.pricing ||
          resolvedTokenUsage.pricing.total_cost !== resolvedCost)
      ) {
        return {
          ...resolvedTokenUsage,
          pricing: {
            input_price_per_1m: resolvedTokenUsage.pricing?.input_price_per_1m ?? 0,
            output_price_per_1m: resolvedTokenUsage.pricing?.output_price_per_1m ?? 0,
            input_cost: resolvedTokenUsage.pricing?.input_cost ?? 0,
            output_cost: resolvedTokenUsage.pricing?.output_cost ?? 0,
            total_cost: resolvedCost,
            model_id: resolvedTokenUsage.pricing?.model_id ?? '',
          },
        };
      }
      return resolvedTokenUsage;
    }
    if (resolvedCost == null) return null;
    return {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      pricing: {
        input_price_per_1m: 0,
        output_price_per_1m: 0,
        input_cost: 0,
        output_cost: 0,
        total_cost: resolvedCost,
        model_id: '',
      },
    };
  }, [resolvedTokenUsage, resolvedCost]);

  const [fetchedFormat, setFetchedFormat] = useState<AiAgent['requiredOutputFormat'] | undefined>(
    undefined,
  );

  useEffect(() => {
    if (resolvedOutputFormatFromProps || !resolvedAgentId) return;
    let cancelled = false;
    fetch(`/api/ai/agents/${encodeURIComponent(resolvedAgentId)}`)
      .then((res) => res.json())
      .then((result) => {
        if (cancelled || !result?.success || !result?.data) return;
        const fmt = normalizeOutputFormat(result.data.requiredOutputFormat);
        if (fmt) setFetchedFormat(fmt);
      })
      .catch(() => {
        /* fallback to string below */
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedOutputFormatFromProps, resolvedAgentId]);

  const effectiveOutputFormat =
    resolvedOutputFormatFromProps ?? fetchedFormat ?? 'string';

  const agent = useMemo(
    () => buildStubAgent(resolvedAgentId, effectiveOutputFormat),
    [resolvedAgentId, effectiveOutputFormat],
  );

  const resolvedRatingTarget = useMemo(
    () => ratingTarget ?? resolveRatingTargetFromFormData(formData),
    [ratingTarget, formData],
  );

  const resolvedOwnerUserId = useMemo(
    () => resolveOwnerUserIdFromFormData(formData, ratingOwnerUserId),
    [formData, ratingOwnerUserId],
  );

  const resolvedResponseRating = useMemo(() => {
    if (responseRating != null) return normalizeRatingValue(responseRating);
    const fromRow = formData?.rating;
    return normalizeRatingValue(fromRow);
  }, [formData?.rating, responseRating]);

  if (!responseText.trim()) {
    return (
      <span className={cn('text-sm text-muted-foreground italic', className)} dir="auto">
        —
      </span>
    );
  }

  return (
    <div
      className={cn('w-full min-w-0 max-w-full', className)}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <AiBuilderResponse
        response={responseText}
        agent={agent}
        tokenUsage={tokenUsageForDisplay}
        duration={resolvedDuration}
        isApproving={false}
        isLoading={false}
        isMainLoading={false}
        onApprove={() => {}}
        hideNextActionButton
        hideHeaderActionBar
        ratingTarget={resolvedRatingTarget}
        responseRating={resolvedResponseRating || null}
        ratingOwnerUserId={resolvedOwnerUserId}
      />
    </div>
  );
};

AiBuilderResponseViewer.displayName = 'AiBuilderResponseViewer';
