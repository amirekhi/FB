import { containsRtlScript } from '@/gradian-ui/data-display/markdown/utils/markdown-direction';
import { cn } from '@/gradian-ui/shared/utils';
import { INFOGRAPHIC_ROOT_CLASS } from './container.util';

const MAX_DEPTH = 6;
const MAX_CHARS = 8_000;

/** Collect display strings from an infographic config (title/labels/desc/…). */
export function collectInfographicText(value: unknown, depth = 0): string {
  if (value == null || depth > MAX_DEPTH) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((entry) => collectInfographicText(entry, depth + 1)).join('\n');
  }
  if (typeof value === 'object') {
    const parts: string[] = [];
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      // Skip non-copy ids / colors that rarely carry prose.
      if (
        key === 'componentType' ||
        key === 'color' ||
        key === 'icon' ||
        key === 'id' ||
        key === 'fill'
      ) {
        continue;
      }
      parts.push(collectInfographicText(entry, depth + 1));
      if (parts.join('\n').length > MAX_CHARS) break;
    }
    return parts.join('\n');
  }
  return '';
}

export function resolveInfographicDir(
  config: unknown,
  sourceFallback?: string,
): 'rtl' | 'ltr' {
  const sample = `${collectInfographicText(config)}\n${sourceFallback ?? ''}`.slice(
    0,
    MAX_CHARS,
  );
  return containsRtlScript(sample) ? 'rtl' : 'ltr';
}

export function resolveInfographicTextDir(
  ...parts: Array<string | undefined | null>
): 'rtl' | undefined {
  const sample = parts.filter(Boolean).join('\n');
  return sample && containsRtlScript(sample) ? 'rtl' : undefined;
}

/**
 * Shared figure props: container queries + content direction.
 * Use instead of hardcoding `dir="ltr"` so Persian layouts mirror (icon/start ↔ end).
 */
export function infographicFigureProps(
  config: { componentType: string } & Record<string, unknown>,
  className?: string,
  extraClassName?: string,
): {
  className: string;
  dir: 'rtl' | 'ltr';
  'data-infographic': string;
  'data-infographic-dir': 'rtl' | 'ltr';
} {
  const dir = resolveInfographicDir(config);
  return {
    className: cn(INFOGRAPHIC_ROOT_CLASS, extraClassName, className),
    dir,
    'data-infographic': config.componentType,
    'data-infographic-dir': dir,
  };
}
