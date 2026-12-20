const GRADIAN_SUFFIX = 'Gradian';

/** Build a browser tab title: `Segment · … | Gradian`. */
export function joinBrowserTabTitle(...segments: string[]): string {
  const parts = segments.map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return GRADIAN_SUFFIX;
  return [...parts, GRADIAN_SUFFIX].join(' | ');
}

export function gradianBrowserTabTitle(pageTitle: string): string {
  return joinBrowserTabTitle(pageTitle);
}
