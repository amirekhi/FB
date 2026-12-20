/**
 * Ensure full HTML documents render via CodeViewer / HtmlDocumentPreview.
 * ReactMarkdown uses skipHtml, so unfenced `<!DOCTYPE html>` shows as raw tags.
 */

const HTML_DOCUMENT_PATTERN = /<!DOCTYPE\s+html\b[\s\S]*?<\/html\s*>/gi;

type HtmlDocMatch = { start: number; end: number; html: string };

type FenceRange = {
  openStart: number;
  bodyStart: number;
  bodyEnd: number;
  closeEnd: number;
  indent: string;
  marker: string;
  info: string;
};

function chooseFenceMarker(content: string): string {
  const longest = (content.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

function wrapHtmlDocumentFence(html: string): string {
  const trimmed = html.trim();
  const marker = chooseFenceMarker(trimmed);
  return `${marker}html\n${trimmed}\n${marker}`;
}

function rebuildFence(info: string, body: string): string {
  const trimmed = body.replace(/^\n+/, '').replace(/\n+$/, '');
  if (!trimmed) return '';
  const marker = chooseFenceMarker(`${info}\n${trimmed}`);
  return `${marker}${info}\n${trimmed}\n${marker}`;
}

function isHtmlFenceInfo(info: string): boolean {
  const token = info.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return token === 'html';
}

function positionInRanges(pos: number, ranges: Array<{ start: number; end: number }>): boolean {
  return ranges.some((r) => pos >= r.start && pos < r.end);
}

function findHtmlDocuments(markdown: string): HtmlDocMatch[] {
  const docs: HtmlDocMatch[] = [];
  HTML_DOCUMENT_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HTML_DOCUMENT_PATTERN.exec(markdown)) !== null) {
    docs.push({
      start: match.index,
      end: match.index + match[0].length,
      html: match[0],
    });
  }
  return docs;
}

/**
 * Fence ranges whose openers are not inside an HTML document
 * (so ``` inside `<body>` does not start a markdown fence).
 */
