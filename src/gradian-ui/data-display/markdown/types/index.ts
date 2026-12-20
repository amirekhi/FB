import type React from 'react';
import type { PrintHeaderConfig } from '@/gradian-ui/shared/types/print-management';
import type { SchemaPrintSettings } from '@/gradian-ui/printout/shared/types/schema-print-settings';
import type { ExtractedEntity, MarkdownViewMode } from './entities';
import type { MarkdownDirOverride } from '../utils/markdown-direction';

export type { ExtractedEntity, GlinerRawEntity, MarkdownViewMode } from './entities';
export type { MarkdownDirOverride } from '../utils/markdown-direction';

export type MarkdownTranslatableText =
  | string
  | Array<Record<string, string>>
  | Record<string, string>;
export {
  DEFAULT_ENTITY_LABELS,
  DEFAULT_ENTITY_THRESHOLD,
  MARKDOWN_PAGE_BREAK_PATTERN,
} from './entities';

export interface MarkdownViewerProps {
  content: string;
  /**
   * Changes when the upstream response identity changes (e.g. new AI message id).
   * Used to reset local edits; omit during streaming so partial tokens do not reset the editor.
   */
  contentRevision?: string;
  showToggle?: boolean;
  /**
   * Form-field embed: hide editor Save/Reset header and (unless `showToggle`)
   * the full export toolbox. Draft edits call `onChange` live so the parent
   * form save persists content. With `showToggle`, only editor ↔ preview is shown.
   */
  embedded?: boolean;
  /** Initial view mode. Defaults to `preview`; use `editor` for authoring pages. */
  defaultViewMode?: MarkdownViewMode;
  /** Controlled view mode (pairs with `onViewModeChange`). */
  viewMode?: MarkdownViewMode;
  /** Called when the user switches editor / preview / raw / etc. */
  onViewModeChange?: (mode: MarkdownViewMode) => void;
  /**
   * Bumps the embedded Crepe remount key (form pencil → editor).
   * Ensures a fresh Milkdown mount after preview ↔ editor toggles in dialogs.
   */
  editorRemountKey?: number | string;
  /**
   * Enable editor mode with three-way toggle (editor/preview/raw)
   * When true, allows editing the markdown content
   */
  isEditable?: boolean;
  /**
   * Called when the user saves in the editor (Save Changes). Pass `immediate: true` to persist.
   */
  onChange?: (
    content: string,
    options?: { immediate?: boolean },
  ) => void | Promise<void>;
  /**
   * Array of heading levels to make sticky on scroll (as markdown syntax)
   * Example: ['#', '##'] makes h1 and h2 headings sticky
   */
  stickyHeadings?: string[];
  /**
   * Array of heading levels to show in navigation (as numbers)
   * Example: [1, 2] shows h1 and h2 headings in navigation
   */
  navigationHeadingLevels?: number[];
  /**
   * Callback to provide extracted headings and active heading ID
   */
  onNavigationData?: (data: { headings: Array<{ id: string; text: string; level: number }>; activeHeadingId?: string }) => void;
  /**
   * @deprecated Use `enableChangeWithAi` instead. When set, also enables the Change with AI control.
   */
  aiAgentId?: string;
  /**
   * Enable "Change with AI" in the toolbox. Defaults to `isEditable`.
   * Set to `false` to hide the control on editable viewers.
   */
  enableChangeWithAi?: boolean;
  /** Toolbox label for the AI control. @default "Change with AI" */
  changeWithAiLabel?: string;
  /** Require confirmation before applying AI output. @default true when editable */
  changeWithAiConfirmBeforeApply?: boolean;
  changeWithAiConfirmTitle?: MarkdownTranslatableText;
  changeWithAiConfirmMessage?: MarkdownTranslatableText;
  /** Toast title after a successful apply. @default "Content updated" */
  changeWithAiSuccessTitle?: MarkdownTranslatableText;
  changeWithAiSuccessDescription?: MarkdownTranslatableText;
  /** Called after AI output is applied to the editor (after `onChange`). */
  onChangeWithAiApplied?: (content: string) => void;
  /**
   * Whether to show the EndLine component at the bottom
   * Defaults to true
   */
  showEndLine?: boolean;
  /**
   * When true, shows Print + print settings in the toolbox.
   * Print generates a server-side PDF (same pipeline as Export PDF) using print settings
   * and optional custom header, then opens the browser print dialog for that PDF.
   * @default false
   * @deprecated Print button removed from toolbox; keep for print-area / PDF export chrome.
   */
  enablePrint?: boolean;
  /**
   * When set, shows an Open document control (new tab) for this URL — e.g. `/response/prompt/…`
   * or the current `/render/md/…` path (same source in another tab).
   */
  documentUrl?: string | null;
  /** Tooltip / aria label for {@link documentUrl}. */
  openDocumentLabel?: string;
  /**
   * Show Export PDF in the markdown toolbox. When false, host pages can own export
   * (e.g. `/render/md` shell using the same HTML→PDF path as AI responses).
   * @default true
   */
  showPdfExport?: boolean;
  /**
   * When true with `enablePrint`, prints only the markdown print area (not the full app shell).
   * Use for embedded AI response panels; standalone `/render/print` routes leave this false.
   */
  isolatePrint?: boolean;
  /**
   * When true, prefer markdown→PDF (skip HTML snapshot) for hang-prone host pages
   * (e.g. AI builder with heavy Mermaid/GraphViewer). Mermaid still renders server-side.
   * React-only embeds (```analytics``` / ```ui``` / dashboard / …) still force HTML PDF —
   * markdown→PDF cannot render those tiles and would export raw YAML/code.
   */
  preferMarkdownPdfExport?: boolean;
  /** QR link for the print header on share/response pages. */
  printQrHref?: string;
  /** Header QR display size in px. @default 48 */
  printQrSize?: number;
  /** Merge into initial print settings (logo, QR, company, etc.). */
  initialPrintSettings?: Partial<SchemaPrintSettings>;
  /** When false, hides the header logo in the print area. @default true */
  showPrintLogo?: boolean;
  /**
   * When false, hides the print document header (logo / schema / title block) in the
   * markdown preview. Export PDF can still use `printConfig` headers.
   * @default true
   */
  showDocumentHeader?: boolean;
  /**
   * Content rendered inside the print/preview container before the markdown body
   * (e.g. App Builder generated-schema cards).
   */
  prependContent?: React.ReactNode;
  /**
   * PDF export header configuration (title, document number, optional header block)
   */
  printConfig?: PrintHeaderConfig;
  /**
   * Fallback document title for PDF export when the markdown has no h1/h2 heading.
   * When present, the first `#` / `##` heading in the content takes priority.
   */
  pdfDocumentTitle?: string;
  /**
   * AI agent id used in export filenames:
   * `Gradian_AI_{agentId}_{title}_{timestamp}.pdf`
   */
  pdfAgentId?: string;
  /**
   * Secondary line under the print header title (e.g. agent / source name).
   * Prefer this over mapping `printConfig.documentNumber` into the subtitle slot.
   */
  documentSubtitle?: string;
  /** When true, Mermaid code blocks are shown as raw code instead of rendered.
   * Use during streaming to avoid parse errors from incomplete diagram syntax.
   */
  deferMermaid?: boolean;
  /**
   * When true, infographic code blocks are shown as raw code instead of rendered.
   * Use during streaming to avoid hangs from partial infographic fence syntax.
   */
  deferInfographic?: boolean;
  /**
   * When true, genora-form code blocks are shown as raw code instead of inline forms.
   * Prefer for read-only previews / App Builder schema-card ownership; complete fences
   * otherwise progressive-render during stream (incomplete fences wait until DSL/meta is valid).
   */
  deferGenoraForm?: boolean;
  /**
   * When true, analytics code blocks are deferred (skeleton) until streaming completes.
   */
  deferAnalytics?: boolean;
  /**
   * When true, content is updating incrementally (e.g. streaming). Use a stable article key
   * so the markdown tree is not remounted on every chunk, allowing Mermaid/async blocks to finish rendering.
   */
  isStreaming?: boolean;
  /**
   * When true, shows a Navigation switch in the toolbox and renders MarkdownNavigation beside preview.
   */
  enableNavigationToggle?: boolean;
  /** Initial visibility of the side navigation (uncontrolled). Defaults to true. */
  defaultNavigationVisible?: boolean;
  /** Controlled navigation panel visibility (used with onNavigationVisibleChange). */
  navigationVisible?: boolean;
  /** Called when the navigation toggle changes. */
  onNavigationVisibleChange?: (visible: boolean) => void;
  /**
   * When true, shows Extract Entities switch, TagInput labels, Extract button, and Entity view.
   * @default false
   */
  enableExtractEntities?: boolean;
  /** Called when extracted entities change after a successful GLiNER run. */
  onEntitiesChange?: (entities: ExtractedEntity[]) => void;
  /**
   * Optional ref to the preview article root. Used by external MarkdownNavigation
   * to scope heading data-id assignment and scroll targeting.
   */
  contentRootRef?: React.RefObject<HTMLElement | null>;
  /**
   * Extra markdown rendered after the main body and before EndLine (e.g. test source appendix).
   */
  appendMarkdown?: string;
  /**
   * Code block print style for `appendMarkdown` fenced blocks.
   * @default 'prose-wrap'
   */
  appendMarkdownCodePrintMode?: 'code-viewer' | 'prose-wrap';
  /**
   * When the markdown editor confirms Escape exit and this is set, the host
   * (e.g. AiAgentDialog) is closed after leaving editor mode.
   */
  onHostClose?: () => void;
  /**
   * Initial document direction (LTR/RTL/Auto). When omitted, defaults from the
   * UI language store (`fa`/`ar` → rtl, otherwise ltr). Prefer an explicit
   * `rtl`/`ltr` from agent output language when available; users can still
   * change it in the toolbox. Re-applies when this prop, UI language, or
   * `contentRevision` changes.
   */
  defaultDirOverride?: MarkdownDirOverride;
  /**
   * Optional react-markdown component overrides (e.g. chat bubble link chips).
   */
  componentsPatch?: Record<string, React.ComponentType<any>>;
  /**
   * Tailwind Typography scale for the preview article.
   * @default 'lg'
   */
  proseSize?: 'sm' | 'base' | 'lg';
  /**
   * Extra controls rendered in the markdown toolbox leading cluster
   * (e.g. response revision history). Prefer this over the page header.
   */
  toolboxLeadingActions?: React.ReactNode;
}

export interface TableParseResult {
  headers: string[];
  data: Record<string, any>[];
}

