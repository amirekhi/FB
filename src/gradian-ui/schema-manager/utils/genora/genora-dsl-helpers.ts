/** Shared helpers for Genora form-schema DSL parse/serialize. */

export function quote(label: string): string {
  const escaped = label.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export function unquote(raw: string): string {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return s
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\n/g, '\n')
      .replace(/\\\\/g, '\\');
  }
  return s;
}

export function indentOf(line: string): number {
  const m = /^(\s*)/.exec(line);
  return m ? m[1].length : 0;
}

export function parseBool(raw: string): boolean | undefined {
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === 'yes' || v === '1') return true;
  if (v === 'false' || v === 'no' || v === '0') return false;
  return undefined;
}

export function parseNumber(raw: string): number | undefined {
  const n = Number(raw.trim());
  return Number.isFinite(n) ? n : undefined;
}

export function sortByOrder<T extends { order?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function formulaToExpression(formula: string | undefined): string | undefined {
  if (!formula?.trim()) return undefined;
  return formula
    .replace(/\{\{\s*formData\.([a-zA-Z0-9_]+)\s*\}\}/g, '$1')
    .trim();
}

export function expressionToFormula(expr: string): string {
  return expr
    .replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (token) => {
      if (
        token === 'true' ||
        token === 'false' ||
        token === 'null' ||
        token === 'and' ||
        token === 'or' ||
        token === 'not'
      ) {
        return token;
      }
      if (/^\d+(\.\d+)?$/.test(token)) return token;
      return `{{formData.${token}}}`;
    })
    .replace(/\{\{formData\.(\{\{formData\.[^}]+\}\})\}\}/g, '$1');
}

export function resolveUnit(
  unit: string | Array<Record<string, string>> | undefined,
): string | undefined {
  if (typeof unit === 'string' && unit.trim()) return unit.trim();
  if (Array.isArray(unit)) {
    for (const row of unit) {
      if (row && typeof row === 'object' && typeof row.en === 'string') {
        return row.en;
      }
      const first = row && typeof row === 'object' ? Object.values(row)[0] : undefined;
      if (typeof first === 'string' && first.trim()) return first.trim();
    }
  }
  return undefined;
}

/** Serialize JSON nested under a DSL keyword line (body is indented +2 spaces). */
export function serializeJsonBlock(value: unknown, keywordIndent: string): string[] {
  const json = JSON.stringify(value, null, 2);
  const bodyIndent = `${keywordIndent}  `;
  return json.split('\n').map((line) => `${bodyIndent}${line}`);
}

export function parseJsonBlock(lines: string[], startIndex: number, baseIndent: number): {
  value: unknown;
  nextIndex: number;
} | null {
  const chunks: string[] = [];
  let contentIndent: number | null = null;
  let i = startIndex;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      chunks.push('');
      i++;
      continue;
    }
    const lineIndent = indentOf(line);
    if (contentIndent === null) {
      if (lineIndent <= baseIndent) return null;
      contentIndent = lineIndent;
    } else if (lineIndent < contentIndent && i > startIndex) {
      break;
    }
    if (lineIndent < baseIndent) break;
    chunks.push(line.slice(contentIndent));
    i++;
  }
  try {
    return { value: JSON.parse(chunks.join('\n').trim()), nextIndex: i };
  } catch {
    return null;
  }
}
