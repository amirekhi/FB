import { unified } from 'unified';
import remarkParse from 'remark-parse';

/**
 * Extract all text from a node recursively (handles text, links, code, etc.)
 */
export function extractTextFromNode(node: any): string {
  if (node.type === 'text') {
    return node.value || '';
  }

  if (node.children && Array.isArray(node.children)) {
    return node.children.map(extractTextFromNode).join('');
  }

  return '';
}

/**
 * Extract headings from markdown content using remark parser
 * @param content - Markdown content string
 * @param levels - Array of heading levels to extract (e.g., [1, 2] for h1 and h2)
 * @returns Array of heading objects with id, text, and level
 */
export async function extractHeadings(
  content: string,
  levels: number[] = [2]
): Promise<Array<{ id: string; text: string; level: number }>> {
  if (!content || typeof content !== 'string') {
    console.error('❌ extractHeadings: content is empty or not a string');
    return [];
  }

  try {
    const tree = unified().use(remarkParse).parse(content);

    const headings: Array<{ id: string; text: string; level: number }> = [];
    const usedIds = new Map<string, number>();
    let fallbackIndex = 0;

    function walk(node: any) {
      if (node.type === 'heading' && levels.includes(node.depth)) {
        const text = extractTextFromNode(node);

        if (text) {
          let id = generateHeadingId(text);
          if (!id) {
            id = `heading-${fallbackIndex}`;
          }
          fallbackIndex += 1;

          // Ensure uniqueness (github-slugger style -1, -2, ...)
          const seen = usedIds.get(id) ?? 0;
          usedIds.set(id, seen + 1);
          if (seen > 0) {
            id = `${id}-${seen}`;
          }

          headings.push({
            id,
            text,
            level: node.depth,
          });
        }
      }

      if (node.children) {
        node.children.forEach((child: any) => walk(child));
      }
    }

    walk(tree);

    return headings;
  } catch (error) {
    console.error('❌ Error parsing markdown:', error);
    return [];
  }
}

/**
 * Generate heading ID from text.
 * Unicode-aware (Persian/CJK) — never use ASCII-only `\w`, which emptied FA titles
 * and caused `querySelector('#')` crashes downstream.
 */
export function generateHeadingId(text: string): string {
  if (!text || typeof text !== 'string') return '';

  return text
    .trim()
    .toLowerCase()
    // Keep letters/numbers from any language; drop other punctuation
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}
