/**
 * Crepe top-bar / selection toolbar buttons are icon-only with no native titles.
 * After the editor mounts, stamp `title` + `aria-label` from SVG fingerprints
 * (index order is unreliable with optional Latex/AI and RTL flex reverse).
 */

import { CREPE_HEADING_OPTIONS } from './crepe-heading-commands';
import { GRADIAN_DASHBOARD_COMPONENT_ICON } from './gradian-entity-link/gradian-dashboard-component-icon';
import { GRADIAN_LINK_TO_RECORD_ICON } from './gradian-entity-link/gradian-link-to-record-icon';
import {
  boldIcon as selectionBoldIcon,
  italicIcon as selectionItalicIcon,
  strikethroughIcon as selectionStrikeIcon,
  codeIcon as selectionCodeIcon,
  linkIcon as selectionLinkIcon,
  latexIcon as selectionLatexIcon,
  aiIcon as selectionAiIcon,
} from './crepe-toolbar-feature-config';

/** Fallback only when an icon fingerprint does not match. */
const TOP_BAR_ITEM_TOOLTIPS = [
  'Bold',
  'Italic',
  'Strikethrough',
  'Inline code',
  'Bullet list',
  'Ordered list',
  'Task list',
  'Link',
  'Image',
  'Table',
  'Code block',
  'Math block',
  'Quote',
  'Divider',
  'Align left',
  'Align center',
  'Align right',
  'Link to record',
  'Dashboard component',
] as const;

const SELECTION_TOOLBAR_FALLBACK_TOOLTIPS = [
  ...CREPE_HEADING_OPTIONS.map((option) =>
    option.level === null ? 'Paragraph' : `Heading ${option.level}`,
  ),
  'Bold',
  'Italic',
  'Strikethrough',
  'Inline code',
  'Inline math',
  'Link',
  'Edit with AI',
  'Align left',
  'Align center',
  'Align right',
  'Link to record',
  'Dashboard component',
] as const;

/**
 * Unique path/prefix → tooltip. Longer / more specific needles first so
 * overlapping paths (align variants, shared math glyph) do not mis-label.
 */
const ICON_TOOLTIPS: ReadonlyArray<{ needle: string; label: string }> = [
  { needle: fingerprint(GRADIAN_LINK_TO_RECORD_ICON), label: 'Link to record' },
  {
    needle: fingerprint(GRADIAN_DASHBOARD_COMPONENT_ICON),
    label: 'Dashboard component',
  },
  // Align: share a long common prefix — match distinctive short-line widths.
  { needle: 'H13.75C13.9625 15.125', label: 'Align left' },
  { needle: 'H15.75C15.9625 15.125', label: 'Align center' },
  { needle: 'M10.25 8.875C10.0375', label: 'Align right' },
  { needle: fingerprint(selectionAiIcon), label: 'Edit with AI' },
  { needle: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1', label: 'Edit with AI' },
  { needle: fingerprint(selectionBoldIcon), label: 'Bold' },
  { needle: fingerprint(selectionItalicIcon), label: 'Italic' },
  { needle: fingerprint(selectionStrikeIcon), label: 'Strikethrough' },
  { needle: fingerprint(selectionCodeIcon), label: 'Inline code' },
  { needle: fingerprint(selectionLinkIcon), label: 'Link' },
  // Math glyph is shared by top-bar "Math block" and selection "Inline math"
  // — resolved in labelFromIcon via toolbar vs top-bar context.
  { needle: fingerprint(selectionLatexIcon), label: '__MATH__' },
  { needle: 'M7 19v-.808L13.096 12', label: '__MATH__' },
  // Top-bar / Crepe defaults
  { needle: 'M8.85758 18.625', label: 'Bold' },
  { needle: 'M6.29811 18.625', label: 'Italic' },
  { needle: 'M3.25 13.7404', label: 'Strikethrough' },
  { needle: 'M9.4 16.6L4.8 12L9.4 7.4', label: 'Inline code' },
  { needle: 'M17.0385 19.5003', label: 'Link' },
  { needle: 'M3 3h18a1 1 0 0 1 1 1v16', label: 'Code block' },
  { needle: 'M20 3H5C3.9 3 3 3.9 3 5V19', label: 'Table' },
  { needle: 'M19 5V19H5V5H19', label: 'Image' },
  { needle: 'M7.17 17C7.68 17', label: 'Quote' },
  { needle: 'M5.66936 16.3389', label: 'Task list' },
  { needle: 'M4 10.5C3.17 10.5', label: 'Bullet list' },
  { needle: 'M4.5 16H2.5C2.22 16', label: 'Ordered list' },
  { needle: 'M19 13H5C4.45 13', label: 'Divider' },
  { needle: 'M4 4h7v7H4V4z', label: 'Dashboard component' },
  { needle: 'M23 12l-2.44-2.79', label: 'Link to record' },
];

function fingerprint(svg: string): string {
  const path = svg.match(/<path[^>]*\sd=["']([^"']+)["']/i)?.[1];
  if (path && path.length >= 12) {
    return path.slice(0, 48);
  }
  return svg.replace(/\s+/g, ' ').trim().slice(0, 64);
}

function stamp(el: Element, label: string) {
  if (!(el instanceof HTMLElement)) return;
  el.setAttribute('title', label);
  el.setAttribute('aria-label', label);
  el.removeAttribute('data-gradian-ai');
}

function resolveMathLabel(el: Element): string {
  return el.closest('.milkdown-toolbar') ? 'Inline math' : 'Math block';
}

function labelFromIcon(el: Element): string | null {
  const html = el.innerHTML;
  for (const { needle, label } of ICON_TOOLTIPS) {
    if (needle && html.includes(needle)) {
      return label === '__MATH__' ? resolveMathLabel(el) : label;
    }
  }

  const headingText = el.querySelector('svg text')?.textContent?.trim();
  if (headingText) {
    if (headingText === 'Text') return 'Paragraph';
    const level = headingText.match(/^H([1-6])$/i)?.[1];
    if (level) return `Heading ${level}`;
  }

  return null;
}

/** Idempotent: safe to call after create and after top-bar / toolbar re-renders. */
export function annotateCrepeEditorTooltips(root: HTMLElement | null | undefined) {
  if (!root) return;

  const topBar = root.querySelector('.milkdown-top-bar');
  if (topBar) {
    const heading = topBar.querySelector('.top-bar-heading-button');
    if (heading) stamp(heading, 'Text style');

    topBar.querySelectorAll('.top-bar-item').forEach((el, index) => {
      const fromIcon = labelFromIcon(el);
      const label = fromIcon ?? TOP_BAR_ITEM_TOOLTIPS[index];
      if (label) stamp(el, label);
    });
  }

  const toolbar = root.querySelector('.milkdown-toolbar');
  if (toolbar) {
    toolbar.querySelectorAll('.toolbar-item').forEach((el, index) => {
      const fromIcon = labelFromIcon(el);
      const label = fromIcon ?? SELECTION_TOOLBAR_FALLBACK_TOOLTIPS[index];
      if (label) stamp(el, label);
    });
  }
}
