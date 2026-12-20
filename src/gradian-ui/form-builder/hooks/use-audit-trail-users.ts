'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AuditTrailEntry } from '@/gradian-ui/form-builder/utils/audit-trail-types';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { USERS_SCHEMA_ID } from '@/gradian-ui/process-flow-admin/utils/process-flow-picker-schema.util';
import {
  buildStepUserMap,
  type ProcessFlowStepUserDisplay,
} from '@/gradian-ui/process-flow-admin/utils/process-flow-step-user.util';

function collectModifiedByIds(entries: AuditTrailEntry[]): string[] {
  const ids = new Set<string>();
  for (const entry of entries) {
    const id = entry.modified_by?.trim();
    if (id) ids.add(id);
  }
  return Array.from(ids);
}

export function useAuditTrailUsers(entries: AuditTrailEntry[]): {
  userMap: Record<string, ProcessFlowStepUserDisplay>;
  loading: boolean;
} {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const userIds = useMemo(() => collectModifiedByIds(entries), [entries]);
  const userIdsKey = userIds.join(',');

  const [userMap, setUserMap] = useState<Record<string, ProcessFlowStepUserDisplay>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userIds.length) {
      setUserMap({});
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void (async () => {
      try {
        const res = await apiRequest<{ data?: Record<string, unknown>[] }>(
          `/api/data/${USERS_SCHEMA_ID}?includeIds=${encodeURIComponent(userIds.join(','))}`,
        );
        if (cancelled) return;
        const rowsRaw = res?.success ? (res.data as unknown) : null;
        const rows = Array.isArray(rowsRaw)
          ? (rowsRaw as Record<string, unknown>[])
          : Array.isArray((rowsRaw as { data?: unknown[] })?.data)
            ? ((rowsRaw as { data: Record<string, unknown>[] }).data)
            : [];
        setUserMap(buildStepUserMap(rows, language, defaultLang));
      } catch {
        if (!cancelled) {
          const fallback: Record<string, ProcessFlowStepUserDisplay> = {};
          for (const id of userIds) {
            fallback[id] = { id, displayName: id, postTitle: '' };
          }
          setUserMap(fallback);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userIdsKey, language, defaultLang, userIds]);

  return { userMap, loading };
}
