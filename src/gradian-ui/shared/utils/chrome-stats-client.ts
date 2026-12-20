'use client';

import { isLogoutInProgress } from '@/gradian-ui/shared/utils/auth-events';
import { fetchWithAuth } from '@/gradian-ui/shared/utils/fetch-with-auth';
import {
  publishTaskInboxAssignedCount,
  publishTaskInboxAssignedCountError,
} from '@/gradian-ui/process-flow-admin/utils/task-inbox-count-sync';
import { getScheduledWorkerTimingMs } from '@/gradian-ui/shared/configs/scheduled-worker-config';

export type ChromeStatsSnapshot = {
  unreadNotifications: number | null;
  assignedTasks: number | null;
};

export type ChromeStatsFetchParams = {
  tenantDomain: string;
  companyIds?: string | null;
  assigneeUserId?: string | null;
};

type SnapshotListener = (snapshot: ChromeStatsSnapshot) => void;
type PollListener = () => void;

const FETCH_TIMEOUT_MS = getScheduledWorkerTimingMs('chromeStatsFetchTimeoutMs');

const snapshotListeners = new Set<SnapshotListener>();
const pollListeners = new Set<PollListener>();

let inflightKey: string | null = null;
let inflightPromise: Promise<ChromeStatsSnapshot> | null = null;
let latestSnapshot: ChromeStatsSnapshot | null = null;

function buildChromeStatsUrl(params: ChromeStatsFetchParams): string {
  const search = new URLSearchParams();
  const companyIds = params.companyIds?.trim() || '';
  if (companyIds) search.set('companyIds', companyIds);
  const assignee = params.assigneeUserId?.trim() || '';
  if (assignee) search.set('assigneeUserId', assignee);
  const qs = search.toString();
  return qs ? `/api/chrome/stats?${qs}` : '/api/chrome/stats';
}

function cacheKey(params: ChromeStatsFetchParams): string {
  return [
    params.tenantDomain.trim(),
    params.companyIds?.trim() || '',
    params.assigneeUserId?.trim() || '',
  ].join('|');
}

function publishSnapshot(snapshot: ChromeStatsSnapshot): void {
  latestSnapshot = snapshot;
  for (const listener of snapshotListeners) {
    try {
      listener(snapshot);
    } catch (err) {
      if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
        console.warn('[chrome-stats] Snapshot listener error:', err);
      }
    }
  }
  if (typeof snapshot.assignedTasks === 'number') {
    publishTaskInboxAssignedCount(snapshot.assignedTasks);
  } else if (snapshot.assignedTasks === null && snapshot.unreadNotifications != null) {
    // Assigned omitted (no company scope yet) — do not clear sidebar badge.
  } else {
    publishTaskInboxAssignedCountError();
  }
}

export function getLatestChromeStatsSnapshot(): ChromeStatsSnapshot | null {
  return latestSnapshot;
}

export function subscribeToChromeStats(listener: SnapshotListener): () => void {
  snapshotListeners.add(listener);
  if (latestSnapshot) listener(latestSnapshot);
  return () => {
    snapshotListeners.delete(listener);
  };
}

/** Scheduled-worker ticks: consumers refetch with their current scope params. */
export function subscribeToChromeStatsPoll(listener: PollListener): () => void {
  pollListeners.add(listener);
  return () => {
    pollListeners.delete(listener);
  };
}

export function notifyChromeStatsPoll(): void {
  for (const listener of pollListeners) {
    try {
      listener();
    } catch (err) {
      if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
        console.warn('[chrome-stats] Poll listener error:', err);
      }
    }
  }
}

export async function fetchChromeStats(
  params: ChromeStatsFetchParams,
): Promise<ChromeStatsSnapshot> {
  const tenantDomain = params.tenantDomain.trim();
  if (!tenantDomain || isLogoutInProgress()) {
    return { unreadNotifications: null, assignedTasks: null };
  }

  const key = cacheKey(params);
  if (inflightKey === key && inflightPromise) {
    return inflightPromise;
  }

  inflightKey = key;
  inflightPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetchWithAuth(buildChromeStatsUrl(params), {
        headers: { 'x-tenant-domain': tenantDomain },
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        unreadNotifications?: number | null;
        assignedTasks?: number | null;
      };
      if (!res.ok) {
        const failed: ChromeStatsSnapshot = {
          unreadNotifications: null,
          assignedTasks: null,
        };
        publishSnapshot(failed);
        return failed;
      }
      const snapshot: ChromeStatsSnapshot = {
        unreadNotifications:
          typeof json.unreadNotifications === 'number' ? json.unreadNotifications : null,
        assignedTasks: typeof json.assignedTasks === 'number' ? json.assignedTasks : null,
      };
      publishSnapshot(snapshot);
      return snapshot;
    } catch {
      const failed: ChromeStatsSnapshot = {
        unreadNotifications: null,
        assignedTasks: null,
      };
      publishSnapshot(failed);
      return failed;
    } finally {
      clearTimeout(timeoutId);
    }
  })();

  try {
    return await inflightPromise;
  } finally {
    if (inflightKey === key) {
      inflightKey = null;
      inflightPromise = null;
    }
  }
}
