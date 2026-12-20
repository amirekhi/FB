import type { AIPromptContext, AIProvider } from '@milkdown/crepe/feature/ai';
import {
  isAiBuilderStreamResponse,
  readAiBuilderStream,
} from '@/gradian-ui/ai/builder/utils/ai-stream-utils';
import type { GradianCrepeAiProviderOptions } from '../types/markdown-ai.types';
import { mapAiPromptToProfessionalWriting } from './map-ai-prompt-to-professional-writing';
import {
  recordMarkdownAiEdit,
  setPendingMarkdownAiMode,
} from './markdown-ai-provenance';
import { sanitizeMarkdownAiSelectionOutput } from './sanitize-markdown-ai-selection-output';

const DEFAULT_ENDPOINT = '/api/ai/builder/professional-writing';

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

function textToRewrite(context: AIPromptContext): string {
  const selection = String(context.selection || '').trim();
  if (selection) return selection;
  return String(context.document || '').trim();
}

function finalizeOutput(raw: string, selection: string): string {
  if (!selection.trim()) {
    return String(raw || '').replace(/\r\n?/g, '\n').trim();
  }
  return sanitizeMarkdownAiSelectionOutput(raw, selection);
}

/**
 * Crepe AI provider backed by Gradanian professional-writing streaming BFF.
 *
 * Selection-scoped edits are buffered then sanitized before yield so Milkdown
 * does not apply multi-line streaming inserts that rewrite neighboring blocks.
 */
export function createGradianCrepeAiProvider(
  options?: GradianCrepeAiProviderOptions,
): AIProvider {
  const endpoint = options?.endpoint?.trim() || DEFAULT_ENDPOINT;

  return async function* gradianCrepeAiProvider(
    context: AIPromptContext,
    signal: AbortSignal,
  ): AsyncGenerator<string, void, unknown> {
    const mapped = mapAiPromptToProfessionalWriting(context);
    if (!mapped.userPrompt.trim()) {
      throw new Error('Select text or add content before asking AI');
    }

    const oldText = textToRewrite(context);
    const selectionScoped = Boolean(String(context.selection || '').trim());
    setPendingMarkdownAiMode(mapped.menuMode);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userPrompt: mapped.userPrompt,
        body: {
          writingStyle: mapped.writingStyle,
          markdownAiMode: mapped.menuMode,
          ...(mapped.writingStyle === 'custom' && mapped.customStyle?.trim()
            ? { customStyle: mapped.customStyle.trim() }
            : {}),
        },
        stream: true,
      }),
      signal,
    });

    if (!response.ok) {
      setPendingMarkdownAiMode(null);
      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson ? await response.json().catch(() => null) : null;
      const textFallback = isJson ? '' : await response.text().catch(() => '');
      throw new Error(
        payload?.error || textFallback || 'Failed to run markdown AI',
      );
    }

    const collected: string[] = [];

    const finishSuccess = (rawText: string) => {
      const newText = finalizeOutput(rawText, selectionScoped ? oldText : '');
      if (newText) {
        recordMarkdownAiEdit({
          menuMode: mapped.menuMode,
          oldText,
          newText,
        });
      }
      // Keep pending mode for Crepe diff-actions badge until accept/reject clears it.
      setPendingMarkdownAiMode(mapped.menuMode);
      return newText;
    };

    const finishAbortOrError = () => {
      setPendingMarkdownAiMode(null);
    };

    if (isAiBuilderStreamResponse(response) && response.body) {
      const contentType = response.headers.get('Content-Type') || '';
      const queue: string[] = [];
      let resolveWait: (() => void) | null = null;
      let done = false;
      let streamError: unknown = null;

      const wake = () => {
        resolveWait?.();
        resolveWait = null;
      };

      const streamPromise = readAiBuilderStream(
        response.body,
        contentType,
        (delta) => {
          if (delta) {
            queue.push(delta);
            wake();
          }
        },
        { signal },
      )
        .then(() => {
          done = true;
          wake();
        })
        .catch((error) => {
          streamError = error;
          done = true;
          wake();
        });

      try {
        while (!done || queue.length > 0) {
          if (signal.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          if (queue.length === 0) {
            await new Promise<void>((resolve) => {
              resolveWait = resolve;
            });
            continue;
          }
          const chunk = queue.shift();
          if (!chunk) continue;
          collected.push(chunk);
          // Selection edits: buffer only — sanitize once at the end.
          if (!selectionScoped) {
            yield chunk;
          }
        }
        await streamPromise;
        if (streamError) {
          if (isAbortError(streamError)) {
            finishAbortOrError();
            return;
          }
          finishAbortOrError();
          throw streamError;
        }
        if (selectionScoped) {
          const cleaned = finishSuccess(collected.join(''));
          if (cleaned) yield cleaned;
        } else {
          finishSuccess(collected.join(''));
        }
      } catch (error) {
        if (isAbortError(error)) {
          finishAbortOrError();
          return;
        }
        finishAbortOrError();
        throw error;
      }
      return;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      finishAbortOrError();
      throw new Error('Unexpected AI response format');
    }
    const data = await response.json();
    if (data.success && data.flagged) {
      finishAbortOrError();
      throw new Error('Response blocked by moderation');
    }
    if (!data.success) {
      finishAbortOrError();
      throw new Error(data.error || 'Failed to run markdown AI');
    }
    const text = String(data.data?.response || '').trim();
    if (text) {
      collected.push(text);
      const cleaned = finishSuccess(text);
      if (cleaned) yield cleaned;
    } else {
      finishAbortOrError();
    }
  };
}
