'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { SurveyResponseView } from '@/domains/survey/components/SurveyResponseView';
import type { SurveyRecord, SurveyResponseRecord } from '@/domains/survey/types';
import {
  extractPickerUserId,
  extractSurveyIdFromPicker,
} from '@/domains/survey/utils/survey-submit.util';
import { cn } from '@/gradian-ui/shared/utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';

/** Mirrors `SurveyResponseView` dialog layout while the survey record loads. */
function SurveyResponseDialogSkeleton() {
  return (
    <div
      className="survey-response-view-skeleton w-full"
      aria-busy="true"
      aria-live="polite"
    >
      <article className="relative overflow-hidden rounded-2xl border border-violet-200/60 bg-white/95 shadow-xl dark:border-violet-500/20 dark:bg-slate-950/90">
        <div className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-violet-600 to-indigo-700 px-5 py-6 sm:px-6">
          <Skeleton className="h-3 w-28 rounded-sm bg-white/25 dark:bg-white/20" />
          <Skeleton className="mt-3 h-7 w-64 max-w-full rounded-md bg-white/30 dark:bg-white/25" />
          <Skeleton className="mt-2 h-4 w-full max-w-md rounded-sm bg-white/20 dark:bg-white/15" />
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <Skeleton className="h-3 w-20 rounded-sm bg-white/25" />
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full bg-white/30" />
                <Skeleton className="h-4 w-28 rounded-sm bg-white/25" />
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3">
              <Skeleton className="h-3 w-24 rounded-sm bg-white/25" />
              <Skeleton className="mt-2 h-4 w-36 rounded-sm bg-white/30" />
            </div>
          </div>
        </div>

        <ol className="space-y-6 px-5 py-6 sm:px-6">
          {[0, 1, 2].map((i) => (
            <li
              key={i}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-900/50"
            >
              <Skeleton className="h-4 w-48 max-w-full rounded-sm bg-violet-200/70 dark:bg-violet-900/50" />
              <Skeleton className="mt-3 h-4 w-full rounded-sm" />
              <Skeleton className="mt-2 h-4 w-72 max-w-full rounded-sm" />
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}

export type SurveyResponsePreviewTriggerProps = {
  /** Stored responseData map (object or JSON string). */
  value: unknown;
  /** Full survey-response row (or formData) for surveyId / respondent context. */
  row?: Record<string, unknown> | null;
  /** Optional explicit survey id override (fieldConfig / form). */
  surveyIdOverride?: string;
  title?: string;
  className?: string;
  /** Icon-only compact button for table cells. */
  iconOnly?: boolean;
};

function parseResponseData(value: unknown): Record<string, unknown> | null {
  if (value == null) return null;
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === 'null' || trimmed === '{}') return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function isEmptyResponseData(data: Record<string, unknown> | null): boolean {
  if (!data) return true;
  return Object.keys(data).length === 0;
}

function resolveSurveyIdFromContext(
  row: Record<string, unknown> | null | undefined,
  surveyIdOverride?: string,
): string {
  const override = surveyIdOverride?.trim();
  if (override) return override;
  if (!row) return '';
  return extractSurveyIdFromPicker(
    row.surveyId as SurveyResponseRecord['surveyId'],
    typeof row.surveyIdKey === 'string' ? row.surveyIdKey : null,
  );
}

function buildSyntheticResponse(
  row: Record<string, unknown> | null | undefined,
  responseData: Record<string, unknown>,
): SurveyResponseRecord {
  const id =
    row?.id != null && String(row.id).trim()
      ? String(row.id).trim()
      : 'preview';
  return {
    id,
    surveyId: row?.surveyId as SurveyResponseRecord['surveyId'],
    surveyIdKey: typeof row?.surveyIdKey === 'string' ? row.surveyIdKey : undefined,
    assignedTo: Array.isArray(row?.assignedTo)
      ? (row.assignedTo as SurveyResponseRecord['assignedTo'])
      : undefined,
    assignedToUserId:
      typeof row?.assignedToUserId === 'string' ? row.assignedToUserId : undefined,
    responseData,
    submittedAt: typeof row?.submittedAt === 'string' ? row.submittedAt : undefined,
    durationSeconds:
      typeof row?.durationSeconds === 'number' ? row.durationSeconds : undefined,
  };
}

async function fetchSurveyById(surveyId: string): Promise<SurveyRecord | null> {
  const res = await fetch(`/api/data/surveys/${encodeURIComponent(surveyId)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { success?: boolean; data?: SurveyRecord };
  if (json?.data && typeof json.data === 'object') return json.data;
  return null;
}

const SCROLL_ATTR = 'survey-response-preview-scroll';

export const SurveyResponsePreviewTrigger: React.FC<SurveyResponsePreviewTriggerProps> = ({
  value,
  row,
  surveyIdOverride,
  title,
  className,
  iconOnly = true,
}) => {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const viewLabel = getT(TRANSLATION_KEYS.BUTTON_VIEW, language, defaultLang);
  const responseData = useMemo(() => parseResponseData(value), [value]);
  const surveyId = resolveSurveyIdFromContext(row, surveyIdOverride);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [survey, setSurvey] = useState<SurveyRecord | null>(null);

  const answerCount = responseData ? Object.keys(responseData).length : 0;
  const dialogTitle =
    title?.trim() ||
    getT(TRANSLATION_KEYS.SURVEY_REVIEW_ANSWERS, language, defaultLang) ||
    'Survey response';

  const loadSurvey = useCallback(async () => {
    if (!surveyId) {
      setSurvey(null);
      setError('Survey is required to preview this response.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const loaded = await fetchSurveyById(surveyId);
      if (!loaded) {
        setSurvey(null);
        setError('Could not load survey.');
        return;
      }
      setSurvey(loaded);
    } catch (e) {
      setSurvey(null);
      setError(e instanceof Error ? e.message : 'Could not load survey.');
    } finally {
      setLoading(false);
    }
  }, [surveyId]);

  useEffect(() => {
    if (!open) return;
    void loadSurvey();
  }, [open, loadSurvey]);

  if (isEmptyResponseData(responseData)) {
    return (
      <span className={cn('text-sm text-muted-foreground italic', className)} dir="auto">
        —
      </span>
    );
  }

  const response = buildSyntheticResponse(row, responseData!);
  const anonymous = survey?.anonymousResults === true;
  const assignedToEntry = Array.isArray(response.assignedTo) ? response.assignedTo[0] : undefined;
  const responseOwnerId =
    response.assignedToUserId || extractPickerUserId(response.assignedTo);
  const respondentUserId = anonymous ? undefined : responseOwnerId || assignedToEntry?.id;
  const respondentLabel = anonymous ? undefined : assignedToEntry?.label;
  const surveyTitle = survey
    ? resolveDisplayLabel(survey.title, language, defaultLang) || dialogTitle
    : dialogTitle;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={cn(
          'h-7 shrink-0 gap-1.5 px-2 text-xs font-medium',
          iconOnly && 'w-7 px-0',
          className,
        )}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        title={
          answerCount > 0
            ? `${dialogTitle} (${answerCount})`
            : dialogTitle
        }
        aria-label={viewLabel}
      >
        <ClipboardList
          className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400"
          aria-hidden
        />
        {!iconOnly ? <span className="truncate">{viewLabel}</span> : null}
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={surveyTitle}
        size="lg"
        enableMaximize
        showCloseButton={false}
        closeOnOutsideClick={false}
        className="max-w-[95vw] max-h-[95vh] lg:max-h-[90vh] lg:max-w-3xl"
        fillBodyHeight
        responsiveFullScreen
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            data-scroll-container={SCROLL_ATTR}
            className="min-h-0 flex-1 overflow-auto px-1 pb-2 pt-1"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {loading ? (
              <SurveyResponseDialogSkeleton />
            ) : error ? (
              <p className="py-12 text-center text-sm text-muted-foreground">{error}</p>
            ) : survey ? (
              <SurveyResponseView
                survey={survey}
                response={response}
                respondentUserId={respondentUserId}
                respondentLabel={respondentLabel}
                anonymous={anonymous}
                variant="dialog"
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Survey is required to preview this response.
              </p>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
};

SurveyResponsePreviewTrigger.displayName = 'SurveyResponsePreviewTrigger';
