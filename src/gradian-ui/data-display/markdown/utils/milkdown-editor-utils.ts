import type { Crepe } from '@milkdown/crepe';

/**
 * Milkdown's listener debounces markdown serialization by 200ms. Delay teardown so
 * in-flight serialization (paragraph nodes inside tables need editorViewCtx) can finish.
 */
export const MILKDOWN_DESTROY_DELAY_MS = 250;

type CrepeAiSessionSlice = {
  abortController: AbortController | null;
  diffOwnedByAI?: boolean;
};

/**
 * Read Crepe AI session by context **name** (not Slice symbol) so Turbopack
 * duplicate-module graphs cannot throw "Context aiSession not found".
 */
export function getCrepeAiSession(
  crepe: Crepe | null | undefined,
): CrepeAiSessionSlice | null {
  if (!crepe) return null;
  try {
    return crepe.editor.action((ctx) => {
      try {
        if (!ctx.isInjected('aiSession')) return null;
        return ctx.get('aiSession') as CrepeAiSessionSlice;
      } catch {
        return null;
      }
    });
  } catch {
    return null;
  }
}

export function crepeHasActiveAiStream(crepe: Crepe | null | undefined): boolean {
  return Boolean(getCrepeAiSession(crepe)?.abortController);
}

/** Destroy Crepe without surfacing Milkdown context errors during teardown. */
export async function safeDestroyCrepe(
  crepe: Crepe | null | undefined,
): Promise<void> {
  if (!crepe) return;
  try {
    await crepe.destroy();
  } catch {
    // Teardown can race with AI/diff plugins reading aiSession after removal.
  }
}

/** Read Crepe markdown without throwing when the editor view is torn down. */
export function safeGetCrepeMarkdown(
  crepe: Crepe | null | undefined,
  fallback = '',
): string {
  if (!crepe) return fallback;
  try {
    const markdown = crepe.getMarkdown();
    return typeof markdown === 'string' ? markdown : fallback;
  } catch {
    return fallback;
  }
}
