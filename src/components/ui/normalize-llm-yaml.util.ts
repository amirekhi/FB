/**
 * Coerce common LLM YAML mistakes before `js-yaml` load.
 *
 * Models often emit markdown `*` / `+` bullets inside ```ui YAML fences.
 * `js-yaml` treats `* id:` as an alias (`*name`) and throws:
 * "name of an alias node must contain at least one character".
 *
 * Real YAML aliases are `*anchorName` with no space after `*`; markdown
 * bullets are `* item` / `+ item` with whitespace — only those are rewritten.
 *
 * Also repairs frequent UI-fence failures with Persian / mixed copy:
 * - leaked ``` fence openers inside the body
 * - trailing markdown (`##`, `***`, nested fences) when the model forgot ```
 * - unquoted scalars containing `: ` (parsed as nested mappings)
 * - unterminated quoted scalars on a single line
 */

const MAPPING_LINE_RE =
  /^([ \t]*(?:-[ \t]+)?)([A-Za-z_][\w-]*)\s*:\s+(.*)$/;
const BLOCK_SCALAR_RE =
  /^[ \t]*(?:-[ \t]+)?[A-Za-z_][\w-]*\s*:\s+[|>][+-]?(?:[ \t]+.*)?$/;

/** Markdown / fence noise that means "YAML ended; prose started". */
const TRAILING_MARKDOWN_LEAK_RE =
  /^(?:#{1,6}\s+\S|\*{3,}\s*$|-{3,}\s*$|`{3,})/;

/**
 * Models often restart the whole markdown pack mid-fence as a long `# Title…`
 * "comment" (even indented under a list item). Real YAML comments are short.
 */
const DOCUMENT_RESTART_HASH_COMMENT_RE =
  /^\s*#\s+(?![ \t]*$)(?![a-z][\w-]*\s*$).{12,}/;

function leadingWhitespaceWidth(line: string): number {
  const match = line.match(/^[ \t]*/);
  return match ? match[0].length : 0;
}

function looksLikeYamlContinuation(trimmed: string): boolean {
  return /^(?:-\s+\S|[A-Za-z_][\w-]*\s*:)/.test(trimmed);
}

function nextNonEmptyLineContinuesYaml(lines: string[], fromIndex: number): boolean {
  for (let j = fromIndex + 1; j < lines.length; j += 1) {
    const trimmed = lines[j]!.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) continue;
    return looksLikeYamlContinuation(trimmed);
  }
  return false;
}

function looksLikeDocumentRestartLine(trimmed: string): boolean {
  if (!trimmed) return false;
  if (TRAILING_MARKDOWN_LEAK_RE.test(trimmed)) return true;
  if (DOCUMENT_RESTART_HASH_COMMENT_RE.test(trimmed)) return true;
  // Second pack heading leaked without ## (common FA H1 titles).
  if (/^(?:بسته|Value Proposition|Executive summary)\b/i.test(trimmed)) return true;
  return false;
}

function isAlreadyQuotedYamlScalar(value: string): boolean {
  const trimmed = value.trimEnd();
  if (trimmed.length < 2) return false;
  const q = trimmed[0];
  return (q === '"' || q === "'") && trimmed[trimmed.length - 1] === q;
}

