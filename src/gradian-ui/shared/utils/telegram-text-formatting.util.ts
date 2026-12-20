/**
 * Generic Telegram Markdown formatting helpers (classic Telegram Markdown).
 *
 * Bold            *Hello*
 * Italic          _Hello_
 * Underline       __Hello__
 * Strikethrough   ~Hello~
 * Bold+Italic     *_Hello_*
 * Bold+Underline  *__Hello__*
 * Inline code     `SELECT`
 * Code block      ``` … ```
 * Hyperlink       [Website](https://example.com)
 * User mention    [Alex](tg://user?id=123)
 * Blockquote      >Important note
 * Expandable      >Summary\n>Additional details||
 * Spoiler         ||Secret||
 */

export type TelegramTextMarks = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  spoiler?: boolean;
  code?: boolean;
};

export type TelegramInlineNode =
  | { type: 'text'; text: string; marks?: TelegramTextMarks }
  | { type: 'link'; href: string; children: TelegramInlineNode[] }
  | { type: 'mention'; userId: string; children: TelegramInlineNode[] };

export type TelegramBlockNode =
  | { type: 'paragraph'; children: TelegramInlineNode[] }
  | { type: 'codeBlock'; text: string; language?: string }
  | {
      type: 'blockquote';
      expandable?: boolean;
      /** One entry per quoted line (inline nodes). */
      lines: TelegramInlineNode[][];
    };

export type TelegramDocument = {
  blocks: TelegramBlockNode[];
};

function cleanMarks(marks?: TelegramTextMarks): TelegramTextMarks | undefined {
  if (!marks) return undefined;
  const next: TelegramTextMarks = {};
  if (marks.bold) next.bold = true;
  if (marks.italic) next.italic = true;
  if (marks.underline) next.underline = true;
  if (marks.strike) next.strike = true;
  if (marks.spoiler) next.spoiler = true;
  if (marks.code) next.code = true;
  return Object.keys(next).length > 0 ? next : undefined;
}

function mergeMarks(a: TelegramTextMarks, b: TelegramTextMarks): TelegramTextMarks {
  return {
    ...(a.bold || b.bold ? { bold: true } : {}),
    ...(a.italic || b.italic ? { italic: true } : {}),
    ...(a.underline || b.underline ? { underline: true } : {}),
    ...(a.strike || b.strike ? { strike: true } : {}),
    ...(a.spoiler || b.spoiler ? { spoiler: true } : {}),
    ...(a.code || b.code ? { code: true } : {}),
  };
}

function pushText(out: TelegramInlineNode[], text: string, marks: TelegramTextMarks) {
  if (!text) return;
  const cleaned = cleanMarks(marks);
  const last = out[out.length - 1];
  if (
    last?.type === 'text' &&
    JSON.stringify(last.marks ?? {}) === JSON.stringify(cleaned ?? {})
  ) {
    last.text += text;
    return;
  }
  out.push(cleaned ? { type: 'text', text, marks: cleaned } : { type: 'text', text });
}

type DelimSpec = { open: string; close: string; mark: keyof TelegramTextMarks };

/** Longer delimiters first so `__` / `||` win over `_`. */
const INLINE_DELIMS: DelimSpec[] = [
  { open: '||', close: '||', mark: 'spoiler' },
  { open: '__', close: '__', mark: 'underline' },
  { open: '*', close: '*', mark: 'bold' },
  { open: '_', close: '_', mark: 'italic' },
  { open: '~', close: '~', mark: 'strike' },
];

function findClosing(src: string, from: number, close: string): number {
  const idx = src.indexOf(close, from);
  return idx;
}

function parseLinkOrMention(
  src: string,
  start: number,
): { node: TelegramInlineNode; end: number } | null {
  if (src[start] !== '[') return null;
  const labelEnd = src.indexOf(']', start + 1);
  if (labelEnd < 0 || src[labelEnd + 1] !== '(') return null;
  const hrefEnd = src.indexOf(')', labelEnd + 2);
  if (hrefEnd < 0) return null;
  const label = src.slice(start + 1, labelEnd);
  const href = src.slice(labelEnd + 2, hrefEnd);
  const children = parseInlineSegment(label, {});
  const mentionMatch = href.match(/^tg:\/\/user\?id=(\d+)$/i);
  if (mentionMatch) {
    return {
      node: { type: 'mention', userId: mentionMatch[1], children },
      end: hrefEnd + 1,
    };
  }
  return {
    node: { type: 'link', href, children },
    end: hrefEnd + 1,
  };
}

