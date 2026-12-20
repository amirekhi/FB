import type { Crepe } from '@milkdown/crepe';
import { replaceAll } from '@milkdown/utils';

/** Line-ending + trailing-newline normalization before parse/compare */
export function preprocessMarkdownForDiff(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') return '';
  const normalized = markdown
    .replace(/\r\n/g, '\n')
    .replace(/\u2028|\u2029|\u0085/g, '\n');
  const withoutTrailing = normalized.replace(/\n+$/, '');
  return withoutTrailing.length > 0 ? `${withoutTrailing}\n` : '';
}

/**
 * Round-trip markdown through the same Crepe parser/serializer as the main editor
 * so baseline and current share one document model (avoids false whole-doc diffs).
 */
export function canonicalizeMarkdownWithCrepe(crepe: Crepe, markdown: string): string {
  const preprocessed = preprocessMarkdownForDiff(markdown);
  try {
    crepe.editor.action(replaceAll(preprocessed, true));
    return crepe.getMarkdown();
  } catch {
    return preprocessed;
  }
}

export function prepareMarkdownDiffPair(
  crepe: Crepe,
  baselineMarkdown: string,
  currentMarkdown: string,
): { baseline: string; current: string } {
  return {
    baseline: canonicalizeMarkdownWithCrepe(crepe, baselineMarkdown),
    current: canonicalizeMarkdownWithCrepe(crepe, currentMarkdown),
  };
}
