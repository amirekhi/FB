/** postMessage type from OPC designer tab to opener (parent form). */
export const GRADIAN_OPC_DESIGNER_MSG = 'gradian-opc-designer-saved' as const;

/**
 * `localStorage` key for cross-tab sync when `window.opener` is unavailable.
 */
export const GRADIAN_OPC_DESIGNER_STORAGE_KEY = 'gradian-opc-designer-saved-sync' as const;

export type OpcDesignerSavedMessage = {
  type: typeof GRADIAN_OPC_DESIGNER_MSG;
  opcId: string;
  referenceFieldId: string;
};

export function embeddedOpcSessionKey(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
): string {
  return `gradian-embedded-opc-editor:${referenceSchemaId}:${referenceInstanceId}:${referenceFieldId}`;
}

export function readEmbeddedOpcIdFromSession(
  referenceSchemaId: string | null | undefined,
  referenceInstanceId: string | null | undefined,
  referenceFieldId: string | null | undefined,
): string | null {
  if (typeof window === 'undefined' || !referenceSchemaId || !referenceInstanceId || !referenceFieldId) {
    return null;
  }
  try {
    const v = sessionStorage.getItem(
      embeddedOpcSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
    );
    const t = v?.trim();
    return t && t.length > 0 ? t : null;
  } catch {
    return null;
  }
}

export function writeEmbeddedOpcIdToSession(
  referenceSchemaId: string,
  referenceInstanceId: string,
  referenceFieldId: string,
  opcId: string,
): void {
  try {
    sessionStorage.setItem(
      embeddedOpcSessionKey(referenceSchemaId, referenceInstanceId, referenceFieldId),
      opcId.trim(),
    );
  } catch {
    // ignore
  }
}

export function notifyParentOfOpcDesignerSave(opcId: string, referenceFieldId: string): void {
  const msg: OpcDesignerSavedMessage = {
    type: GRADIAN_OPC_DESIGNER_MSG,
    opcId,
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
      GRADIAN_OPC_DESIGNER_STORAGE_KEY,
      JSON.stringify({ ...msg, _ts: Date.now() }),
    );
  } catch {
    // ignore
  }
}
