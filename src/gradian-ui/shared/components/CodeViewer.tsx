'use client';
import React, {
  useEffect,
  useState,
  useMemo,
  useRef,
  useCallback,
  memo,
  startTransition,
} from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight, vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import type { SyntaxHighlighterProps } from 'react-syntax-highlighter';
import { cn } from '@/gradian-ui/shared/utils';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { ChevronUp, ChevronDown, Code } from 'lucide-react';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { formatJsonForMarkdown } from '@/gradian-ui/shared/utils/text-utils';
import {
  buildSafeHtmlDocumentPreview,
  shouldPreviewHtmlDocument,
} from '@/gradian-ui/shared/utils/html-sanitizer';
import { HtmlDocumentPreview } from '@/gradian-ui/shared/components/HtmlDocumentPreview';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  COLLAPSED_MAX_CHARS,
  countLines,
  resolveCodeViewerDisplay,
} from '@/gradian-ui/shared/components/code-viewer-collapse';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, isRTL } from '@/gradian-ui/shared/utils/translation-utils';

/** Prism builds a huge React tree; above these limits it can freeze / OOM the tab. */
const HIGHLIGHT_MAX_CHARS = 48_000;
const HIGHLIGHT_MAX_LINES = 280;
/** Pretty-printing multi‑MB JSON can freeze the tab; 512 KB minified is still safe to parse/stringify. */
const JSON_FORMAT_SYNC_MAX_CHARS = 512_000;
/** Above sync limit: format on idle so first paint stays responsive. */
const JSON_FORMAT_ASYNC_MAX_CHARS = 2_097_152;
/** Cap individual line paint cost (common with minified JSON). */
const DISPLAY_MAX_LINE_CHARS = 8_000;
/** Prefer virtualized plain text once the visible body is this large. */
const VIRTUALIZE_MIN_LINES = 400;
const VIRTUALIZE_LINE_HEIGHT_PX = 24;
const VIRTUALIZE_OVERSCAN = 24;

interface CodeViewerProps {
  code: string;
  programmingLanguage?: 'bash' | 'sh' | 'shell' | 'json' | 'yaml' | 'yml' | 'html' | 'css' | 'scss' | 'js' | 'jsx' | 'ts' | 'tsx' | 'python' | 'go' | 'rust' | 'java' | 'c' | 'cpp' | 'sql' | string;
  className?: string;
  title?: string;
  /** LTR-isolated meta next to the title (e.g. model id) so RTL titles don't scramble. */
  titleMeta?: string;
  initialLineNumbers?: number; // Number of lines to show initially (default: 20)
  isEditable?: boolean; // Whether the code can be edited
  onChange?: (code: string) => void; // Callback when code changes (required if isEditable is true)
  onLanguageChange?: (language: string) => void; // Callback when language changes
  lightBackgroundClassName?: string;
  darkBackgroundClassName?: string;
  lightInnerBackgroundClassName?: string;
  darkInnerBackgroundClassName?: string;
  /**
   * Screen syntax palette. `auto` follows the app mode toggle (`html.dark` / Tailwind).
   * Print still uses oneLight when `enablePrintLightTheme` is true.
   */
  syntaxTheme?: 'dark' | 'light' | 'auto';
  /** When true, renders a light-syntax duplicate for `@media print` with the full code. */
  enablePrintLightTheme?: boolean;
  /** When set, shows a Code icon in the header that opens a dialog with this snippet. */
  settingsCode?: string;
  settingsTitle?: string;
  settingsLanguage?: CodeViewerProps['programmingLanguage'];
  /** When false, avoids a nested scroll container (use inside already-scrollable pages). */
  scrollable?: boolean;
}