function needsYamlScalarQuotes(value: string): boolean {
  const trimmed = value.trimEnd();
  if (!trimmed) return false;
  if (isAlreadyQuotedYamlScalar(trimmed)) return false;
  if (/^[|>][+-]?$/.test(trimmed)) return false;
  if (/^[[{]/.test(trimmed)) return false;
  if (trimmed === '%') return true;
  // Ambiguous: "Title: subtitle" becomes a nested mapping without quotes.
  return /:\s/.test(trimmed);
}

function quoteYamlPlainScalar(value: string): string {
  const trailingWs = value.match(/[ \t]+$/)?.[0] ?? '';
  const core = trailingWs ? value.slice(0, -trailingWs.length) : value;
  if (core.includes('"') && !core.includes("'")) {
    return `'${core}'${trailingWs}`;
  }
  const escaped = core.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"${trailingWs}`;
}

/** Drop echoed ```ui … / ```yaml openers the model pasted into the body. */
function stripLeadingFenceNoise(source: string): string {
  let text = source.replace(/^\uFEFF/, '');
  // Allow blank lines before a leaked fence opener.
  while (/^(?:[ \t]*\r?\n)*[ \t]*```[^\n]*\r?\n/.test(text)) {
    text = text.replace(/^(?:[ \t]*\r?\n)*[ \t]*```[^\n]*\r?\n/, '');
  }
  text = text.replace(/^(?:[ \t]*\r?\n)*[ \t]*```[ \t]*(?:\r?\n|$)/, '');
  return text;
}

/**
 * Cut at the first markdown / document-restart leak after YAML has started.
 * Fixes unclosed ```ui persona fences that swallow ## Golden Circle + next fence,
 * and mid-list `# بسته …` restarts that break radar / persona YAML.
 */
function stripTrailingMarkdownLeak(source: string): string {
  const lines = source.split('\n');
  let sawYamlKey = false;
  let cut = lines.length;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^[A-Za-z_][\w-]*\s*:/.test(trimmed) || /^-\s+/.test(trimmed)) {
      sawYamlKey = true;
    }

    if (!sawYamlKey) continue;

    const indent = leadingWhitespaceWidth(line);
    // Long `# Title…` restarts may be indented under a list item — still cut,
    // unless the following line is more YAML (timeline day comments, etc.).
    if (
      DOCUMENT_RESTART_HASH_COMMENT_RE.test(trimmed) &&
      !nextNonEmptyLineContinuesYaml(lines, i)
    ) {
      cut = i;
      break;
    }
    // Other markdown leaks: only lightly indented (not nested string content).
    if (indent > 1) continue;
    if (looksLikeDocumentRestartLine(trimmed)) {
      cut = i;
      break;
    }
  }

  if (cut >= lines.length) return source;

  // Drop a dangling incomplete list item immediately before the restart
  // (e.g. `- dimension: "…"` with only the restart comment under it).
  let end = cut;
  while (end > 0 && !lines[end - 1]!.trim()) end -= 1;
  let listItemStart = end;
  for (let i = end - 1; i >= 0; i -= 1) {
    const trimmed = lines[i]!.trim();
    if (!trimmed) continue;
    if (/^-\s+/.test(trimmed)) {
      listItemStart = i;
      break;
    }
    if (/^[A-Za-z_][\w-]*\s*:/.test(trimmed) && leadingWhitespaceWidth(lines[i]!) <= 2) {
      break;
    }
  }
  if (listItemStart < end) {
    const itemLines = lines.slice(listItemStart, end);
    const hasSiblingKeys = itemLines.some((l, idx) => {
      if (idx === 0) return false;
      return /^[ \t]+[A-Za-z_][\w-]*\s*:/.test(l);
    });
    if (!hasSiblingKeys) {
      end = listItemStart;
    }
  }

  return lines.slice(0, end).join('\n').trimEnd();
}

/** Close `key: "unterminated` scalars that never got a closing quote on the same line. */
function closeUnterminatedQuotedScalars(source: string): string {
  return source
    .split('\n')
    .map((line) => {
      const match = line.match(
        /^([ \t]*(?:-[ \t]+)?[A-Za-z_][\w-]*\s*:\s+)(["'])(.*)$/,
      );
      if (!match) return line;
      const [, prefix, quote, rest] = match;
      const body = rest ?? '';
      if (body.trimEnd().endsWith(quote)) return line;
      return `${prefix}${quote}${body.replace(/[ \t]+$/, '')}${quote}`;
    })
    .join('\n');
}

/** Quote plain mapping values that contain `: ` so js-yaml won't nest them. */
function quoteAmbiguousMappingScalars(source: string): string {
  const lines = source.split('\n');
  let blockParentIndent: number | null = null;
  const out: string[] = [];

  for (const line of lines) {
    const indent = leadingWhitespaceWidth(line);
    const trimmed = line.trim();

    if (blockParentIndent !== null) {
      if (trimmed === '' || indent > blockParentIndent) {
        out.push(line);
        continue;
      }
      blockParentIndent = null;
    }

    if (BLOCK_SCALAR_RE.test(line)) {
      blockParentIndent = indent;
      out.push(line);
      continue;
    }

    const match = line.match(MAPPING_LINE_RE);
    if (!match) {
      out.push(line);
      continue;
    }
    const [, prefix, key, value] = match;
    if (!needsYamlScalarQuotes(value ?? '')) {
      out.push(line);
      continue;
    }
    out.push(`${prefix}${key}: ${quoteYamlPlainScalar(value ?? '')}`);
  }

  return out.join('\n');
}

export function normalizeLlmYamlSource(source: string): string {
  if (!source) return source;
  let text = stripLeadingFenceNoise(source);
  text = stripTrailingMarkdownLeak(text);
  text = text.replace(/^(\s*)[*+](?=\s+\S)/gm, '$1-');
  text = closeUnterminatedQuotedScalars(text);
  text = quoteAmbiguousMappingScalars(text);
  return text;
}
