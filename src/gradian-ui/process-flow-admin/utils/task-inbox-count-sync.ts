export type TaskInboxAssignedCountSnapshot = {
  count: number;
  error?: boolean;
};

type Listener = (snapshot: TaskInboxAssignedCountSnapshot) => void;
type PollListener = () => void;

const listeners = new Set<Listener>();
const pollListeners = new Set<PollListener>();

function notify(snapshot: TaskInboxAssignedCountSnapshot): void {
  for (const listener of listeners) {
    listener(snapshot);
  }
}

/** Push assigned-to count to sidebar / favicon without another API round-trip. */
export function publishTaskInboxAssignedCount(count: number): void {
  notify({ count, error: false });
}

/** Signal inbox-summary / assigned-to fetch failure for the sidebar error badge. */
export function publishTaskInboxAssignedCountError(): void {
  notify({ count: 0, error: true });
}

export function subscribeToTaskInboxAssignedCount(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Subscribe to scheduled-worker ticks that should refetch assigned-to count
 * (HTTP fallback while Socket.IO is disconnected).
 */
export function subscribeToTaskInboxAssignedCountPoll(listener: PollListener): () => void {
  pollListeners.add(listener);
  return () => {
    pollListeners.delete(listener);
  };
}

/** Notify poll subscribers that assigned-to count should be refetched. */
export function notifyTaskInboxAssignedCountPoll(): void {
  pollListeners.forEach((listener) => {
    try {
      listener();
    } catch (err) {
      if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
        console.warn('[task-inbox-count-sync] Poll listener error:', err);
      }
    }
  });
}

/** @deprecated Use publishTaskInboxAssignedCount(count) instead. */
export function notifyTaskInboxCountUpdated(): void {
  // No-op: refetch-on-notify caused duplicate assigned-to calls alongside inbox-summary.
}
