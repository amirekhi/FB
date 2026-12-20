'use client';

import { useCallback, useRef, useState } from 'react';
import {
  createAiStreamDeltaBatcher,
  isAiBuilderStreamResponse,
  readAiBuilderStream,
} from '@/gradian-ui/ai/builder/utils/ai-stream-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  applyKeyValueAiResult,
  extractYamlFromAiResponse,
  parseKeyValueAiYaml,
  type ApplyKeyValueAiResultOptions,
  type KeyValueAiParsedYaml,
  type KeyValueAiRow,
} from '../utils/key-value-ai-yaml.util';

export const KEY_VALUE_AI_AGENT_ID = 'key-value-checklist-generator';

export type KeyValueAiContextPayload = {
  checklistDefinitions?: unknown[];
  relatedSchemaSummary?: unknown;
  currentRows?: unknown[];
  availableComponents?: Array<{ value: string; label: string }>;
  referenceEntityId?: string;
  targetSchema?: string;
};

export type KeyValueAiErrorKey =
  | typeof TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_DESCRIBE
  | typeof TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED
  | typeof TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_EMPTY_RESPONSE
  | typeof TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_INVALID_YAML;

export function useKeyValueAi() {
  const [responseText, setResponseText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<KeyValueAiErrorKey | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const clearResponse = useCallback(() => {
    setResponseText('');
  }, []);

  const clearError = useCallback(() => {
    setErrorKey(null);
    setErrorMessage(null);
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const generate = useCallback(
    async (userDescription: string, context: KeyValueAiContextPayload) => {
      const description = userDescription.trim();
      if (!description) {
        setErrorKey(TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_DESCRIBE);
        setErrorMessage(null);
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      setIsLoading(true);
      clearError();
      setResponseText('');

      const userPrompt = [
        'Generate a Markdown response with a single ```yaml fence containing combined `structure` and `data` for a KeyValue / checklist field.',
        '',
        'User request:',
        description,
        '',
        'Context JSON (checklist definitions, related schema, current rows, component types):',
        JSON.stringify(context, null, 2),
      ].join('\n');

      try {
        const response = await fetch(`/api/ai/builder/${KEY_VALUE_AI_AGENT_ID}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userPrompt,
            body: {
              userPrompt: description,
              keyValueContext: context,
            },
            stream: true,
            skipFollowUp: true,
            source: 'key-value-input-ai',
          }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const contentType = response.headers.get('content-type') || '';
          const isJson = contentType.includes('application/json');
          const payload = isJson ? await response.json().catch(() => null) : null;
          const textFallback = isJson ? '' : await response.text().catch(() => '');
          throw new Error(payload?.error || textFallback || TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED);
        }

        if (isAiBuilderStreamResponse(response) && response.body) {
          const contentType = response.headers.get('Content-Type') || '';
          const isPlainStream = !contentType.includes('text/event-stream');
          let accumulated = '';

          if (isPlainStream) {
            const streamResult = await readAiBuilderStream(response.body, contentType, (delta) => {
              accumulated += delta;
              setResponseText(accumulated);
            });
            accumulated = streamResult.text;
          } else {
            const batcher = createAiStreamDeltaBatcher((text) => {
              accumulated = text;
              setResponseText(text);
            });
            const streamResult = await readAiBuilderStream(response.body, contentType, (delta) =>
              batcher.push(delta),
            );
            accumulated = batcher.finish() || streamResult.text;
          }

          setResponseText(accumulated);
          return;
        }

        const contentType = response.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');
        const data = isJson ? await response.json() : { success: false, error: await response.text() };

        if (!data.success) {
          throw new Error(data.error || TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED);
        }

        const text = String(data.data?.response || '').trim();
        setResponseText(text);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          clearError();
          setResponseText('');
        } else if (err instanceof Error && err.message === TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED) {
          setErrorKey(TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED);
          setErrorMessage(null);
          setResponseText('');
        } else {
          setErrorKey(null);
          setErrorMessage(err instanceof Error ? err.message : TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_FAILED);
          setResponseText('');
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [clearError],
  );

  const parseResponse = useCallback(():
    | { ok: true; parsed: KeyValueAiParsedYaml; yaml: string }
    | { ok: false; errorKey: KeyValueAiErrorKey } => {
    const yamlText = extractYamlFromAiResponse(responseText);
    if (!yamlText.trim()) {
      return { ok: false, errorKey: TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_EMPTY_RESPONSE };
    }
    try {
      const parsed = parseKeyValueAiYaml(responseText);
      if (parsed.structure.length === 0 && Object.keys(parsed.data).length === 0) {
        return { ok: false, errorKey: TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_EMPTY_RESPONSE };
      }
      return { ok: true, parsed, yaml: yamlText };
    } catch {
      return { ok: false, errorKey: TRANSLATION_KEYS.KEY_VALUE_AI_ERROR_INVALID_YAML };
    }
  }, [responseText]);

  const applyToRows = useCallback(
    (
      existingRows: KeyValueAiRow[],
      options?: ApplyKeyValueAiResultOptions,
    ):
      | { ok: true; rows: KeyValueAiRow[] }
      | { ok: false; errorKey: KeyValueAiErrorKey } => {
      const result = parseResponse();
      if (!result.ok) return result;
      return {
        ok: true,
        rows: applyKeyValueAiResult(existingRows, result.parsed, options),
      };
    },
    [parseResponse],
  );

  return {
    responseText,
    isLoading,
    errorKey,
    errorMessage,
    generate,
    stopGeneration,
    clearResponse,
    clearError,
    parseResponse,
    applyToRows,
  };
}
