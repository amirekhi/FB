let patched = false;

/**
 * Mermaid encodes edge path metadata with `btoa(JSON.stringify(points))`.
 * When labels contain Persian/Unicode, JSON.stringify emits non-Latin1 characters and
 * the browser `btoa` API throws. Patch once so Mermaid can render i18n diagrams.
 */
export function ensureUnicodeSafeBtoa(): void {
  if (patched || typeof globalThis.btoa !== 'function') {
    return;
  }

  const nativeBtoa = globalThis.btoa.bind(globalThis);
  const safeBtoa = (data: string): string => {
    try {
      return nativeBtoa(data);
    } catch {
      const bytes = new TextEncoder().encode(data);
      const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
      return nativeBtoa(binary);
    }
  };

  globalThis.btoa = safeBtoa;
  if (typeof window !== 'undefined') {
    window.btoa = safeBtoa;
  }

  patched = true;
}
