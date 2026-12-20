/** postMessage type from graph designer tab to opener (parent form). */
export const GRADIAN_GRAPH_DESIGNER_MSG = 'gradian-graph-designer-saved' as const;

/**
 * `localStorage` key for cross-tab sync when `window.opener` is unavailable
 * (e.g. `target="_blank"` with implicit `noopener`).
 */
export const GRADIAN_GRAPH_DESIGNER_STORAGE_KEY = 'gradian-graph-designer-saved-sync' as const;

export type GraphDesignerSavedMessage = {
  type: typeof GRADIAN_GRAPH_DESIGNER_MSG;
  graphId: string;
  referenceFieldId: string;
};

/** Stable key for one embedded graph per reference field on a record (browser session). */
export function embeddedGraphSessionKey(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
): string {
  return `gradian-embedded-graph-editor:${referenceSchemaId}:${referenceInstanceId}:${referenceFieldId}`;
}

export function readEmbeddedGraphIdFromSession(
  referenceSchemaId: string | null | undefined,
  referenceInstanceId: string | null | undefined,
  referenceFieldId: string | null | undefined,
): string | null {
  if (typeof window === 'undefined' || !referenceSchemaId || !referenceInstanceId || !referenceFieldId) {
    return null;
  }
  try {
    const v = sessionStorage.getItem(
      embeddedGraphSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
    );
    const t = v?.trim();
    return t && t.length > 0 ? t : null;
  } catch {
    return null;
  }
}

export function writeEmbeddedGraphIdToSession(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
  graphId: string,
): void {
  try {
    sessionStorage.setItem(
      embeddedGraphSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
      graphId.trim(),
    );
  } catch {
    // ignore
  }
}

/**
 * Notifies the parent form tab after an embedded save: `postMessage` when `opener`
 * exists, and always writes to `localStorage` so listeners in other same-origin tabs
 * receive a `storage` event.
 */
export function notifyParentOfGraphDesignerSave(
  graphId: string,
  referenceFieldId: string,
): void {
  const msg: GraphDesignerSavedMessage = {
    type: GRADIAN_GRAPH_DESIGNER_MSG,
    graphId,
    referenceFieldId,
  };
  if (typeof window === 'undefined') return;
  try {
    if (window.opener && window.opener !== window) {
      window.opener.postMessage(msg, window.location.origin);
    }
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(
      GRADIAN_GRAPH_DESIGNER_STORAGE_KEY,
      JSON.stringify({ ...msg, _ts: Date.now() }),
    );
  } catch {
    // ignore (private mode, quota)
  }
}