export interface CodeViewerSettingsTriggerProps {
  code: string;
  title?: string;
  programmingLanguage?: CodeViewerProps['programmingLanguage'];
  buttonTitle?: string;
  className?: string;
  buttonVariant?: 'ghost' | 'square' | 'squareGradient';
  buttonSize?: 'icon' | 'sm';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CodeViewerSettingsTrigger({
  code,
  title = 'Settings',
  programmingLanguage = 'json',
  buttonTitle = 'Show settings code',
  className,
  buttonVariant = 'ghost',
  buttonSize = 'icon',
  open: controlledOpen,
  onOpenChange,
}: CodeViewerSettingsTriggerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  return (
    <>
      <Button
        type="button"
        variant={buttonVariant}
        size={buttonSize}
        className={cn(buttonSize === 'icon' ? 'h-8 w-8 shrink-0' : 'shrink-0', className)}
        onClick={() => setOpen(true)}
        title={buttonTitle}
        aria-label={buttonTitle}
      >
        <Code className="h-4 w-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90vh] w-[96vw] max-w-[96vw] flex-col overflow-hidden sm:max-w-[96vw] lg:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-hidden">
            <CodeViewer
              code={code}
              programmingLanguage={programmingLanguage}
              title={title}
              initialLineNumbers={40}
              className="h-full max-h-[min(70vh,640px)]"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const CODE_FONT_FAMILY =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

const SCREEN_DARK_SYNTAX_STYLE = {
  margin: 0,
  padding: '1rem',
  fontSize: '0.875rem',
  lineHeight: '1.5rem',
  borderRadius: 0,
  // Charcoal (zinc), not navy — matches aurora / app dark chrome.
  backgroundColor: '#09090b',
  overflowX: 'auto' as const,
  direction: 'ltr' as const,
  unicodeBidi: 'isolate' as const,
};

const SCREEN_LIGHT_SYNTAX_STYLE = {
  margin: 0,
  padding: '1rem',
  fontSize: '0.875rem',
  lineHeight: '1.5rem',
  borderRadius: 0,
  backgroundColor: '#fafafa',
  overflowX: 'auto' as const,
  direction: 'ltr' as const,
  unicodeBidi: 'isolate' as const,
};

const PRINT_SYNTAX_STYLE = {
  margin: 0,
  padding: '0.25rem 0',
  fontSize: '8px',
  lineHeight: '1.35',
  borderRadius: 0,
  backgroundColor: '#ffffff',
  overflowX: 'visible' as const,
  whiteSpace: 'pre-wrap' as const,
  wordBreak: 'break-word' as const,
  direction: 'ltr' as const,
  unicodeBidi: 'isolate' as const,
};

const PRINT_PLAIN_STYLE: React.CSSProperties = {
  ...PRINT_SYNTAX_STYLE,
  fontFamily: CODE_FONT_FAMILY,
  color: '#111827',
};

function canSafelyHighlight(text: string): boolean {
  if (!text || text.length > HIGHLIGHT_MAX_CHARS) return false;
  return countLines(text) <= HIGHLIGHT_MAX_LINES;
}

function looksLikeJsonTemplate(trimmed: string): boolean {
  return /:\s*(number|string|boolean|object|array)(\s|,|\n|$)/i.test(trimmed);
}

function tryFormatJsonString(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (looksLikeJsonTemplate(trimmed)) {
    return rawCode;
  }

  const formatted = formatJsonForMarkdown(rawCode);
  if (formatted === rawCode || formatted.length === 0) {
    return rawCode;
  }

  try {
    JSON.parse(formatted);
    return formatted;
  } catch {
    return rawCode;
  }
}

function useDocumentDarkClass(enabled: boolean): boolean {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [enabled]);

  return isDark;
}

function buildLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function sliceLine(text: string, starts: number[], index: number): string {
  const start = starts[index] ?? 0;
  const end = index + 1 < starts.length ? starts[index + 1] - 1 : text.length;
  const line = text.slice(start, end);
  if (line.length <= DISPLAY_MAX_LINE_CHARS) return line;
  return `${line.slice(0, DISPLAY_MAX_LINE_CHARS)}…`;
}

const PlainCodeBlock = memo(function PlainCodeBlock({
  code,
  showLineNumbers,
  wrapLongLines,
  tone,
  className,
  customStyle,
  lockViewport,
  fillParent,
}: {
  code: string;
  showLineNumbers: boolean;
  wrapLongLines: boolean;
  tone: 'light' | 'dark' | 'print';
  className?: string;
  customStyle?: React.CSSProperties;
  /** When true, do not allow scrolling beyond the painted preview (collapsed mode). */
  lockViewport?: boolean;
  /** Fill a height-bounded parent instead of using a fixed max-height (avoids nested scrollbars). */
  fillParent?: boolean;
}) {
  const lineStarts = useMemo(() => {
    if (!showLineNumbers) return null;
    return buildLineStarts(code);
  }, [code, showLineNumbers]);
  const lineCount = lineStarts?.length ?? 0;
  // Still window large bodies, but collapsed mode must not allow scrolling the full payload.
  const shouldVirtualize = showLineNumbers && lineCount >= VIRTUALIZE_MIN_LINES;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState(360);
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    if (!shouldVirtualize) return;
    const el = scrollRef.current;
    if (!el) return;

    const measure = () => setViewportHeight(el.clientHeight || 360);
    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shouldVirtualize, code, fillParent]);

  const onScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  }, []);

  const baseStyle: React.CSSProperties =
    tone === 'print'
      ? PRINT_PLAIN_STYLE
      : tone === 'light'
        ? {
            ...SCREEN_LIGHT_SYNTAX_STYLE,
            fontFamily: CODE_FONT_FAMILY,
            color: '#111827',
          }
        : {
            ...SCREEN_DARK_SYNTAX_STYLE,
            fontFamily: CODE_FONT_FAMILY,
            color: '#e2e8f0',
          };

  if (shouldVirtualize && lineStarts) {
    const visibleCount = Math.ceil(viewportHeight / VIRTUALIZE_LINE_HEIGHT_PX) + VIRTUALIZE_OVERSCAN * 2;
    const start = Math.max(0, Math.floor(scrollTop / VIRTUALIZE_LINE_HEIGHT_PX) - VIRTUALIZE_OVERSCAN);
    const end = Math.min(lineCount, start + visibleCount);
    const padTop = start * VIRTUALIZE_LINE_HEIGHT_PX;
    const padBottom = Math.max(0, (lineCount - end) * VIRTUALIZE_LINE_HEIGHT_PX);
    const rowIndexes: number[] = [];
    for (let i = start; i < end; i++) rowIndexes.push(i);

    return (
      <div
        ref={scrollRef}
        dir="ltr"
        onScroll={lockViewport ? undefined : onScroll}
        className={cn(
          'min-h-[240px] [direction:ltr] [unicode-bidi:isolate]',
          fillParent ? 'h-full max-h-full' : 'max-h-[min(70vh,640px)]',
          lockViewport ? 'overflow-hidden' : 'overflow-auto',
          className,
        )}
        style={{ ...baseStyle, ...customStyle, padding: 0 }}
      >
        <div style={{ paddingTop: padTop, paddingBottom: padBottom }}>
          <pre
            className="m-0 grid grid-cols-[minmax(3em,max-content)_1fr] gap-x-4 px-4 py-4 font-mono text-sm leading-6"
            style={{
              fontFamily: CODE_FONT_FAMILY,
              whiteSpace: wrapLongLines ? 'pre-wrap' : 'pre',
              wordBreak: wrapLongLines ? 'break-word' : 'normal',
            }}
          >
            {rowIndexes.map((lineIndex) => {
              const line = sliceLine(code, lineStarts, lineIndex);
              const lineNumber = lineIndex + 1;
              return (
                <React.Fragment key={lineNumber}>
                  <span className="select-none text-right opacity-50">{lineNumber}</span>
                  <span>{line.length > 0 ? line : ' '}</span>
                </React.Fragment>
              );
            })}
          </pre>
        </div>
      </div>
    );
  }

  if (showLineNumbers && lineStarts) {
    return (
      <div dir="ltr" className={cn('[direction:ltr] [unicode-bidi:isolate]', className)}>
        <pre
          className={cn(
            'm-0 grid grid-cols-[minmax(3em,max-content)_1fr] gap-x-4 p-4 font-mono text-sm leading-6',
            lockViewport ? 'overflow-hidden' : 'overflow-auto',
          )}
          style={{
            ...baseStyle,
            ...customStyle,
            whiteSpace: wrapLongLines ? 'pre-wrap' : 'pre',
            wordBreak: wrapLongLines ? 'break-word' : 'normal',
          }}
        >
          {lineStarts.map((_, index) => {
            const line = sliceLine(code, lineStarts, index);
            return (
              <React.Fragment key={index}>
                <span className="select-none text-right opacity-50">{index + 1}</span>
                <span>{line.length > 0 ? line : ' '}</span>
              </React.Fragment>
            );
          })}
        </pre>
      </div>
    );
  }

  return (
    <div dir="ltr" className={cn('[direction:ltr] [unicode-bidi:isolate]', className)}>
      <pre
        className="m-0 overflow-auto p-4 font-mono text-sm leading-6"
        style={{
          ...baseStyle,
          ...customStyle,
          whiteSpace: wrapLongLines ? 'pre-wrap' : 'pre',
          wordBreak: wrapLongLines ? 'break-word' : 'normal',
        }}
      >
        <code style={{ fontFamily: CODE_FONT_FAMILY }}>{code}</code>
      </pre>
    </div>
  );
});

