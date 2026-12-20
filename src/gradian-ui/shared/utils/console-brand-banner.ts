/** Brand violet — matches `--color-pitch-violet-500` in globals.css */
const BRAND_COLOR = '#5318eb';

/** GRADIAN in figlet Colossal (inner content only). */
const GRADIAN_LINES = [
  ' .d8888b.  8888888b.         d8888 8888888b. 8888888        d8888 888b    888',
  'd88P  Y88b 888   Y88b       d88888 888  "Y88b  888         d88888 8888b   888',
  '888    888 888    888      d88P888 888    888  888        d88P888 88888b  888',
  '888        888   d88P     d88P 888 888    888  888       d88P 888 888Y88b 888',
  '888  88888 8888888P"     d88P  888 888    888  888      d88P  888 888 Y88b888',
  '888    888 888 T88b     d88P   888 888    888  888     d88P   888 888  Y88888',
  'Y88b  d88P 888  T88b   d8888888888 888  .d88P  888    d8888888888 888   Y8888',
  ' "Y8888P88 888   T88b d88P     888 8888888P" 8888888 d88P     888 888    Y888',
];

/** Frame ASCII in a character box (CSS border draws per-line in Chrome DevTools). */
function frameAscii(lines: string[]): string {
  const width = Math.max(...lines.map((line) => line.length));
  const rule = '-'.repeat(width + 2);
  const top = `+${rule}+`;
  const bottom = `+${rule}+`;
  const body = lines.map((line) => `| ${line.padEnd(width, ' ')} |`);
  return [top, ...body, bottom].join('\n');
}

const GRADIAN_ASCII = frameAscii(GRADIAN_LINES);

const ASCII_STYLE = [
  `color: ${BRAND_COLOR}`,
  'font-family: Consolas, Monaco, monospace',
  'font-size: 10px',
  'line-height: 11px',
  'padding: 0',
].join(';');

const TAGLINE_STYLE = [
  `color: ${BRAND_COLOR}`,
  'font-family: system-ui, -apple-system, Segoe UI, sans-serif',
  'font-size: 12px',
  'font-weight: 500',
  'padding: 2px 0 0',
].join(';');

let hasLogged = false;

/** Digikala-style branded ASCII banner in the browser console (once per page load). */
export function logConsoleBrandBanner(): void {
  if (typeof window === 'undefined' || hasLogged) return;
  hasLogged = true;

  console.log(`%c${GRADIAN_ASCII}`, ASCII_STYLE);
  console.log('%cBuilt with ❤️ by Gradian Team.', TAGLINE_STYLE);
}
