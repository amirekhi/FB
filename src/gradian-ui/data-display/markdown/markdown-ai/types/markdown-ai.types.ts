import type { WritingStyle } from '@/gradian-ui/communication/professional-writing/types';

/** Opaque Crepe AI instruction encoding for professional-writing mapping. */
export const GRADIAN_PW_INSTRUCTION_PREFIX = '__pw__|';

/** Marker for encodings that include an explicit menu-mode segment. */
export const GRADIAN_PW_MENU_MARKER = 'm';

/** Crepe AI suggestion / Ask-AI menu grain for analytics + badges. */
export type MarkdownAiMenuMode =
  | 'improve'
  | 'grammar'
  | 'shorter'
  | 'longer'
  | 'summarize'
  | 'tone:professional'
  | 'tone:casual'
  | 'tone:extended'
  | 'translate'
  | 'custom';

export type MarkdownAiPromptMapping = {
  userPrompt: string;
  writingStyle: WritingStyle;
  /** Menu-level mode (improve/grammar/…); used for badges + analytics. */
  menuMode: MarkdownAiMenuMode;
  customStyle?: string;
  targetLanguage?: string;
};

export type EncodedProfessionalWritingInstruction =
  | {
      kind: 'style';
      writingStyle: Exclude<WritingStyle, 'custom' | 'translate'>;
      menuMode: MarkdownAiMenuMode;
    }
  | {
      kind: 'custom';
      customStyle: string;
      menuMode: MarkdownAiMenuMode;
    }
  | {
      kind: 'translate';
      targetLanguage: string;
      languageLabel: string;
      menuMode?: 'translate';
    };

export type GradianCrepeAiProviderOptions = {
  /** Override fetch URL (tests). Default: `/api/ai/builder/professional-writing`. */
  endpoint?: string;
};