function parseInlineSegment(src: string, base: TelegramTextMarks): TelegramInlineNode[] {
  const out: TelegramInlineNode[] = [];
  let i = 0;
  while (i < src.length) {
    // Inline code — atomic
    if (src[i] === '`' && src.slice(i, i + 3) !== '```') {
      const end = src.indexOf('`', i + 1);
      if (end > i) {
        pushText(out, src.slice(i + 1, end), mergeMarks(base, { code: true }));
        i = end + 1;
        continue;
      }
    }

    // Link / mention
    if (src[i] === '[') {
      const link = parseLinkOrMention(src, i);
      if (link) {
        if (Object.keys(base).length > 0) {
          // Propagate outer marks onto leaf text inside link/mention.
          const withMarks = applyMarksToInlines(link.node.type === 'link' || link.node.type === 'mention'
            ? link.node.children
            : [], base);
          if (link.node.type === 'link') {
            out.push({ type: 'link', href: link.node.href, children: withMarks });
          } else if (link.node.type === 'mention') {
            out.push({ type: 'mention', userId: link.node.userId, children: withMarks });
          }
        } else {
          out.push(link.node);
        }
        i = link.end;
        continue;
      }
    }

    // Emphasis delimiters
    let matched = false;
    for (const delim of INLINE_DELIMS) {
      if (!src.startsWith(delim.open, i)) continue;
      // Avoid treating `__` as italic `_` — already ordered.
      if (delim.open === '_' && src.startsWith('__', i)) continue;
      if (delim.open === '*' && src.startsWith('**', i)) {
        // Telegram bold is single *; tolerate legacy ** as bold.
        const endLegacy = findClosing(src, i + 2, '**');
        if (endLegacy > i + 2) {
          const inner = parseInlineSegment(src.slice(i + 2, endLegacy), mergeMarks(base, { bold: true }));
          out.push(...inner);
          i = endLegacy + 2;
          matched = true;
          break;
        }
      }
      const closeAt = findClosing(src, i + delim.open.length, delim.close);
      if (closeAt < 0) continue;
      const inner = parseInlineSegment(
        src.slice(i + delim.open.length, closeAt),
        mergeMarks(base, { [delim.mark]: true }),
      );
      out.push(...inner);
      i = closeAt + delim.close.length;
      matched = true;
      break;
    }
    if (matched) continue;

    // Plain run until next special
    let j = i + 1;
    while (j < src.length) {
      const ch = src[j];
      if (
        ch === '`' ||
        ch === '[' ||
        ch === '*' ||
        ch === '_' ||
        ch === '~' ||
        (ch === '|' && src[j + 1] === '|')
      ) {
        break;
      }
      j += 1;
    }
    pushText(out, src.slice(i, j), base);
    i = j;
  }
  return out.length > 0 ? out : [];
}

function applyMarksToInlines(
  nodes: TelegramInlineNode[],
  marks: TelegramTextMarks,
): TelegramInlineNode[] {
  return nodes.map((node) => {
    if (node.type === 'text') {
      return {
        type: 'text',
        text: node.text,
        marks: cleanMarks(mergeMarks(node.marks ?? {}, marks)),
      };
    }
    if (node.type === 'link') {
      return { ...node, children: applyMarksToInlines(node.children, marks) };
    }
    return { ...node, children: applyMarksToInlines(node.children, marks) };
  });
}

function parseCodeFence(
  lines: string[],
  start: number,
): { block: TelegramBlockNode; next: number } | null {
  const open = lines[start]?.match(/^```(\w+)?\s*$/);
  if (!open) return null;
  const language = open[1] || undefined;
  const body: string[] = [];
  let i = start + 1;
  while (i < lines.length && !/^```\s*$/.test(lines[i])) {
    body.push(lines[i]);
    i += 1;
  }
  return {
    block: { type: 'codeBlock', text: body.join('\n'), language },
    next: Math.min(i + 1, lines.length),
  };
}

/** Parse a single line of Telegram inline markup (no block structure). */
export function parseTelegramInlineLine(line: string): TelegramInlineNode[] {
  const nodes = parseInlineSegment(String(line ?? ''), {});
  return nodes.length > 0 ? nodes : [{ type: 'text', text: '' }];
}

/**
 * Parse a Telegram-markdown string into a block document.
 */
