/**
 * Unified chrome / background poll jobs for `scheduled-worker`.
 *
 * One timer drives all registered consumers; each job keeps its own cadence.
 * Edit intervals and related timings here — hooks/components should use the helpers.
 */

export const SCHEDULED_WORKER_DEFAULT_INTERVAL_MS = 60_000;

export const SCHEDULED_WORKER_JOBS = {
  idbCleanup: {
    kind: 'exact' as const,
    id: '__idb-cleanup__',
    intervalMs: SCHEDULED_WORKER_DEFAULT_INTERVAL_MS,
  },
  presenceHeartbeat: {
    kind: 'prefix' as const,
    prefix: 'presence-heartbeat-',
    // Heartbeat response includes online count — no separate /count poll.
    intervalMs: 45_000,
  },
  /** Unread notifications + assigned-to task badges via `/api/chrome/stats`. */
  chromeStats: {
    kind: 'prefix' as const,
    prefix: 'chrome-stats-',
    intervalMs: 45_000,
  },
} as const;

/**
 * Related chrome timings (throttles, backoffs, page/popover polls).
 * Not separate worker jobs — used by the same presence / notification / badge surfaces.
 */
export const SCHEDULED_WORKER_TIMING = {
  /** Soft throttle between normal presence heartbeats (title flicker, re-renders). */
  presenceHeartbeatMinGapMs: 20_000,
  /** Short gap even for forced pings (tab focus / explicit request). */
  presenceHeartbeatMinForcedGapMs: 1_000,
  /** Fail-open quickly so presence does not wait on slow tenant persist. */
  presenceTenantHydrationTimeoutMs: 500,
  /** Skip chrome-stats fetches briefly after a failure. */
  chromeStatsFailureBackoffMs: 30_000,
  /** Header online-users summary list poll while the popover is open. */
  onlineUsersSummaryPollMs: 10_000,
  /** Refresh relative "last seen" labels in the summary popover. */
  onlineUsersLastSeenTickMs: SCHEDULED_WORKER_JOBS.presenceHeartbeat.intervalMs,
  /** Admin `/builder/online-users` page poll. */
  onlineUsersPagePollMs: 10_000,
  /** Skip online-users page fetches briefly after a failure. */
  onlineUsersPageFailureBackoffMs: SCHEDULED_WORKER_JOBS.presenceHeartbeat.intervalMs,
  /** Default poll for FaviconBadge / useCountFromUrl when countUrl is used. */
  countFromUrlDefaultPollMs: SCHEDULED_WORKER_DEFAULT_INTERVAL_MS,
  /** Soft-fail `/api/chrome/stats` quickly when Flow/BFF is down. */
  chromeStatsFetchTimeoutMs: 5_000,
} as const;

export type ScheduledWorkerJobKey = keyof typeof SCHEDULED_WORKER_JOBS;

export type ScheduledWorkerPrefixJobKey = {
  [K in ScheduledWorkerJobKey]: (typeof SCHEDULED_WORKER_JOBS)[K] extends {
    kind: 'prefix';
  }
    ? K
    : never;
}[ScheduledWorkerJobKey];

export type ScheduledWorkerTimingKey = keyof typeof SCHEDULED_WORKER_TIMING;

export function getScheduledWorkerIntervalMs(job: ScheduledWorkerJobKey): number {
  return SCHEDULED_WORKER_JOBS[job].intervalMs;
}

export function getScheduledWorkerTimingMs(key: ScheduledWorkerTimingKey): number {
  return SCHEDULED_WORKER_TIMING[key];
}

/** Stable exact consumer id (e.g. IndexDB cleanup). */
export function getScheduledWorkerExactConsumerId(
  job: {
    [K in ScheduledWorkerJobKey]: (typeof SCHEDULED_WORKER_JOBS)[K] extends {
      kind: 'exact';
    }
      ? K
      : never;
  }[ScheduledWorkerJobKey],
): string {
  return SCHEDULED_WORKER_JOBS[job].id;
}

/** Unique consumer id for a prefix job instance (badge / heartbeat mount). */
export function createScheduledWorkerConsumerId(job: ScheduledWorkerPrefixJobKey): string {
  return `${SCHEDULED_WORKER_JOBS[job].prefix}${Math.random().toString(36).slice(2)}`;
}

export function isScheduledWorkerPrefixJob(
  jobKey: ScheduledWorkerJobKey,
): jobKey is ScheduledWorkerPrefixJobKey {
  return SCHEDULED_WORKER_JOBS[jobKey].kind === 'prefix';
}
