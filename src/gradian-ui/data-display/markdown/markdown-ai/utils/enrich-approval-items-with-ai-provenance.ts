import type { MarkdownAiMenuMode } from '../types/markdown-ai.types';
import type { MarkdownDiffApprovalItem } from '../../types/markdown-git-json-patch';
import { matchMarkdownAiEdit } from './markdown-ai-provenance';

/** Human-readable label for menu mode (English; UI can i18n later). */
export function formatMarkdownAiMenuMode(mode: MarkdownAiMenuMode | string): string {
  switch (mode) {
    case 'improve':
      return 'Improve writing';
    case 'grammar':
      return 'Fix grammar';
    case 'shorter':
      return 'Make shorter';
    case 'longer':
      return 'Make longer';
    case 'summarize':
      return 'Summarize';
    case 'tone:professional':
      return 'Tone: Professional';
    case 'tone:casual':
      return 'Tone: Casual';
    case 'tone:extended':
      return 'Tone: Extended';
    case 'translate':
      return 'Translate';
    case 'custom':
      return 'Custom';
    default:
      return String(mode);
  }
}

/** Tag Diff Review approval items with AI provenance when texts match. */
export function enrichApprovalItemsWithAiProvenance(
  items: MarkdownDiffApprovalItem[],
): MarkdownDiffApprovalItem[] {
  return items.map((item) => {
    const match = matchMarkdownAiEdit({
      oldText: item.oldText,
      newText: item.newText,
    });
    if (!match) return item;
    return {
      ...item,
      source: 'ai',
      aiMode: match.menuMode,
    };
  });
}
