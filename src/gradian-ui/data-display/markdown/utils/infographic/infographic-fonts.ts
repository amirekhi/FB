import { MARKDOWN_SANS_FONT_FAMILY } from '../markdown-fonts';

/** Matches MarkdownViewer / PDF body sans stack. */
export const GRADIAN_INFOGRAPHIC_FONT_FAMILY = MARKDOWN_SANS_FONT_FAMILY.replace(
  /'/g,
  '',
);

/** Theme syntax lines that apply Estedad to all infographic text roles. */
export function buildInfographicFontThemeLines(): string {
  const family = GRADIAN_INFOGRAPHIC_FONT_FAMILY;
  return `  base
    text
      font-family ${family}
  title
    font-family ${family}
  desc
    font-family ${family}`;
}
