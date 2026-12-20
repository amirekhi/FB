const PAREN_OPEN = /[(（]/;
const PAREN_CLOSE = /[)）]/;

export function isQuotedMermaidLabel(label: string): boolean {
  const t = label.trim();
  return (t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"));
}

/**
 * True when a double-quoted Mermaid label contains an unescaped `"` inside.
 * Example: `"Nest.js Backend ("API Gateway")"` — Mermaid parses this as nested STR tokens.
 */
export function quotedMermaidLabelHasUnescapedInnerQuotes(label: string): boolean {
  const t = label.trim();
  if (t.length < 2) return false;

  const quoteChar = t[0];
  if ((quoteChar !== '"' && quoteChar !== "'") || t[t.length - 1] !== quoteChar) {
    return false;
  }

  const inner = t.slice(1, -1);
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === '\\') {
      i += 1;
      continue;
    }
    if (inner[i] === quoteChar) return true;
  }
  return false;
}

export function unquoteMermaidLabel(label: string): string {
  const t = label.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, '\\')
      .replace(/#quot;/gi, '"');
  }
  return t;
}

/** True when a Mermaid text label must be wrapped in double quotes. */
export function mermaidLabelNeedsQuoting(label: string): boolean {
  const t = label.trim();
  if (!t) return false;
  if (quotedMermaidLabelHasUnescapedInnerQuotes(t)) return true;
  if (isQuotedMermaidLabel(t)) return false;
  if (/\s/.test(t)) return true;
  if (/^\d/.test(t)) return true;
  if (PAREN_OPEN.test(t) || PAREN_CLOSE.test(t)) return true;
  if (/[&#%<>/|]/.test(t)) return true;
  return false;
}

export function escapeMermaidQuotedLabel(label: string): string {
  // Mermaid flowchart text treats `#quot;` as a literal double quote inside quoted labels.
  // Backslash escapes are unreliable across Mermaid versions for nested quotes.
  return label.trim().replace(/\\/g, '\\\\').replace(/"/g, '#quot;');
}

/**
 * Wrap label text for Mermaid. Prefer single-quoted outer form when the text
 * contains `"`, so LLM-produced nested quotes like `["… ("API") …"]` still parse.
 */
export function wrapMermaidQuotedLabel(label: string): string {
  const inner = unquoteMermaidLabel(label).trim();
  if (inner.includes('"') && !inner.includes("'")) {
    return `'${inner.replace(/\\/g, '\\\\')}'`;
  }
  return `"${escapeMermaidQuotedLabel(inner)}"`;
}

/**
 * Unwrap labels written as `(value)` / `（value）` shorthand.
 * Only strips a balanced outer pair so inline parens stay intact.
 */
export function unwrapOuterParentheses(label: string): string {
  const t = label.trim();
  if (isQuotedMermaidLabel(t)) return t;

  const pairs: Array<[string, string]> = [
    ['(', ')'],
    ['（', '）'],
  ];

  for (const [open, close] of pairs) {
    if (!t.startsWith(open) || !t.endsWith(close) || t.length < open.length + close.length) {
      continue;
    }

    let depth = 0;
    let closedEarly = false;
    for (let i = 0; i < t.length; i++) {
      if (t.startsWith(open, i)) depth += 1;
      else if (t.startsWith(close, i)) depth -= 1;

      if (depth === 0 && i < t.length - close.length) {
        closedEarly = true;
        break;
      }
    }

    if (!closedEarly && depth === 0) {
      return t.slice(open.length, t.length - close.length).trim();
    }
  }

  return t;
}

/** Normalize shorthand `(value)` labels and quote when required by mermaid.js. */
export function quoteMermaidLabel(label: string): string {
  const normalized = unwrapOuterParentheses(label);
  const t = normalized.trim();
  if (!mermaidLabelNeedsQuoting(t)) return t;
  return wrapMermaidQuotedLabel(t);
}
