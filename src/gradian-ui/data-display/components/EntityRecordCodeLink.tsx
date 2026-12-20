'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { Button } from '@/components/ui/button';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

const DEFAULT_HIGHLIGHT_CLASS = 'bg-yellow-300 text-slate-900 rounded px-0.5';

/** Shared hit target + chrome for copy / open — circle, same as CopyContent. */
export const ENTITY_RECORD_ACTION_BUTTON_CLASS =
  'h-5 w-5 min-h-5 min-w-5 shrink-0 rounded-full p-0 text-slate-500 opacity-80 transition-colors hover:bg-slate-100 hover:text-slate-700 hover:opacity-100 focus:ring-0 focus-visible:ring-0 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200 print:hidden';

export const ENTITY_RECORD_ACTION_ICON_CLASS = 'h-3 w-3';

const ACTION_BUTTON_CLASS = ENTITY_RECORD_ACTION_BUTTON_CLASS;
const ACTION_ICON_CLASS = ENTITY_RECORD_ACTION_ICON_CLASS;

export interface EntityRecordCodeLinkProps {
  code: string | number;
  href?: string;
  className?: string;
  highlightQuery?: string;
  highlightClassName?: string;
  stopPropagation?: boolean;
  size?: 'sm' | 'md';
  /**
   * Where copy / open-in-new-tab sit relative to the code.
   * Default `auto`: actions sit immediately after the LTR code when the row has room;
   * they wrap under the code when the container is too narrow (flex-wrap).
   * `inline` forces the same after-code cluster without preferring a column stack.
   * `below` always stacks actions under the code.
   */
  actionsPlacement?: 'auto' | 'below' | 'inline';
  /**
   * Keep the code on one line (no mid-token break). Actions stay inline when possible.
   * Prefer this in dense tables (e.g. task inbox) where wrapping the code looks wrong.
   */
  nowrap?: boolean;
  /** Dark headers (detail page) use light cyan text. `muted` is for secondary values such as record id. */
  tone?: 'default' | 'onDark' | 'muted';
}

export const EntityRecordCodeLink: React.FC<EntityRecordCodeLinkProps> = ({
  code,
  href,
  className,
  highlightQuery,
  highlightClassName = DEFAULT_HIGHLIGHT_CLASS,
  stopPropagation = false,
  size = 'sm',
  actionsPlacement = 'auto',
  nowrap = false,
  tone = 'default',
}) => {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const openInNewTabLabel = getT(
    TRANSLATION_KEYS.BARCODE_SCANNER_OPEN_IN_NEW_TAB,
    language ?? undefined,
    defaultLang,
  );

  const codeString = String(code).trim();
  if (!codeString) return null;

  const label = highlightQuery
    ? renderHighlightedText(codeString, highlightQuery, highlightClassName)
    : codeString;

  const codeTextClass = cn(
    // Default: never truncate; break long unbroken tokens so the full code stays visible.
    // `nowrap`: keep a single line (dense tables); cell overflow may clip very long codes.
    'font-mono font-bold tracking-tight min-w-0 max-w-full [unicode-bidi:isolate]',
    nowrap ? 'whitespace-nowrap' : 'whitespace-normal break-all',
    tone === 'onDark'
      ? 'text-cyan-300 hover:text-cyan-200'
      : tone === 'muted'
        ? 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
        : 'text-cyan-600 dark:text-cyan-300 hover:text-cyan-500 dark:hover:text-cyan-200',
    size === 'sm' ? 'text-sm' : 'text-base sm:text-lg',
  );

  const toneActionClass =
    tone === 'onDark'
      ? 'text-cyan-300/80 hover:bg-white/10 hover:text-cyan-200 dark:hover:bg-white/10'
      : tone === 'muted'
        ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
        : undefined;

  const stopIfNeeded = (e: React.SyntheticEvent) => {
    if (stopPropagation) e.stopPropagation();
  };

  const openInNewTab = (e: React.MouseEvent) => {
    if (!href) return;
    e.preventDefault();
    e.stopPropagation();
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const handleMiddleClick = (e: React.MouseEvent) => {
    if (!href || e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const stackBelow = actionsPlacement === 'below';
  // `auto` + `inline`: keep copy / open immediately after the LTR code when width allows;
  // flex-wrap drops the actions under the code when the cell is too narrow.
  const preferInline = !stackBelow;

  const actionPanel = (
    <span
      className={cn(
        'flex shrink-0 items-center gap-0.5 print:hidden',
        stackBelow ? 'w-full justify-start' : undefined,
      )}
      onClick={stopIfNeeded}
      onMouseDown={stopIfNeeded}
    >
      <CopyContent
        content={codeString}
        iconClassName={ACTION_ICON_CLASS}
        className={cn(ACTION_BUTTON_CLASS, toneActionClass)}
      />
      {href ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(ACTION_BUTTON_CLASS, toneActionClass)}
          title={openInNewTabLabel}
          aria-label={openInNewTabLabel}
          onClick={openInNewTab}
          onMouseDown={(e) => {
            e.preventDefault();
            stopIfNeeded(e);
          }}
        >
          <ExternalLink className={ACTION_ICON_CLASS} aria-hidden />
        </Button>
      ) : null}
    </span>
  );

  const codeNode = href ? (
    <Link
      href={href}
      // List/card tables can render dozens of these in view; default Link prefetch
      // storms RSC payloads (`?_rsc=`) on scroll. Navigate still works on click.
      prefetch={false}
      className={cn(codeTextClass, 'underline-offset-2 hover:underline')}
      title={codeString}
      dir="ltr"
      onClick={stopIfNeeded}
      onMouseDown={(e) => {
        handleMiddleClick(e);
        if (e.button !== 1) stopIfNeeded(e);
      }}
      onAuxClick={handleMiddleClick}
    >
      {label}
    </Link>
  ) : (
    <span className={codeTextClass} title={codeString} dir="ltr">
      {label}
    </span>
  );

  return (
    <span
      className={cn(
        'inline-flex max-w-full min-w-0',
        // Force LTR cluster so actions stay immediately after/under the code in RTL and LTR pages.
        preferInline
          ? cn(
              'flex-row items-center gap-1',
              nowrap ? 'flex-nowrap' : 'flex-wrap',
            )
          : 'w-full flex-col items-stretch gap-0.5',
        className,
      )}
      dir="ltr"
      {...(stopPropagation ? { 'data-inhibit-dynamic-card-view': true } : {})}
    >
      {codeNode}
      {actionPanel}
    </span>
  );
};

EntityRecordCodeLink.displayName = 'EntityRecordCodeLink';