function findFenceRanges(markdown: string, htmlDocs: HtmlDocMatch[]): FenceRange[] {
  const ranges: FenceRange[] = [];
  const skip = htmlDocs.map((d) => ({ start: d.start, end: d.end }));
  const openRe = /(^|\n)([ \t]{0,3})(`{3,}|~{3,})([^\n]*)\n/g;
  let cursor = 0;

  while (cursor < markdown.length) {
    openRe.lastIndex = cursor;
    const openMatch = openRe.exec(markdown);
    if (!openMatch) break;

    const openStart = openMatch.index + openMatch[1]!.length;
    if (positionInRanges(openStart, skip)) {
      cursor = openStart + 1;
      continue;
    }

    const indent = openMatch[2] ?? '';
    const marker = openMatch[3]!;
    const info = openMatch[4] ?? '';
    const bodyStart = openMatch.index + openMatch[0].length;
    const closeRe = new RegExp(
      `\\n${indent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${marker[0]!.repeat(marker.length)}[ \\t]*(?=\\n|$)`,
    );

    // Search for close, but ignore closes that fall inside HTML docs
    let searchFrom = bodyStart;
    let bodyEnd = -1;
    let closeEnd = -1;
    while (searchFrom < markdown.length) {
      const slice = markdown.slice(searchFrom);
      const closeMatch = closeRe.exec(slice);
      if (!closeMatch) break;
      const absCloseNewline = searchFrom + closeMatch.index;
      const absCloseStart = absCloseNewline + 1; // after \n
      if (positionInRanges(absCloseStart, skip)) {
        searchFrom = absCloseStart + 1;
        continue;
      }
      bodyEnd = absCloseNewline;
      closeEnd = searchFrom + closeMatch.index + closeMatch[0].length;
      break;
    }

    if (bodyEnd < 0) {
      // Unclosed fence — body runs to EOF (or through HTML if present)
      ranges.push({
        openStart,
        bodyStart,
        bodyEnd: markdown.length,
        closeEnd: markdown.length,
        indent,
        marker,
        info,
      });
      break;
    }

    ranges.push({
      openStart,
      bodyStart,
      bodyEnd,
      closeEnd,
      indent,
      marker,
      info,
    });
    cursor = closeEnd;
  }

  return ranges;
}

function findEnclosingFence(doc: HtmlDocMatch, fences: FenceRange[]): FenceRange | null {
  return (
    fences.find((f) => doc.start >= f.bodyStart && doc.end <= f.bodyEnd) ?? null
  );
}

/** Split markdown into text vs fenced code segments (``` / ~~~). Exported for tests. */
export function splitMarkdownFenceSegments(
  markdown: string,
): Array<
  | { type: 'text'; value: string }
  | {
      type: 'fence';
      open: string;
      info: string;
      body: string;
      close: string;
      raw: string;
    }
> {
  const htmlDocs = findHtmlDocuments(markdown);
  const fences = findFenceRanges(markdown, htmlDocs);
  const segments: Array<
    | { type: 'text'; value: string }
    | {
        type: 'fence';
        open: string;
        info: string;
        body: string;
        close: string;
        raw: string;
      }
  > = [];
  let cursor = 0;
  for (const fence of fences) {
    if (fence.openStart > cursor) {
      segments.push({ type: 'text', value: markdown.slice(cursor, fence.openStart) });
    }
    const open = `${fence.indent}${fence.marker}${fence.info}`;
    const close =
      fence.closeEnd > fence.bodyEnd
        ? markdown.slice(fence.bodyEnd + 1, fence.closeEnd)
        : '';
    segments.push({
      type: 'fence',
      open,
      info: fence.info,
      body: markdown.slice(fence.bodyStart, fence.bodyEnd),
      close,
      raw: markdown.slice(fence.openStart, fence.closeEnd),
    });
    cursor = fence.closeEnd;
  }
  if (cursor < markdown.length) {
    segments.push({ type: 'text', value: markdown.slice(cursor) });
  }
  return segments;
}

/**
 * Wrap bare / mis-fenced `<!DOCTYPE html>…</html>` blocks as ```html fences
 * so they render as sandboxed document previews.
 */
export function fenceUnfencedHtmlDocuments(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') {
    return markdown;
  }
  if (!/<!DOCTYPE\s+html\b/i.test(markdown)) {
    return markdown;
  }

  let result = markdown;
  const maxPasses = 8;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    const docs = findHtmlDocuments(result);
    if (docs.length === 0) {
      break;
    }

    const fences = findFenceRanges(result, docs);
    const target = docs.find((doc) => {
      const enclosing = findEnclosingFence(doc, fences);
      return !enclosing || !isHtmlFenceInfo(enclosing.info);
    });

    if (!target) {
      break;
    }

    const enclosing = findEnclosingFence(target, fences);
    const wrapped = wrapHtmlDocumentFence(target.html);

    if (!enclosing) {
      const beforeChar = result[target.start - 1];
      const afterChar = result[target.end];
      const lead = beforeChar && beforeChar !== '\n' ? '\n\n' : '\n';
      const trail = afterChar && afterChar !== '\n' ? '\n\n' : '\n';
      result = `${result.slice(0, target.start)}${lead}${wrapped}${trail}${result.slice(target.end)}`;
      continue;
    }

    const before = result.slice(enclosing.bodyStart, target.start).trimEnd();
    const after = result.slice(target.end, enclosing.bodyEnd).trimStart();
    const parts: string[] = [];
    if (before) {
      parts.push(rebuildFence(enclosing.info, before));
    }
    parts.push(wrapped);
    if (after) {
      parts.push(rebuildFence(enclosing.info, after));
    }

    result = `${result.slice(0, enclosing.openStart)}${parts.join('\n\n')}${result.slice(enclosing.closeEnd)}`;
  }

  return result;
}
