import type { AIPromptContext } from '@milkdown/crepe/feature/ai';
import { SUPPORTED_LANGUAGES } from '@/gradian-ui/communication/professional-writing/types';
import type {
  EncodedProfessionalWritingInstruction,
  MarkdownAiMenuMode,
  MarkdownAiPromptMapping,
} from '../types/markdown-ai.types';
import {
  GRADIAN_PW_INSTRUCTION_PREFIX,
  GRADIAN_PW_MENU_MARKER,
} from '../types/markdown-ai.types';
import { selectionScopedRewritePrefix } from './sanitize-markdown-ai-selection-output';

export function encodeProfessionalWritingInstruction(
  encoded: EncodedProfessionalWritingInstruction,
): string {
  switch (encoded.kind) {
    case 'style':
      return `${GRADIAN_PW_INSTRUCTION_PREFIX}${GRADIAN_PW_MENU_MARKER}|${encoded.menuMode}|${encoded.writingStyle}|`;
    case 'custom':
      return `${GRADIAN_PW_INSTRUCTION_PREFIX}${GRADIAN_PW_MENU_MARKER}|${encoded.menuMode}|custom|${encoded.customStyle}`;
    case 'translate':
      return `${GRADIAN_PW_INSTRUCTION_PREFIX}${GRADIAN_PW_MENU_MARKER}|translate|translate|${encoded.targetLanguage}|${encoded.languageLabel}`;
    default: {
      const _exhaustive: never = encoded;
      return _exhaustive;
    }
  }
}

function textToRewrite(context: AIPromptContext): string {
  const selection = String(context.selection || '').trim();
  if (selection) return selection;
  return String(context.document || '').trim();
}

function withSelectionScope(text: string, hasSelection: boolean): string {
  if (!hasSelection || !text.trim()) return text;
  return `${selectionScopedRewritePrefix()}${text}`;
}

/** Infer menu mode from legacy encodings that only carried writingStyle. */
export function inferMenuModeFromWritingStyle(
  writingStyle: string,
): MarkdownAiMenuMode {
  switch (writingStyle) {
    case 'translate':
      return 'translate';
    case 'summarizer':
      return 'summarize';
    case 'professional':
      return 'improve';
    case 'casual':
      return 'tone:casual';
    case 'extended':
      return 'tone:extended';
    case 'custom':
      return 'custom';
    default:
      return 'custom';
  }
}

function mapStyleToken(
  writingStyle: string,
  parts: string[],
  text: string,
  menuMode: MarkdownAiMenuMode,
): MarkdownAiPromptMapping | null {
  if (writingStyle === 'translate') {
    const targetLanguage = (parts[0] || '').trim();
    const languageLabel =
      (parts[1] || '').trim() ||
      SUPPORTED_LANGUAGES.find((l) => l.code === targetLanguage)?.label ||
      targetLanguage;
    const userPrompt =
      targetLanguage && text
        ? `Target language: ${languageLabel} (${targetLanguage})\n\n${text}`
        : text;
    return {
      userPrompt,
      writingStyle: 'translate',
      menuMode: 'translate',
      targetLanguage: targetLanguage || undefined,
    };
  }

  if (writingStyle === 'custom') {
    const customStyle = parts.join('|').trim();
    return {
      userPrompt: customStyle
        ? `Custom Style Instructions:\n${customStyle}\n\nText to enhance:\n${text}`
        : text,
      writingStyle: 'custom',
      menuMode,
      customStyle: customStyle || undefined,
    };
  }

  if (
    writingStyle === 'professional' ||
    writingStyle === 'casual' ||
    writingStyle === 'extended' ||
    writingStyle === 'summarizer' ||
    writingStyle === 'title-generator' ||
    writingStyle === 'solution-advisor'
  ) {
    return { userPrompt: text, writingStyle, menuMode };
  }

  return null;
}

/**
 * Map Crepe AI prompt context → professional-writing invoke fields.
 */
export function mapAiPromptToProfessionalWriting(
  context: AIPromptContext,
): MarkdownAiPromptMapping {
  const hasSelection = Boolean(String(context.selection || '').trim());
  const text = textToRewrite(context);
  const instruction = String(context.instruction || '').trim();

  if (instruction.startsWith(GRADIAN_PW_INSTRUCTION_PREFIX)) {
    const rest = instruction.slice(GRADIAN_PW_INSTRUCTION_PREFIX.length);
    const tokens = rest.split('|');
    const first = tokens[0]?.trim() || '';

    // New form: __pw__|m|<menuMode>|<writingStyle>|…
    if (first === GRADIAN_PW_MENU_MARKER) {
      const menuMode = (tokens[1]?.trim() || 'custom') as MarkdownAiMenuMode;
      const writingStyle = tokens[2]?.trim() || 'custom';
      const parts = tokens.slice(3);
      const mapped = mapStyleToken(writingStyle, parts, text, menuMode);
      if (mapped) {
        return {
          ...mapped,
          userPrompt: withSelectionScope(mapped.userPrompt, hasSelection),
        };
      }
    } else {
      // Legacy: __pw__|<writingStyle>|…
      const writingStyle = first || 'custom';
      const parts = tokens.slice(1);
      const menuMode = inferMenuModeFromWritingStyle(writingStyle);
      const mapped = mapStyleToken(writingStyle, parts, text, menuMode);
      if (mapped) {
        if (writingStyle === 'custom' && !mapped.customStyle) {
          return {
            ...mapped,
            customStyle: instruction,
            userPrompt: withSelectionScope(
              `Custom Style Instructions:\n${instruction}\n\nText to enhance:\n${text}`,
              hasSelection,
            ),
          };
        }
        return {
          ...mapped,
          userPrompt: withSelectionScope(mapped.userPrompt, hasSelection),
        };
      }
    }
  }

  // Free-form Ask AI / unknown prompts → custom style
  return {
    userPrompt: withSelectionScope(
      instruction
        ? `Custom Style Instructions:\n${instruction}\n\nText to enhance:\n${text}`
        : text,
      hasSelection,
    ),
    writingStyle: 'custom',
    menuMode: 'custom',
    customStyle: instruction || undefined,
  };
}
