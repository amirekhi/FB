/**
 * Normalize Lucide icon names for IconInput / IconRenderer (no 'use client').
 * Prefer PascalCase export names (ShieldCheck, Zap, Globe2).
 */

/**
 * Convert kebab-case or lucide/ path fragments to PascalCase Lucide names.
 * Already-PascalCase names are returned trimmed.
 */
export function normalizeLucideIconName(value: unknown): string | undefined {
  if (value == null) return undefined;
  let raw = String(value).trim();
  if (!raw) return undefined;

  raw = raw.replace(/^lucide\//i, '');
  if (/^Lucide[A-Z]/.test(raw)) {
    raw = raw.slice('Lucide'.length);
  }
  if (raw.endsWith('Icon') && raw.length > 4) {
    raw = raw.slice(0, -4);
  }

  if (/[-_/]/.test(raw)) {
    return raw
      .split(/[-_/]+/)
      .filter(Boolean)
      .map((part) => {
        if (/^\d+$/.test(part)) return part;
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      })
      .join('');
  }

  if (/^[a-z]/.test(raw)) {
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  return raw;
}