export function parseTelegramText(source: string): TelegramDocument {
  const text = String(source ?? '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const blocks: TelegramBlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const fence = parseCodeFence(lines, i);
    if (fence) {
      blocks.push(fence.block);
      i = fence.next;
      continue;
    }

    if (/^>\s?/.test(lines[i])) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      let expandable = false;
      const last = quoteLines[quoteLines.length - 1] ?? '';
      if (last.endsWith('||')) {
        expandable = true;
        quoteLines[quoteLines.length - 1] = last.slice(0, -2);
      }
      blocks.push({
        type: 'blockquote',
        expandable,
        lines: quoteLines.map((line) => parseInlineSegment(line, {})),
      });
      continue;
    }

    blocks.push({
      type: 'paragraph',
      children: parseInlineSegment(lines[i], {}),
    });
    i += 1;
  }

  if (blocks.length === 0) {
    blocks.push({ type: 'paragraph', children: [{ type: 'text', text: '' }] });
  }
  return { blocks };
}

function wrapTelegram(text: string, marks?: TelegramTextMarks): string {
  let out = text;
  if (!marks) return out;
  if (marks.code) return `\`${out}\``;
  // Innermost → outermost (inverse of parse preference for nested wraps).
  if (marks.italic) out = `_${out}_`;
  if (marks.underline) out = `__${out}__`;
  if (marks.strike) out = `~${out}~`;
  if (marks.spoiler) out = `||${out}||`;
  if (marks.bold) out = `*${out}*`;
  return out;
}

function serializeInlines(nodes: TelegramInlineNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text') return wrapTelegram(node.text, node.marks);
      if (node.type === 'link') {
        return `[${serializeInlines(node.children)}](${node.href})`;
      }
      return `[${serializeInlines(node.children)}](tg://user?id=${node.userId})`;
    })
    .join('');
}

/**
 * Serialize a Telegram document back to classic Telegram Markdown.
 */
export function serializeTelegramText(doc: TelegramDocument): string {
  const lines: string[] = [];
  for (const block of doc.blocks) {
    if (block.type === 'paragraph') {
      lines.push(serializeInlines(block.children));
      continue;
    }
    if (block.type === 'codeBlock') {
      const lang = block.language ?? '';
      lines.push(`\`\`\`${lang}`);
      lines.push(block.text);
      lines.push('```');
      continue;
    }
    block.lines.forEach((lineNodes, index) => {
      let line = `>${serializeInlines(lineNodes)}`;
      if (block.expandable && index === block.lines.length - 1) line += '||';
      lines.push(line);
    });
  }
  return lines.join('\n').replace(/\n+$/, '');
}

/**
 * Wrap plain text with a single Telegram mark (for editors / toolbars).
 */
export function wrapTelegramMark(
  text: string,
  mark: keyof TelegramTextMarks,
): string {
  const src = String(text ?? '');
  switch (mark) {
    case 'bold':
      return `*${src}*`;
    case 'italic':
      return `_${src}_`;
    case 'underline':
      return `__${src}__`;
    case 'strike':
      return `~${src}~`;
    case 'spoiler':
      return `||${src}||`;
    case 'code':
      return `\`${src}\``;
    default:
      return src;
  }
}

export function wrapTelegramLink(label: string, href: string): string {
  return `[${label}](${href})`;
}

/**
 * Flatten telegram inlines into plain marked text nodes (links become labeled text + href mark via markdown).
 * Useful when embedding into letter-style text nodes.
 */
export function telegramInlinesToPlainMarkedText(nodes: TelegramInlineNode[]): string {
  return serializeInlines(nodes);
}

/**
 * Convert a single paragraph's telegram inlines into a simple list of
 * `{ text, marks }` for hosts that only support emphasis marks (no links).
 * Links/mentions are flattened to their label text.
 */
export function flattenTelegramInlinesToTextMarks(
  nodes: TelegramInlineNode[],
): Array<{ text: string; marks?: TelegramTextMarks }> {
  const out: Array<{ text: string; marks?: TelegramTextMarks }> = [];
  const walk = (list: TelegramInlineNode[]) => {
    for (const node of list) {
      if (node.type === 'text') {
        if (!node.text) continue;
        out.push({ text: node.text, marks: cleanMarks(node.marks) });
        continue;
      }
      walk(node.children);
    }
  };
  walk(nodes);
  return out.length > 0 ? out : [{ text: '' }];
}
