'use client';

import { requestPresenceHeartbeat } from '@/domains/presence/utils/presence-heartbeat-events';
import { notifyChromeStatsPoll } from '@/gradian-ui/shared/utils/chrome-stats-client';
import { clearExpiredIndexDbKeys } from '@/gradian-ui/indexdb-manager/expired-cache-cleanup';
import {
  SCHEDULED_WORKER_DEFAULT_INTERVAL_MS,
  SCHEDULED_WORKER_JOBS,
  getScheduledWorkerExactConsumerId,
  getScheduledWorkerIntervalMs,
  type ScheduledWorkerPrefixJobKey,
} from '@/gradian-ui/shared/configs/scheduled-worker-config';

export {
  SCHEDULED_WORKER_DEFAULT_INTERVAL_MS,
  SCHEDULED_WORKER_JOBS,
  SCHEDULED_WORKER_TIMING,
  createScheduledWorkerConsumerId,
  getScheduledWorkerExactConsumerId,
  getScheduledWorkerIntervalMs,
  getScheduledWorkerTimingMs,
} from '@/gradian-ui/shared/configs/scheduled-worker-config';
export type {
  ScheduledWorkerJobKey,
  ScheduledWorkerPrefixJobKey,
  ScheduledWorkerTimingKey,
} from '@/gradian-ui/shared/configs/scheduled-worker-config';

const IDB_CLEANUP_CONSUMER_ID = getScheduledWorkerExactConsumerId('idbCleanup');

const PREFIX_JOB_HANDLERS: Record<
  ScheduledWorkerPrefixJobKey,
  () => void | Promise<void>
> = {
  presenceHeartbeat: () => requestPresenceHeartbeat(),
  chromeStats: () => {
    notifyChromeStatsPoll();
  },
};

const PREFIX_JOB_KEYS = Object.keys(PREFIX_JOB_HANDLERS) as ScheduledWorkerPrefixJobKey[];

const consumerIntervals = new Map<string, number>();
const consumerLastFiredAt = new Map<string, number>();
let timerId: ReturnType<typeof setInterval> | null = null;
/** Bumps on HMR dispose so in-flight ticks from a disposed module bail out. */
let schedulerGeneration = 0;

function getEffectiveIntervalMs(): number | null {
  const intervals = Array.from(consumerIntervals.values()).filter((value) => value > 0);
  if (intervals.length === 0) {
    return null;
  }
  return Math.min(...intervals);
}

function stopScheduler(): void {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function registerDevHmrDispose(callback: () => void): void {
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  const mod = typeof module !== 'undefined' ? module : undefined;
  const webpackHot = mod && (mod as NodeModule & { hot?: { dispose: (cb: () => void) => void } }).hot;
  if (webpackHot?.dispose) {
    webpackHot.dispose(callback);
    return;
  }

  const metaHot = (import.meta as ImportMeta & { webpackHot?: { dispose: (cb: () => void) => void } }).webpackHot;
  metaHot?.dispose?.(callback);
}

/** Mark due consumers matching `match` and return whether any were due. */
function markDueConsumers(
  now: number,
  match: (id: string) => boolean,
): boolean {
  let anyDue = false;
  for (const [id, intervalMs] of consumerIntervals) {
    if (!match(id) || intervalMs <= 0) continue;
    const last = consumerLastFiredAt.get(id) ?? 0;
    if (now - last < intervalMs) continue;
    consumerLastFiredAt.set(id, now);
    anyDue = true;
  }
  return anyDue;
}

async function clearExpiredGraphIndexDbKeys(): Promise<void> {
  try {
    const { clearGraphIndexDbKeys } = await import('@/domains/graph-designer/utils/graph-db');
    await clearGraphIndexDbKeys();
  } catch {
    // Ignore HMR/chunk races — the next live scheduler tick can retry.
  }
}

async function tick(generation: number): Promise<void> {
  if (generation !== schedulerGeneration) {
    return;
  }
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
    return;
  }

  const now = Date.now();

  if (markDueConsumers(now, (id) => id === IDB_CLEANUP_CONSUMER_ID)) {
    await clearExpiredIndexDbKeys();
    if (generation !== schedulerGeneration) return;
    await clearExpiredGraphIndexDbKeys();
  }

  if (generation !== schedulerGeneration) return;

  for (const jobKey of PREFIX_JOB_KEYS) {
    const prefix = SCHEDULED_WORKER_JOBS[jobKey].prefix;
    if (!markDueConsumers(now, (id) => id.startsWith(prefix))) continue;
    await PREFIX_JOB_HANDLERS[jobKey]();
    if (generation !== schedulerGeneration) return;
  }
}

function restartSchedulerIfNeeded(): void {
  if (typeof window === 'undefined') {
    return;
  }

  const effectiveIntervalMs = getEffectiveIntervalMs();

  if (!effectiveIntervalMs) {
    stopScheduler();
    return;
  }

  stopScheduler();

  const generation = schedulerGeneration;
  timerId = setInterval(() => {
    void tick(generation);
  }, effectiveIntervalMs);
}

/**
 * Register one consumer for periodic background checks
 * (IndexDB cleanup, presence, chrome badge stats).
 * Returns unregister function.
 */
export function registerScheduledWorkerConsumer(
  consumerId: string,
  pollIntervalMs: number = SCHEDULED_WORKER_DEFAULT_INTERVAL_MS,
): () => void {
  if (pollIntervalMs <= 0) {
    return () => {};
  }

  consumerIntervals.set(consumerId, pollIntervalMs);
  restartSchedulerIfNeeded();

  return () => {
    consumerIntervals.delete(consumerId);
    consumerLastFiredAt.delete(consumerId);
    restartSchedulerIfNeeded();
  };
}

/** Keep IndexDB expiry cleanup alive without relying on badge consumers. */
export function ensureIndexDbCleanupWorker(): void {
  if (typeof window === 'undefined') return;
  registerScheduledWorkerConsumer(
    IDB_CLEANUP_CONSUMER_ID,
    getScheduledWorkerIntervalMs('idbCleanup'),
  );
}

if (typeof window !== 'undefined') {
  const start = () => ensureIndexDbCleanupWorker();
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(start, { timeout: 5000 });
  } else {
    window.setTimeout(start, 2000);
  }

  // Wake immediately when the tab becomes visible so badges refresh after a pause.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!getEffectiveIntervalMs()) return;
    void tick(schedulerGeneration);
  });
}

registerDevHmrDispose(() => {
  schedulerGeneration += 1;
  stopScheduler();
  consumerIntervals.clear();
  consumerLastFiredAt.clear();
});
