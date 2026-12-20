'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import {
  extractGradianEntityLinksFromMarkdown,
  groupGradianEntityIdsBySchema,
  entityLabelKey,
  type GradianEntityLabelEntry,
} from './gradian-entity-link.util';
import { fetchGradianEntityLabels } from './fetch-gradian-entity-labels';

const DEBOUNCE_MS = 250;

export function useGradianEntityLinkLabels(markdown: string) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const [labels, setLabels] = useState<Map<string, GradianEntityLabelEntry>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const genRef = useRef(0);

  const refs = useMemo(
    () => extractGradianEntityLinksFromMarkdown(markdown),
    [markdown],
  );

  const bySchema = useMemo(() => groupGradianEntityIdsBySchema(refs), [refs]);

  const groupedSchemaIds = useMemo(() => [...bySchema.keys()], [bySchema]);

  const reload = useCallback(() => {
    setRetryTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (bySchema.size === 0) {
      setLabels((prev) => (prev.size === 0 ? prev : new Map()));
      setLoading(false);
      setError(null);
      return;
    }

    const gen = ++genRef.current;
    setLoading(true);
    setError(null);

    // Seed loading placeholders immediately
    setLabels((prev) => {
      const next = new Map(prev);
      for (const [schemaId, ids] of bySchema) {
        for (const entityId of ids) {
          const key = entityLabelKey(schemaId, entityId);
          if (!next.has(key) || next.get(key)?.status === 'unavailable') {
            next.set(key, {
              schemaId,
              entityId,
              schemaSingular: schemaId,
              title: '',
              label: `${schemaId} / …`,
              href: `gradian:${schemaId}:${entityId}`,
              pageHref: `/page/${schemaId}/${entityId}`,
              status: 'loading',
            });
          } else {
            const cur = next.get(key)!;
            next.set(key, { ...cur, status: 'loading' });
          }
        }
      }
      return next;
    });

    const timer = window.setTimeout(() => {
      void fetchGradianEntityLabels(bySchema, language)
        .then((map) => {
          if (gen !== genRef.current) return;
          setLabels(map);
          setLoading(false);
        })
        .catch((err) => {
          if (gen !== genRef.current) return;
          setError(err instanceof Error ? err.message : 'Failed to load entity labels');
          setLoading(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [bySchema, language, retryTick]);

  const getLabel = useCallback(
    (schemaId: string, entityId: string) => labels.get(entityLabelKey(schemaId, entityId)),
    [labels],
  );

  return {
    refs,
    bySchema,
    groupedSchemaIds,
    labels,
    loading,
    error,
    getLabel,
    reload,
  };
}
