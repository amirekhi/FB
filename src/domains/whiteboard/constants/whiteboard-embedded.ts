/** postMessage type from whiteboard designer tab to opener (parent form). */
export const GRADIAN_WHITEBOARD_DESIGNER_MSG = 'gradian-whiteboard-designer-saved' as const;

/**
 * `localStorage` key for cross-tab sync when `window.opener` is unavailable.
 */
export const GRADIAN_WHITEBOARD_DESIGNER_STORAGE_KEY =
  'gradian-whiteboard-designer-saved-sync' as const;

export type WhiteboardDesignerSavedMessage = {
  type: typeof GRADIAN_WHITEBOARD_DESIGNER_MSG;
  whiteboardId: string;
  referenceFieldId: string;
};

export function embeddedWhiteboardSessionKey(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
): string {
  return `gradian-embedded-whiteboard-editor:${referenceSchemaId}:${referenceInstanceId}:${referenceFieldId}`;
}

export function readEmbeddedWhiteboardIdFromSession(
  referenceSchemaId: string | null | undefined,
  referenceInstanceId: string | null | undefined,
  referenceFieldId: string | null | undefined,
): string | null {
  if (
    typeof window === 'undefined' ||
    !referenceSchemaId ||
    !referenceInstanceId ||
    !referenceFieldId
  ) {
    return null;
  }
  try {
    const v = sessionStorage.getItem(
      embeddedWhiteboardSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
    );
    const t = v?.trim();
    return t && t.length > 0 ? t : null;
  } catch {
    return null;
  }
}

export function writeEmbeddedWhiteboardIdToSession(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
  whiteboardId: string,
): void {
  try {
    sessionStorage.setItem(
      embeddedWhiteboardSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
      whiteboardId.trim(),
    );
  } catch {
    // ignore
  }
}

export function notifyParentOfWhiteboardDesignerSave(
  whiteboardId: string,
  referenceFieldId: string,
): void {
  const msg: WhiteboardDesignerSavedMessage = {
    type: GRADIAN_WHITEBOARD_DESIGNER_MSG,
    whiteboardId,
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
    localStorage.setItem(GRADIAN_WHITEBOARD_DESIGNER_STORAGE_KEY, JSON.stringify(msg));
    localStorage.removeItem(GRADIAN_WHITEBOARD_DESIGNER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export const WHITEBOARDS_SCHEMA_ID = 'whiteboards' as const;
export const HAS_WHITEBOARD_RELATION = 'HAS_WHITEBOARD' as const;
export const DEFAULT_WHITEBOARD_SCENE: {
  elements: unknown[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
} = {
  elements: [],
  appState: {
    viewBackgroundColor: '#ffffff',
    // Excalidraw zoom.value 1 = 100% (max is 30 = 3000%)
    zoom: { value: 1 },
    // Excalidraw library default is 2 (bold); prefer thin strokes.
    currentItemStrokeWidth: 1,
  },
  files: {},
};
