'use client';

import { useEffect, useMemo, useState } from 'react';
import { replaceDynamicContext } from '../../utils/dynamic-context-replacer';
import { replaceDynamicContextAsync, hasFormRelationContext } from '../../utils/relation-context-resolver';
import { buildFormDataTemplateDependencyKey } from '../../utils/form-data-template-deps.util';

export type ResolvedSourceUrlContext = {
  formSchema?: { id?: string } | null;
  formData?: Record<string, unknown> | null;
  userData?: unknown;
  referenceData?: unknown;
};

export type UseResolvedSourceUrlOptions = {
  /** Raw template URL (may contain {{formData.*}} or {{formRelation.*}}) */
  rawSourceUrl?: string | null;
  context: ResolvedSourceUrlContext;
};

export type UseResolvedSourceUrlResult = {
  resolvedUrl: string | undefined;
  isResolving: boolean;
  error: string | null;
};

function resolveSourceUrlSync(
  rawSourceUrl: string,
  context: ResolvedSourceUrlContext
): string | undefined {
  const result = replaceDynamicContext(rawSourceUrl, context as any).trim();
  if (!result || (result.includes('{{') && result.includes('}}'))) {
    return undefined;
  }
  return result;
}

/**
 * Resolves sourceUrl templates: sync keys first, then async formRelation placeholders.
 */
export function useResolvedSourceUrl({
  rawSourceUrl,
  context,
}: UseResolvedSourceUrlOptions): UseResolvedSourceUrlResult {
  const formSchemaId = context.formSchema?.id ?? '';
  const formDataDepKey = useMemo(
    () =>
      rawSourceUrl && typeof rawSourceUrl === 'string'
        ? buildFormDataTemplateDependencyKey(context.formData ?? null, rawSourceUrl)
        : '',
    [rawSourceUrl, context.formData],
  );

  const needsAsyncResolution = useMemo(() => {
    if (!rawSourceUrl || typeof rawSourceUrl !== 'string') return false;
    return hasFormRelationContext(rawSourceUrl);
  }, [rawSourceUrl]);

  const syncResolvedUrl = useMemo(() => {
    if (!rawSourceUrl || typeof rawSourceUrl !== 'string' || needsAsyncResolution) {
      return undefined;
    }
    return resolveSourceUrlSync(rawSourceUrl, context);
  }, [rawSourceUrl, needsAsyncResolution, formSchemaId, formDataDepKey, context]);

  const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(syncResolvedUrl);
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!rawSourceUrl || typeof rawSourceUrl !== 'string') {
      setResolvedUrl(undefined);
      setIsResolving(false);
      setError(null);
      return;
    }

    if (!needsAsyncResolution) {
      setResolvedUrl(syncResolvedUrl);
      setIsResolving(false);
      setError(null);
      return;
    }

    let cancelled = false;

    const resolve = async () => {
      setIsResolving(true);
      setError(null);

      try {
        const result = await replaceDynamicContextAsync(rawSourceUrl, context as any);

        if (cancelled) return;

        const trimmed = result.trim();
        const hasUnresolved =
          trimmed.includes('{{') && trimmed.includes('}}');

        if (!trimmed || hasUnresolved) {
          setResolvedUrl(undefined);
        } else {
          setResolvedUrl(trimmed);
        }
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setResolvedUrl(undefined);
        setError(err instanceof Error ? err.message : 'Failed to resolve source URL');
      } finally {
        if (!cancelled) {
          setIsResolving(false);
        }
      }
    };

    void resolve();

    return () => {
      cancelled = true;
    };
  }, [rawSourceUrl, needsAsyncResolution, syncResolvedUrl, formSchemaId, formDataDepKey]);

  return { resolvedUrl, isResolving, error };
}
