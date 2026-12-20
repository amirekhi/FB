export type {
  EncodedProfessionalWritingInstruction,
  GradianCrepeAiProviderOptions,
  MarkdownAiMenuMode,
  MarkdownAiPromptMapping,
} from './types/markdown-ai.types';
export {
  GRADIAN_PW_INSTRUCTION_PREFIX,
  GRADIAN_PW_MENU_MARKER,
} from './types/markdown-ai.types';
export {
  encodeProfessionalWritingInstruction,
  inferMenuModeFromWritingStyle,
  mapAiPromptToProfessionalWriting,
} from './utils/map-ai-prompt-to-professional-writing';
export { createGradianCrepeAiProvider } from './utils/create-gradian-crepe-ai-provider';
export { buildProfessionalWritingAiSuggestions } from './utils/build-professional-writing-ai-suggestions';
export type {
  ProfessionalWritingSuggestionsBuilder,
  BuildProfessionalWritingAiSuggestionsOptions,
} from './utils/build-professional-writing-ai-suggestions';
export {
  createCrepeAiFeatureConfig,
  type MarkdownAiFeatureConfig,
  type CreateCrepeAiFeatureConfigOptions,
} from './utils/crepe-ai-feature-config';
export { markdownAiT, MARKDOWN_AI_KEYS } from './utils/markdown-ai-i18n';
export {
  clearMarkdownAiProvenance,
  getMarkdownAiProvenanceEntries,
  getPendingMarkdownAiMode,
  matchMarkdownAiEdit,
  recordMarkdownAiEdit,
  setPendingMarkdownAiMode,
} from './utils/markdown-ai-provenance';
export {
  enrichApprovalItemsWithAiProvenance,
  formatMarkdownAiMenuMode,
} from './utils/enrich-approval-items-with-ai-provenance';
export {
  isMarkdownCrepeAiEnabled,
  useMarkdownCrepeAiEnabled,
} from './hooks/use-markdown-crepe-ai-enabled';
