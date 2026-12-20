import { visit } from 'unist-util-visit';
import type { Root, Element } from 'hast';
import { sanitizeInlineStyleString } from './sanitize-inline-style.util';

/**
 * Rehype plugin: filter inline `style` properties to an allowlist of safe CSS.
 * Runs after rehype-sanitize so dangerous tags are already gone.
 */
export function rehypeSanitizeInlineStyles() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (!node.properties || node.properties.style == null) return;

      const raw = node.properties.style;
      const asString =
        typeof raw === 'string'
          ? raw
          : typeof raw === 'object' && !Array.isArray(raw)
            ? Object.entries(raw as Record<string, unknown>)
                .map(([k, v]) => `${k}: ${String(v ?? '')}`)
                .join('; ')
            : Array.isArray(raw)
              ? raw.map(String).join('; ')
              : String(raw);

      const safe = sanitizeInlineStyleString(asString);
      if (safe) {
        node.properties.style = safe;
      } else {
        delete node.properties.style;
      }
    });
  };
}
