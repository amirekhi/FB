import { resolveDirFromFirstWord } from './markdown-direction';

const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote';

/**
 * Apply `dir` on each markdown block from that block’s first word,
 * or force every block when the user overrides direction.
 */
export function applyMarkdownRowDirections(
  root: HTMLElement,
  forcedDir?: 'rtl' | 'ltr' | null,
): void {
  const blocks = root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR);

  for (const block of blocks) {
    if (block.closest('pre, code, .katex, .markdown-infographic-wrap')) {
      continue;
    }

    // Nested <p> inside <li>/<blockquote> owns direction; skip the outer wrapper text mix.
    if (
      !forcedDir &&
      (block.tagName === 'LI' || block.tagName === 'BLOCKQUOTE') &&
      block.querySelector(':scope > p')
    ) {
      continue;
    }

    const text = block.textContent ?? '';
    const dir = forcedDir ?? resolveDirFromFirstWord(text);
    if (block.getAttribute('dir') !== dir) {
      block.setAttribute('dir', dir);
    }
  }
}
