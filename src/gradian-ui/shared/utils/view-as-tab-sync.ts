/**
 * Cross-tab view-as sync via localStorage `storage` events
 * (+ BroadcastChannel mirror). Redis remains the security source of truth;
 * this only syncs UI store + catalog refresh across tabs.
 */

'use client';

import type { ViewAsSubjectSummary } from '@/stores/view-as.store';
import { loggingCustom } from './logging-custom';
import { LogType } from '../configs/log-config';

export const VIEW_AS_TAB_SYNC_STORAGE_KEY = 'gradian:view-as:tab-sync' as const;
export const VIEW_AS_TAB_SYNC_EVENT_CHANNEL = 'gradian-view-as-tab-events' as const;

export type ViewAsTabSyncEvent = 'start' | 'exit';

export type ViewAsTabSyncPayload = {
  event: ViewAsTabSyncEvent;
  timestamp: number;
  active: boolean;
  actor?: ViewAsSubjectSummary | null;
  subject?: ViewAsSubjectSummary | null;
};

/** Ignore BroadcastChannel echoes in the tab that just broadcast. */
let suppressBroadcastEchoUntil = 0;

export function broadcastViewAsTabSyncEvent(
  event: ViewAsTabSyncEvent,
  options?: {
    active?: boolean;
    actor?: ViewAsSubjectSummary | null;
    subject?: ViewAsSubjectSummary | null;
  },
): void {
  if (typeof window === 'undefined') return;

  const active = event === 'start' ? Boolean(options?.active ?? true) : false;
  const payload: ViewAsTabSyncPayload = {
    event,
    timestamp: Date.now(),
    active,
    actor: active ? options?.actor ?? null : null,
    subject: active ? options?.subject ?? null : null,
  };

  suppressBroadcastEchoUntil = Date.now() + 1500;

  try {
    localStorage.setItem(VIEW_AS_TAB_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[VIEW_AS_TAB_SYNC] Failed to broadcast ${event}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(VIEW_AS_TAB_SYNC_EVENT_CHANNEL);
      channel.postMessage(payload);
      channel.close();
    }
  } catch (error) {
    loggingCustom(
      LogType.CLIENT_LOG,
      'warn',
      `[VIEW_AS_TAB_SYNC] BroadcastChannel ${event} failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export function parseViewAsTabSyncPayload(
  raw: string | null,
): ViewAsTabSyncPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ViewAsTabSyncPayload;
    if (parsed?.event !== 'start' && parsed?.event !== 'exit') return null;
    if (typeof parsed.timestamp !== 'number') return null;
    if (typeof parsed.active !== 'boolean') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Subscribe to cross-tab view-as start/exit.
 * Returns an unsubscribe function.
 */
export function subscribeViewAsTabSyncEvents(
  onEvent: (payload: ViewAsTabSyncPayload) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  let lastHandledTimestamp = 0;

  const dispatch = (
    payload: ViewAsTabSyncPayload | null,
    fromBroadcastChannel: boolean,
  ) => {
    if (!payload) return;
    if (fromBroadcastChannel && Date.now() < suppressBroadcastEchoUntil) {
      return;
    }
    if (payload.timestamp <= lastHandledTimestamp) {
      return;
    }
    lastHandledTimestamp = payload.timestamp;
    onEvent(payload);
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== VIEW_AS_TAB_SYNC_STORAGE_KEY || !event.newValue) return;
    dispatch(parseViewAsTabSyncPayload(event.newValue), false);
  };

  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    try {
      channel = new BroadcastChannel(VIEW_AS_TAB_SYNC_EVENT_CHANNEL);
      channel.onmessage = (messageEvent) => {
        const data = messageEvent.data;
        if (!data || typeof data !== 'object') return;
        const payload = data as ViewAsTabSyncPayload;
        if (payload.event !== 'start' && payload.event !== 'exit') return;
        if (typeof payload.timestamp !== 'number') return;
        if (typeof payload.active !== 'boolean') return;
        dispatch(payload, true);
      };
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    channel?.close();
  };
}
