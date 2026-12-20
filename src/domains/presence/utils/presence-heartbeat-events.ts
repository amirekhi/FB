/** Lightweight pub/sub so pages (e.g. online-users) can force an immediate presence ping. */
type HeartbeatListener = () => void | Promise<void>;
const listeners = new Set<HeartbeatListener>();

/** Fired after a heartbeat POST succeeds — count badges can apply the embedded count. */
type HeartbeatSuccessListener = (count?: number) => void;
const successListeners = new Set<HeartbeatSuccessListener>();

export function subscribePresenceHeartbeat(listener: HeartbeatListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function subscribePresenceHeartbeatSuccess(
  listener: HeartbeatSuccessListener,
): () => void {
  successListeners.add(listener);
  return () => successListeners.delete(listener);
}

export function notifyPresenceHeartbeatSuccess(count?: number): void {
  for (const listener of successListeners) {
    listener(count);
  }
}

export async function requestPresenceHeartbeat(): Promise<void> {
  await Promise.all(Array.from(listeners).map((listener) => Promise.resolve(listener())));
}
