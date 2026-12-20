'use client';

import { useCallback, useRef, useState } from 'react';
import type { FormSchema } from '../types/form-schema';
import {
  buildEditSchemaUserPrompt,
  parseSchemaFromAiResponse,
} from '../utils/edit-schema-with-ai.util';

const APP_BUILDER_AGENT_ID = 'app-builder';

export function useEditSchemaWithAi() {
  const [responseText, setResponseText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastInstructionsRef = useRef('');

  const clearResponse = useCallback(() => {
    setResponseText('');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const generate = useCallback(async (schema: FormSchema, changeInstructions: string) => {
    const instructions = changeInstructions.trim();
    if (!instructions) {
      setError('Describe what you want to change.');
      return;
    }

    lastInstructionsRef.current = instructions;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setIsLoading(true);
    setError(null);
    setResponseText('');

    try {
      const userPrompt = buildEditSchemaUserPrompt(schema.id, instructions);
      const previousAiResponse = JSON.stringify(schema, null, 2);

      const res = await fetch(`/api/ai/builder/${APP_BUILDER_AGENT_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPrompt,
          previousAiResponse,
          stream: false,
        }),
        signal: abortController.signal,
      });

      const responseMode = res.headers.get('x-response-mode');
      if (responseMode === 'stream' && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let combined = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          combined += decoder.decode(value, { stream: true });
          setResponseText(combined);
        }
        combined += decoder.decode();
        setResponseText(combined);
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const payload = isJson ? await res.json() : { success: false, error: await res.text() };

      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Failed to update schema with AI');
      }

      const text =
        typeof payload.data?.response === 'string'
          ? payload.data.response
          : typeof payload.data?.agentResponse === 'string'
            ? payload.data.agentResponse
            : '';
      setResponseText(text);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError(null);
        setResponseText('');
      } else {
        setError(err instanceof Error ? err.message : 'An error occurred');
        setResponseText('');
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, []);

  const parseResponseForSchema = useCallback(
    (originalSchema: FormSchema) => {
      return parseSchemaFromAiResponse(responseText, originalSchema.id, {
        originalSchema,
        changeInstructions: lastInstructionsRef.current,
      });
    },
    [responseText],
  );

  return {
    responseText,
    isLoading,
    error,
    generate,
    stopGeneration,
    clearResponse,
    clearError,
    parseResponseForSchema,
  };
}
