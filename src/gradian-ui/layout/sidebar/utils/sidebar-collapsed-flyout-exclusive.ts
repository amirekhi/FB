/**
 * Ensures only one collapsed-rail flyout is open across Menu / Bookmarks / Apps.
 * Flyouts claim on open; peers close when another id becomes active.
 */

type ActiveListener = (activeId: string | null) => void;

let activeFlyoutId: string | null = null;
const listeners = new Set<ActiveListener>();

function notify(activeId: string | null) {
  for (const listener of listeners) {
    listener(activeId);
  }
}

export function claimCollapsedFlyout(id: string): void {
  if (activeFlyoutId === id) return;
  activeFlyoutId = id;
  notify(activeFlyoutId);
}

export function releaseCollapsedFlyout(id: string): void {
  if (activeFlyoutId !== id) return;
  activeFlyoutId = null;
  notify(null);
}

export function subscribeCollapsedFlyout(listener: ActiveListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveCollapsedFlyoutId(): string | null {
  return activeFlyoutId;
}