const CodeSyntaxBlock = memo(function CodeSyntaxBlock({
  code,
  syntaxLanguage,
  theme,
  customStyle,
  showLineNumbers,
  wrapLongLines,
  className,
  forcePlain,
  tone,
  lockViewport,
  fillParent,
}: {
  code: string;
  syntaxLanguage: string;
  theme: SyntaxHighlighterProps['style'];
  customStyle: React.CSSProperties;
  showLineNumbers: boolean;
  wrapLongLines: boolean;
  className?: string;
  forcePlain?: boolean;
  tone: 'light' | 'dark' | 'print';
  lockViewport?: boolean;
  fillParent?: boolean;
}) {
  const usePlain = forcePlain || !canSafelyHighlight(code);

  if (usePlain) {
    return (
      <PlainCodeBlock
        code={code}
        showLineNumbers={showLineNumbers}
        wrapLongLines={wrapLongLines}
        tone={tone}
        className={className}
        customStyle={customStyle}
        lockViewport={lockViewport}
        fillParent={fillParent}
      />
    );
  }

  return (
    <div dir="ltr" className="[direction:ltr] [unicode-bidi:isolate]">
      <SyntaxHighlighter
        language={syntaxLanguage}
        style={theme}
        showLineNumbers={showLineNumbers}
        startingLineNumber={1}
        wrapLines={wrapLongLines}
        wrapLongLines={wrapLongLines}
        className={className}
        customStyle={customStyle}
        PreTag="div"
        codeTagProps={{
          style: {
            fontFamily: CODE_FONT_FAMILY,
            whiteSpace: wrapLongLines ? 'pre-wrap' : 'pre',
            wordBreak: wrapLongLines ? 'break-word' : 'normal',
            direction: 'ltr',
            unicodeBidi: 'isolate',
          },
        }}
        lineNumberStyle={
          showLineNumbers
            ? {
                minWidth: '3em',
                paddingRight: '1em',
                userSelect: 'none',
                direction: 'ltr',
                unicodeBidi: 'isolate',
              }
            : undefined
        }
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
});

export const CodeViewer: React.FC<CodeViewerProps> = ({
  code,
  programmingLanguage = 'ts',
  className,
  title,
  titleMeta,
  initialLineNumbers = 20,
  isEditable = false,
  onChange,
  onLanguageChange,
  lightBackgroundClassName = 'bg-slate-100',
  darkBackgroundClassName = 'dark:bg-slate-800',
  lightInnerBackgroundClassName = 'bg-slate-200',
  darkInnerBackgroundClassName = 'dark:bg-slate-600',
  syntaxTheme = 'auto',
  enablePrintLightTheme = true,
  settingsCode,
  settingsTitle = 'Settings',
  settingsLanguage = 'json',
  scrollable = true,
}) => {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const headerRtl = isRTL(language);
  const isAutoSyntaxTheme = syntaxTheme === 'auto';
  const isForcedLightSyntax = syntaxTheme === 'light';
  const isForcedDarkSyntax = syntaxTheme === 'dark';
  const [mounted, setMounted] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const safeCode = code ?? '';
  const [editableCode, setEditableCode] = useState(safeCode);
  /** Avoid mounting a second full copy until the user actually prints. */
  const [printMounted, setPrintMounted] = useState(false);
  const [asyncFormattedJson, setAsyncFormattedJson] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prefersDark = useDocumentDarkClass(isAutoSyntaxTheme);
  const safeInitialLineNumbers = Math.max(1, Math.floor(Number(initialLineNumbers)) || 20);
  const codeContentKey = `${programmingLanguage}:${safeCode.length}:${safeCode.slice(0, 96)}:${safeCode.slice(-96)}`;

  useEffect(() => {
    setMounted(true);
  }, []);

  // New payload should start collapsed so "Show all" is meaningful again.
  useEffect(() => {
    setIsExpanded(false);
  }, [codeContentKey]);

  useEffect(() => {
    if (!enablePrintLightTheme || typeof window === 'undefined') return;

    const mountPrint = () => setPrintMounted(true);
    window.addEventListener('beforeprint', mountPrint);
    // Safari / some browsers only fire matchMedia
    const media = window.matchMedia?.('print');
    const onMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) mountPrint();
    };
    media?.addEventListener?.('change', onMediaChange);

    return () => {
      window.removeEventListener('beforeprint', mountPrint);
      media?.removeEventListener?.('change', onMediaChange);
    };
  }, [enablePrintLightTheme]);

  // Sync editableCode with code prop when code changes externally
  useEffect(() => {
    if (isEditable) {
      setEditableCode(safeCode);
    }
  }, [safeCode, isEditable]);

  // Available programming languages for the Select dropdown
  const availableLanguages = useMemo(
    () => [
      { id: 'html', label: 'HTML' },
      { id: 'css', label: 'CSS' },
      { id: 'scss', label: 'SCSS' },
      { id: 'js', label: 'JavaScript' },
      { id: 'jsx', label: 'JSX' },
      { id: 'ts', label: 'TypeScript' },
      { id: 'tsx', label: 'TSX' },
      { id: 'json', label: 'JSON' },
      { id: 'yaml', label: 'YAML' },
      { id: 'python', label: 'Python' },
      { id: 'go', label: 'Go' },
      { id: 'rust', label: 'Rust' },
      { id: 'java', label: 'Java' },
      { id: 'c', label: 'C' },
      { id: 'cpp', label: 'C++' },
      { id: 'sql', label: 'SQL' },
      { id: 'bash', label: 'Bash' },
      { id: 'sh', label: 'Shell' },
    ],
    [],
  );

  const handleCodeChange = (newCode: string) => {
    setEditableCode(newCode);
    onChange?.(newCode);
  };

  const handleLanguageChange = (newLanguage: string) => {
    onLanguageChange?.(newLanguage);
  };

  const handleExpandToggle = useCallback((next: boolean) => {
    // Urgent update so expand/collapse is visible immediately on large JSON.
    setIsExpanded(next);
  }, []);

  // Use editableCode when editable, otherwise use code prop
  const rawCode = isEditable ? editableCode : safeCode;

  // Skip Next.js/SPA hydration shells — without scripts they only show a dead spinner.
  const shouldRenderHtmlDocument = !isEditable && shouldPreviewHtmlDocument(rawCode);
  const [safeHtmlSrcDoc, setSafeHtmlSrcDoc] = useState<string | null>(null);

  useEffect(() => {
    if (!shouldRenderHtmlDocument) {
      setSafeHtmlSrcDoc(null);
      return;
    }
    setSafeHtmlSrcDoc(buildSafeHtmlDocumentPreview(rawCode));
  }, [rawCode, shouldRenderHtmlDocument]);

  useEffect(() => {
    setAsyncFormattedJson(null);

    if (programmingLanguage?.toLowerCase() !== 'json' || !rawCode) {
      return;
    }

    if (rawCode.length <= JSON_FORMAT_SYNC_MAX_CHARS || rawCode.length > JSON_FORMAT_ASYNC_MAX_CHARS) {
      return;
    }

    let cancelled = false;

    const formatLargeJson = () => {
      if (cancelled) return;
      try {
        const formatted = tryFormatJsonString(rawCode);
        if (formatted !== rawCode) {
          startTransition(() => {
            if (!cancelled) {
              setAsyncFormattedJson(formatted);
            }
          });
        }
      } catch {
        // Keep minified preview when formatting fails.
      }
    };

    if (typeof requestIdleCallback !== 'undefined') {
      const idleId = requestIdleCallback(formatLargeJson, { timeout: 2_000 });
      return () => {
        cancelled = true;
        cancelIdleCallback(idleId);
      };
    }

    const timeoutId = window.setTimeout(formatLargeJson, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [rawCode, programmingLanguage]);

  // Automatically format JSON when language is 'json' to ensure proper indentation
  const currentCode = useMemo(() => {
    if (programmingLanguage?.toLowerCase() !== 'json' || !rawCode) {
      return rawCode;
    }

    if (asyncFormattedJson) {
      return asyncFormattedJson;
    }

    if (rawCode.length > JSON_FORMAT_ASYNC_MAX_CHARS) {
      return rawCode;
    }

    if (rawCode.length > JSON_FORMAT_SYNC_MAX_CHARS) {
      // Large payloads format asynchronously; show minified until idle callback runs.
      return rawCode;
    }

    try {
      return tryFormatJsonString(rawCode);
    } catch {
      return rawCode;
    }
  }, [rawCode, programmingLanguage, asyncFormattedJson]);

  // Count / collapse without allocating a full split array
  const { totalLines, needsTruncation, displayedCode } = useMemo(
    () =>
      resolveCodeViewerDisplay({
        code: currentCode,
        isExpanded,
        isEditable,
        isHtmlPreview: shouldRenderHtmlDocument,
        initialLineNumbers: safeInitialLineNumbers,
        collapsedMaxChars: COLLAPSED_MAX_CHARS,
      }),
    [
      currentCode,
      isExpanded,
      isEditable,
      shouldRenderHtmlDocument,
      safeInitialLineNumbers,
    ],
  );

  const highlightDisplayed = canSafelyHighlight(displayedCode);
  const highlightFullForPrint = canSafelyHighlight(currentCode);
  const collapsedViewportMaxHeightPx = safeInitialLineNumbers * VIRTUALIZE_LINE_HEIGHT_PX + 32;
  const displayedLineCount = useMemo(() => countLines(displayedCode), [displayedCode]);
  const usesVirtualizedPlain =
    !highlightDisplayed && displayedLineCount >= VIRTUALIZE_MIN_LINES;
  const fillParentHeight =
    /\bflex-1\b/.test(className ?? '') ||
    /\bh-full\b/.test(className ?? '') ||
    /\bmin-h-0\b/.test(className ?? '');
  const lockCollapsedViewport = needsTruncation && !isExpanded;
  // Virtualized plain owns scrolling; avoid a second overflow:auto on the wrapper.
  const codeAreaOwnsNoScroll = usesVirtualizedPlain || lockCollapsedViewport;

  // Map programming language to syntax highlighter language
  const mapLanguage = (lang: string): string => {
    const langMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'tsx',
      js: 'javascript',
      jsx: 'jsx',
      json: 'json',
      yaml: 'yaml',
      yml: 'yaml',
      html: 'html',
      css: 'css',
      scss: 'scss',
      python: 'python',
      go: 'go',
      rust: 'rust',
      java: 'java',
      c: 'c',
      cpp: 'cpp',
      sql: 'sql',
      bash: 'bash',
      sh: 'bash',
      shell: 'bash',
      mermaid: 'markdown',
    };
    return langMap[lang.toLowerCase()] || lang.toLowerCase();
  };

  const syntaxLanguage = mapLanguage(programmingLanguage);
  const lang = String(
    shouldRenderHtmlDocument ? 'html' : programmingLanguage || '',
  ).toLowerCase();

  const activeScreenTone: 'light' | 'dark' = isAutoSyntaxTheme
    ? prefersDark
      ? 'dark'
      : 'light'
    : isForcedLightSyntax
      ? 'light'
      : 'dark';

  const badgeClasses = (() => {
    if (activeScreenTone === 'dark') {
      switch (lang) {
        case 'ts':
        case 'tsx':
          return 'bg-blue-500/20 text-blue-200 ring-1 ring-inset ring-blue-500/30';
        case 'js':
        case 'jsx':
          return 'bg-amber-500/20 text-amber-100 ring-1 ring-inset ring-amber-500/30';
        case 'python':
          return 'bg-indigo-500/20 text-indigo-200 ring-1 ring-inset ring-indigo-500/30';
        case 'json':
          return 'bg-teal-500/20 text-teal-200 ring-1 ring-inset ring-teal-500/30';
        case 'yaml':
        case 'yml':
          return 'bg-amber-500/20 text-amber-100 ring-1 ring-inset ring-amber-500/30';
        case 'html':
          return 'bg-rose-500/20 text-rose-200 ring-1 ring-inset ring-rose-500/30';
        default:
          return 'bg-slate-700/80 text-slate-200 ring-1 ring-inset ring-slate-600/50';
      }
    }

    switch (lang) {
      case 'ts':
      case 'tsx':
        return 'bg-blue-100 text-blue-800';
      case 'js':
      case 'jsx':
        return 'bg-yellow-100 text-yellow-800';
      case 'python':
        return 'bg-indigo-100 text-indigo-800';
      case 'go':
        return 'bg-cyan-100 text-cyan-800';
      case 'rust':
        return 'bg-orange-100 text-orange-800';
      case 'java':
        return 'bg-red-100 text-red-800';
      case 'c':
      case 'cpp':
        return 'bg-slate-200 text-slate-800';
      case 'bash':
      case 'sh':
      case 'shell':
        return 'bg-emerald-100 text-emerald-800';
      case 'json':
        return 'bg-teal-100 text-teal-800';
      case 'yaml':
      case 'yml':
        return 'bg-amber-100 text-amber-800';
      case 'html':
        return 'bg-rose-100 text-rose-800';
      case 'css':
      case 'scss':
        return 'bg-fuchsia-100 text-fuchsia-800';
      case 'sql':
        return 'bg-violet-100 text-violet-800';
      default:
        return 'bg-slate-200 text-slate-700';
    }
  })();

  const isDarkChrome = activeScreenTone === 'dark';
  const chromeShellClass = isDarkChrome
    ? 'border-zinc-700/80 bg-zinc-950'
    : 'border-slate-200 bg-white';
  const chromeHeaderClass = isDarkChrome
    ? 'border-zinc-700/80 bg-zinc-900/95'
    : 'border-slate-200 bg-slate-50';
  const chromeTitleClass = isDarkChrome ? 'text-zinc-100' : 'text-slate-800';
  const chromeFooterClass = isDarkChrome
    ? 'border-zinc-700/80 bg-zinc-900/95'
    : 'border-slate-200 bg-slate-50';
  const expandButtonClass = isDarkChrome
    ? 'border border-dashed border-zinc-600/80 bg-zinc-800/70 text-zinc-100 hover:border-violet-500/50 hover:bg-zinc-800 hover:text-violet-200'
    : 'border border-dashed border-slate-300 bg-white text-slate-700 shadow-sm hover:border-violet-400 hover:bg-violet-50 hover:text-violet-700';
  const iconButtonClass = isDarkChrome
    ? 'text-zinc-300 hover:bg-zinc-800 hover:text-violet-200'
    : 'text-slate-600 hover:bg-slate-200/80 hover:text-violet-700';

  const screenCodeBlock = (
    <CodeSyntaxBlock
      key={`code-${isExpanded ? 'full' : 'preview'}-${displayedLineCount}`}
      code={displayedCode}
      syntaxLanguage={syntaxLanguage}
      theme={activeScreenTone === 'light' ? oneLight : vscDarkPlus}
      customStyle={activeScreenTone === 'light' ? SCREEN_LIGHT_SYNTAX_STYLE : SCREEN_DARK_SYNTAX_STYLE}
      showLineNumbers
      wrapLongLines={false}
      forcePlain={!highlightDisplayed}
      tone={activeScreenTone}
      lockViewport={lockCollapsedViewport}
      fillParent={fillParentHeight && usesVirtualizedPlain && !lockCollapsedViewport}
      className={fillParentHeight && usesVirtualizedPlain && !lockCollapsedViewport ? 'h-full' : undefined}
    />
  );

  const printCodeBlock =
    enablePrintLightTheme && printMounted ? (
      shouldRenderHtmlDocument && safeHtmlSrcDoc ? (
        <iframe
          title={title ?? 'HTML preview'}
          srcDoc={safeHtmlSrcDoc}
          className="block w-full border-0 bg-white"
          style={{ minHeight: '320px' }}
          sandbox="allow-same-origin"
          referrerPolicy="no-referrer"
        />
      ) : (
        <CodeSyntaxBlock
          code={currentCode}
          syntaxLanguage={syntaxLanguage}
          theme={oneLight}
          customStyle={PRINT_SYNTAX_STYLE}
          showLineNumbers={false}
          wrapLongLines
          forcePlain={!highlightFullForPrint}
          tone="print"
          className="code-viewer-print-highlight"
        />
      )
    ) : null;

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-2xl border [direction:ltr] [unicode-bidi:isolate]',
        chromeShellClass,
        enablePrintLightTheme && 'print:border-slate-200 print:bg-white print:shadow-none',
        className
      )}
      dir="ltr"
    >
      <div
        dir={headerRtl ? 'rtl' : 'ltr'}
        className={cn(
          'flex shrink-0 items-center justify-between gap-3 px-3 py-2.5',
          chromeHeaderClass,
          'border-b',
          enablePrintLightTheme && 'no-print',
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className={cn('min-w-0 truncate text-xs font-semibold tracking-tight', chromeTitleClass)}>
            {title ?? 'Code Snippet'}
          </div>
          {titleMeta?.trim() ? (
            <span
              dir="ltr"
              className={cn(
                'shrink-0 truncate text-[10px] font-medium tracking-tight opacity-80 [unicode-bidi:isolate]',
                chromeTitleClass,
              )}
              title={titleMeta.trim()}
            >
              {titleMeta.trim()}
            </span>
          ) : null}
          {isEditable ? (
            <div className="shrink-0">
              <Select
                config={{
                  name: 'code-language-select',
                  label: '',
                }}
                options={availableLanguages}
                value={programmingLanguage}
                onValueChange={handleLanguageChange}
                size="sm"
                className="w-32"
              />
            </div>
          ) : (
            <span
              dir="ltr"
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide [unicode-bidi:isolate]',
                badgeClasses,
              )}
            >
              {shouldRenderHtmlDocument ? 'html' : programmingLanguage}
              {!highlightDisplayed && !shouldRenderHtmlDocument ? (
                <span className="normal-case font-normal tracking-normal opacity-70">· plain</span>
              ) : null}
            </span>
          )}
        </div>
        <div
          className="flex shrink-0 items-center gap-0.5"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {settingsCode ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn('h-8 w-8 shrink-0', iconButtonClass)}
              onClick={() => setSettingsOpen(true)}
              title="Show settings"
              aria-label="Show settings"
            >
              <Code className="h-4 w-4" />
            </Button>
          ) : null}
          <CopyContent content={currentCode} className={cn('h-8 w-8', iconButtonClass)} />
        </div>
      </div>
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col',
          enablePrintLightTheme && !isEditable && 'no-print',
        )}
      >
        <div
          className={cn(
            'min-h-0',
            fillParentHeight && 'flex-1',
            codeAreaOwnsNoScroll
              ? 'overflow-hidden'
              : scrollable
                ? 'overflow-auto'
                : 'overflow-visible',
          )}
          style={
            lockCollapsedViewport ? { maxHeight: collapsedViewportMaxHeightPx } : undefined
          }
        >
        {isEditable ? (
          <textarea
            ref={textareaRef}
            value={editableCode}
            onChange={(e) => handleCodeChange(e.target.value)}
            className={cn(
              'w-full text-slate-900 dark:text-slate-100',
              lightInnerBackgroundClassName,
              darkInnerBackgroundClassName,
              'font-mono text-sm leading-6 p-4',
              'border-0 outline-none resize-none',
              'focus:ring-0 focus:outline-none',
              'overflow-auto [direction:ltr] [unicode-bidi:isolate]',
            )}
            dir="ltr"
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
              whiteSpace: 'pre',
              wordBreak: 'normal',
              minHeight: '420px',
              direction: 'ltr',
              unicodeBidi: 'isolate',
            }}
            spellCheck={false}
          />
        ) : shouldRenderHtmlDocument ? (
          <HtmlDocumentPreview
            html={rawCode}
            title={title ?? 'HTML preview'}
            showCopy={false}
            className="rounded-none border-0"
          />
        ) : mounted ? (
          screenCodeBlock
        ) : (
          <pre
            dir="ltr"
            className={cn(
              'm-0 overflow-auto p-4 font-mono text-sm leading-6 text-slate-900 bg-[#fafafa] [direction:ltr] [unicode-bidi:isolate]',
              isAutoSyntaxTheme || isForcedDarkSyntax
                ? 'dark:bg-zinc-950 dark:text-zinc-100'
                : '',
            )}
          >
            <code>{displayedCode}</code>
          </pre>
        )}
        </div>
        {needsTruncation && (
          <div
            className={cn(
              'shrink-0 px-3 py-2',
              chromeFooterClass,
              'border-t',
              enablePrintLightTheme && 'no-print',
            )}
          >
            {!isExpanded ? (
              <button
                type="button"
                onClick={() => handleExpandToggle(true)}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200',
                  expandButtonClass,
                )}
              >
                <ChevronDown className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
                <span>
                  {totalLines > safeInitialLineNumbers
                    ? `Show all ${totalLines} lines`
                    : `Show full response (${Math.round(currentCode.length / 1024)} KB)`}
                  {!canSafelyHighlight(currentCode) ? ' (plain view)' : ''}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleExpandToggle(false)}
                className={cn(
                  'flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200',
                  expandButtonClass,
                )}
              >
                <ChevronUp className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
                <span>
                  {totalLines > safeInitialLineNumbers
                    ? `Collapse to first ${safeInitialLineNumbers} lines`
                    : 'Collapse preview'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
      {printCodeBlock ? (
        <div className="hidden min-h-0 flex-1 overflow-visible print:block">{printCodeBlock}</div>
      ) : null}

      {settingsCode ? (
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogContent className="flex max-h-[90vh] w-[96vw] max-w-[96vw] flex-col overflow-hidden sm:max-w-[96vw] lg:max-w-4xl">
            <DialogHeader>
              <DialogTitle>{settingsTitle}</DialogTitle>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-hidden">
              <CodeViewer
                code={settingsCode}
                programmingLanguage={settingsLanguage}
                title={settingsTitle}
                initialLineNumbers={40}
                className="h-full max-h-[min(70vh,640px)]"
              />
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
};

CodeViewer.displayName = 'CodeViewer';
