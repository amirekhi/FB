/**
 * Crepe AI feature config — Gradanian professional-writing provider.
 * @see https://milkdown.dev/docs/api/crepe#ai-feature
 */
import type { AIFeatureConfig } from '@milkdown/crepe/feature/ai';
import { toast } from '@/components/ui/sonner';
import { buildProfessionalWritingAiSuggestions } from './build-professional-writing-ai-suggestions';
import { createGradianCrepeAiProvider } from './create-gradian-crepe-ai-provider';
import { MARKDOWN_AI_KEYS, markdownAiT } from './markdown-ai-i18n';

export type MarkdownAiFeatureConfig = AIFeatureConfig;

export type CreateCrepeAiFeatureConfigOptions = {
  language?: string;
};

export function createCrepeAiFeatureConfig(
  overrides?: AIFeatureConfig,
  options?: CreateCrepeAiFeatureConfigOptions,
): AIFeatureConfig {
  const language = options?.language;
  const t = (key: string) => markdownAiT(key, language);
  const provider = overrides?.provider ?? createGradianCrepeAiProvider();

  return {
    ...overrides,
    provider,
    diffReviewOnEnd: overrides?.diffReviewOnEnd ?? true,
    diff: {
      acceptLabel: t(MARKDOWN_AI_KEYS.accept),
      rejectLabel: t(MARKDOWN_AI_KEYS.reject),
      ...overrides?.diff,
    },
    streaming: {
      throttleMs: 150,
      ...overrides?.streaming,
    },
    instructionPlaceholder:
      overrides?.instructionPlaceholder ?? t(MARKDOWN_AI_KEYS.instructionPlaceholder),
    suggestionsHeaderLabel:
      overrides?.suggestionsHeaderLabel ?? t(MARKDOWN_AI_KEYS.suggestionsHeader),
    sendAsPromptHeaderLabel:
      overrides?.sendAsPromptHeaderLabel ?? t(MARKDOWN_AI_KEYS.sendAsPromptHeader),
    sendAsPromptLabel:
      overrides?.sendAsPromptLabel ?? t(MARKDOWN_AI_KEYS.sendAsPromptLabel),
    submitButtonLabel: overrides?.submitButtonLabel ?? t(MARKDOWN_AI_KEYS.submit),
    listboxLabel: overrides?.listboxLabel ?? t(MARKDOWN_AI_KEYS.listbox),
    streamingIndicator: {
      fallbackLabel: t(MARKDOWN_AI_KEYS.generating),
      cancelHint: t(MARKDOWN_AI_KEYS.cancelHint),
      ...overrides?.streamingIndicator,
    },
    diffActions: {
      retryLabel: t(MARKDOWN_AI_KEYS.retry),
      rejectAllLabel: t(MARKDOWN_AI_KEYS.rejectAll),
      acceptAllLabel: t(MARKDOWN_AI_KEYS.acceptAll),
      ...overrides?.diffActions,
    },
    onError:
      overrides?.onError ??
      ((error) => {
        toast.error(error?.message || t(MARKDOWN_AI_KEYS.failed));
      }),
    buildAISuggestions: (builder) => {
      buildProfessionalWritingAiSuggestions(builder, { language });
      overrides?.buildAISuggestions?.(builder);
    },
  };
}
