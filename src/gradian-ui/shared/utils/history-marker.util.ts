/** Browser history markers used for overlay back-button handling. */
export const DIALOG_OPEN_HISTORY_KEY = 'dialogOpen';
export const GRADIAN_DIALOG_HISTORY_KEY = '__gradianDialog';

type HistoryState = Record<string, unknown>;

type OverlayBackEntry = {
  id: string;
  markerKey: string;
  onClose: () => void;
  /** True when this entry owns a history.pushState we must sync on dismiss. */
  pushed: boolean;
};

const overlayBackStack: OverlayBackEntry[] = [];
let overlayBackSeq = 0;
let overlayPopstateBound = false;

function normalizeHistoryUrl(url: string): string {
  if (typeof window === 'undefined') return url;
  try {
    const parsed = new URL(url, window.location.origin);
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

function getHistoryState(): HistoryState {
  if (typeof window === 'undefined') return {};
  return (window.history.state ?? {}) as HistoryState;
}

/** True when the current history entry already has an overlay back marker. */
export function hasOverlayHistoryMarker(state: HistoryState = getHistoryState()): boolean {
  return Boolean(state[DIALOG_OPEN_HISTORY_KEY] || state[GRADIAN_DIALOG_HISTORY_KEY]);
}

/**
 * Push a history marker for overlay back handling.
 * Skips push when the current entry already carries an overlay marker (same URL)
 * so the back list does not fill with duplicate page titles.
 *
 * Prefer {@link registerOverlayBackLayer} for Modal/Drawer LIFO stacking.
 */
export function pushOverlayHistoryMarker(
  marker: HistoryState,
  url: string = typeof window !== 'undefined' ? window.location.href : '',
): boolean {
  if (typeof window === 'undefined') return false;

  const currentState = getHistoryState();
  if (hasOverlayHistoryMarker(currentState)) {
    return false;
  }

  const targetPath = normalizeHistoryUrl(url);
  const currentPath = normalizeHistoryUrl(window.location.href);
  if (targetPath !== currentPath) {
    return false;
  }

  try {
    window.history.pushState({ ...currentState, ...marker }, '', url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Programmatic `history.back()` (overlay cleanup) fires `popstate` but must not
 * be treated as the user pressing Back — otherwise nested confirms close instantly.
 */
let suppressOverlayPopstateCloseCount = 0;
let suppressOverlayPopstateClearTimer: ReturnType<typeof setTimeout> | null = null;

export function isOverlayPopstateCloseSuppressed(): boolean {
  return suppressOverlayPopstateCloseCount > 0;
}

function bumpOverlayPopstateSuppress(): void {
  suppressOverlayPopstateCloseCount += 1;
  if (suppressOverlayPopstateClearTimer != null) {
    clearTimeout(suppressOverlayPopstateClearTimer);
  }
  // popstate can fire synchronously or on the next task — keep suppress long enough.
  suppressOverlayPopstateClearTimer = setTimeout(() => {
    suppressOverlayPopstateCloseCount = Math.max(0, suppressOverlayPopstateCloseCount - 1);
    suppressOverlayPopstateClearTimer = null;
  }, 150);
}

/** Pop the overlay marker entry when the user closed the overlay without pressing back. */
export function popOverlayHistoryMarker(markerKey: string): void {
  if (typeof window === 'undefined') return;

  const state = getHistoryState();
  if (!state[markerKey]) return;

  try {
    bumpOverlayPopstateSuppress();
    window.history.back();
  } catch {
    suppressOverlayPopstateCloseCount = Math.max(0, suppressOverlayPopstateCloseCount - 1);
  }
}

function handleOverlayBackPopstate(): void {
  if (isOverlayPopstateCloseSuppressed()) return;
  const top = overlayBackStack[overlayBackStack.length - 1];
  if (!top) return;

  // User Back already moved history; drop the stack entry and close that layer only.
  overlayBackStack.pop();
  top.pushed = false;
  try {
    top.onClose();
  } catch {
    // ignore close errors so the stack stays consistent
  }
}

function ensureOverlayBackPopstateListener(): void {
  if (typeof window === 'undefined' || overlayPopstateBound) return;
  overlayPopstateBound = true;
  window.addEventListener('popstate', handleOverlayBackPopstate);
}

/**
 * Register a Modal/Drawer (or similar) so mobile/browser Back closes it in LIFO order.
 * Each registration pushes its own history entry (same URL) so nested overlays
 * (e.g. prompt preview over AiAgentDialog) close one at a time.
 *
 * @returns unregister — call when the overlay closes via UI (not via Back).
 */
export function registerOverlayBackLayer(
  markerKey: string,
  onClose: () => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  ensureOverlayBackPopstateListener();

  const id = `overlay-back-${++overlayBackSeq}`;
  let pushed = false;
  try {
    const currentState = getHistoryState();
    window.history.pushState(
      {
        ...currentState,
        [markerKey]: true,
        __gradianOverlayBackId: id,
      },
      '',
      window.location.href,
    );
    pushed = true;
  } catch {
    pushed = false;
  }

  const entry: OverlayBackEntry = {
    id,
    markerKey,
    onClose,
    pushed,
  };
  overlayBackStack.push(entry);

  return () => {
    const idx = overlayBackStack.findIndex((item) => item.id === id);
    if (idx === -1) return;

    const wasTop = idx === overlayBackStack.length - 1;
    const [removed] = overlayBackStack.splice(idx, 1);

    // Closed via UI (not Back). Sync history only when this layer still owns the top entry.
    if (removed?.pushed && wasTop) {
      popOverlayHistoryMarker(markerKey);
    }
  };
}

/** Test helper — current overlay back stack depth. */
export function getOverlayBackStackSizeForTests(): number {
  return overlayBackStack.length;
}

/** Test helper — clear stack without touching history. */
export function resetOverlayBackStackForTests(): void {
  overlayBackStack.length = 0;
}
