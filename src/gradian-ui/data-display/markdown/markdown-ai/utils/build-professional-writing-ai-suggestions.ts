import type {
  AISuggestionItem,
  AISuggestionsBuilder,
  AISubmenuBuilder,
  AISubmenuDef,
} from '@milkdown/crepe/feature/ai';
import { SUPPORTED_LANGUAGES } from '@/gradian-ui/communication/professional-writing/types';
import { encodeProfessionalWritingInstruction } from './map-ai-prompt-to-professional-writing';
import { MARKDOWN_AI_KEYS, markdownAiT } from './markdown-ai-i18n';

/**
 * Structural subset of Crepe's AISuggestionsBuilder used by suggestion setup.
 * Prefer this over the class type in tests — the class declares `#private`.
 */
export type ProfessionalWritingSuggestionsBuilder = {
  clear: () => ProfessionalWritingSuggestionsBuilder | AISuggestionsBuilder | void;
  addItem: (
    id: string,
    item: AISuggestionItem,
  ) => ProfessionalWritingSuggestionsBuilder | AISuggestionsBuilder;
  addSubmenu: (
    id: string,
    def: AISubmenuDef,
    build?: (sub: AISubmenuBuilder) => void,
  ) => ProfessionalWritingSuggestionsBuilder | AISuggestionsBuilder;
};

export type BuildProfessionalWritingAiSuggestionsOptions = {
  language?: string;
};

/** Minimal Lucide-style icons for suggestion rows (Crepe SVG strings). */
const sparklesIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
</svg>
`.trim();

const grammarIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="m16 16 3-8 3 8"/><path d="M16.5 13.5h5"/><path d="M4 19V5"/><path d="M12 19V5"/>
</svg>
`.trim();

const shorterIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="m9 10-5 5 5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>
</svg>
`.trim();

const longerIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="m15 14 5-5-5-5"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/>
</svg>
`.trim();

const toneIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>
</svg>
`.trim();

const translateIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>
</svg>
`.trim();

const summarizeIcon = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 6h16"/><path d="M4 12h10"/><path d="M4 18h14"/>
</svg>
`.trim();

/**
 * Reshape Crepe AI suggestions to Gradanian professional-writing styles.
 */
export function buildProfessionalWritingAiSuggestions(
  builder: ProfessionalWritingSuggestionsBuilder,
  options?: BuildProfessionalWritingAiSuggestionsOptions,
): void {
  const language = options?.language;
  const t = (key: string) => markdownAiT(key, language);

  builder.clear();

  builder
    .addItem('improve', {
      icon: sparklesIcon,
      label: t(MARKDOWN_AI_KEYS.improve),
      streamingLabel: t(MARKDOWN_AI_KEYS.improving),
      prompt: encodeProfessionalWritingInstruction({
        kind: 'style',
        writingStyle: 'professional',
        menuMode: 'improve',
      }),
    })
    .addItem('grammar', {
      icon: grammarIcon,
      label: t(MARKDOWN_AI_KEYS.grammar),
      streamingLabel: t(MARKDOWN_AI_KEYS.fixingGrammar),
      prompt: encodeProfessionalWritingInstruction({
        kind: 'custom',
        menuMode: 'grammar',
        customStyle:
          'Fix any grammar and spelling errors without changing the meaning.',
      }),
    })
    .addItem('shorter', {
      icon: shorterIcon,
      label: t(MARKDOWN_AI_KEYS.shorter),
      streamingLabel: t(MARKDOWN_AI_KEYS.makingShorter),
      prompt: encodeProfessionalWritingInstruction({
        kind: 'custom',
        menuMode: 'shorter',
        customStyle: 'Make this shorter while preserving the key information.',
      }),
    })
    .addItem('longer', {
      icon: longerIcon,
      label: t(MARKDOWN_AI_KEYS.longer),
      streamingLabel: t(MARKDOWN_AI_KEYS.expanding),
      prompt: encodeProfessionalWritingInstruction({
        kind: 'custom',
        menuMode: 'longer',
        customStyle: 'Expand this with more detail while staying on topic.',
      }),
    })
    .addItem('summarize', {
      icon: summarizeIcon,
      label: t(MARKDOWN_AI_KEYS.summarize),
      streamingLabel: t(MARKDOWN_AI_KEYS.summarizing),
      prompt: encodeProfessionalWritingInstruction({
        kind: 'style',
        writingStyle: 'summarizer',
        menuMode: 'summarize',
      }),
    });

  builder.addSubmenu(
    'tone',
    {
      icon: toneIcon,
      label: t(MARKDOWN_AI_KEYS.changeTone),
      title: t(MARKDOWN_AI_KEYS.changeToneTitle),
      searchPlaceholder: t(MARKDOWN_AI_KEYS.searchTones),
    },
    (sub) => {
      const tones: Array<
        ['professional' | 'casual' | 'extended', string]
      > = [
        ['professional', t(MARKDOWN_AI_KEYS.toneProfessional)],
        ['casual', t(MARKDOWN_AI_KEYS.toneCasual)],
        ['extended', t(MARKDOWN_AI_KEYS.toneExtended)],
      ];
      for (const [id, label] of tones) {
        const menuMode =
          id === 'professional'
            ? 'tone:professional'
            : id === 'casual'
              ? 'tone:casual'
              : 'tone:extended';
        sub.addItem(id, {
          icon: toneIcon,
          label,
          streamingLabel: `${t(MARKDOWN_AI_KEYS.adjustingTo)} ${label}`,
          prompt: encodeProfessionalWritingInstruction({
            kind: 'style',
            writingStyle: id,
            menuMode,
          }),
        });
      }
    },
  );

  builder.addSubmenu(
    'translate',
    {
      icon: translateIcon,
      label: t(MARKDOWN_AI_KEYS.translate),
      title: t(MARKDOWN_AI_KEYS.translateTitle),
      searchPlaceholder: t(MARKDOWN_AI_KEYS.searchLanguages),
    },
    (sub) => {
      for (const languageOption of SUPPORTED_LANGUAGES) {
        sub.addItem(languageOption.code, {
          icon: translateIcon,
          label: languageOption.label,
          streamingLabel: `${t(MARKDOWN_AI_KEYS.translatingTo)} ${languageOption.label}`,
          prompt: encodeProfessionalWritingInstruction({
            kind: 'translate',
            targetLanguage: languageOption.code,
            languageLabel: languageOption.label,
            menuMode: 'translate',
          }),
        });
      }
    },
  );
}
