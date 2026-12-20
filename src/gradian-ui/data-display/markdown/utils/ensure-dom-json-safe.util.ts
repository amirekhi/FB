let patched = false;

/**
 * Mermaid block-beta layout eagerly runs `JSON.stringify(root)` for a debug log
 * even when `logLevel` is `fatal`. Block sizes retain measured DOM nodes; in React
 * apps those nodes carry circular `__reactFiber$…` / `__reactProps$…` properties,
 * so stringify throws (`Converting circular structure to JSON`).
 *
 * Native DOM nodes serialize to `{}`; React-augmented nodes do not. Patch once so
 * Mermaid can render block diagrams in the Next.js viewer.
 *
 * @see https://github.com/mermaid-js/mermaid/issues/5530
 * @see https://github.com/mermaid-js/mermaid/pull/8063 (upstream fix, not yet released on 11.16.0)
 */
export function ensureDomJsonSafeForMermaid(): void {
  if (patched || typeof Element === 'undefined') {
    return;
  }

  const proto = Element.prototype as Element & { toJSON?: () => unknown };
  if (typeof proto.toJSON === 'function') {
    patched = true;
    return;
  }

  Object.defineProperty(Element.prototype, 'toJSON', {
    value: function toJSON() {
      return {};
    },
    configurable: true,
    writable: true,
  });

  patched = true;
}
