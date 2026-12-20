export type RedirectConfigEntry = {
  key: string;
  label: string;
  /** App path, with or without a leading slash (e.g. `ui/components/markdown`). */
  redirectRoute: string;
};

export const REDIRECT_CONFIG: readonly RedirectConfigEntry[] = [
  {
    key: 'markdown',
    label: 'Markdown Component',
    redirectRoute: 'ui/components/markdown',
  },
  {
    key: 'phish',
    label: 'Phishing Awareness',
    redirectRoute: 'training/it/phishing-awareness',
  },
  {
    key: 'phishing',
    label: 'Phishing Awareness',
    redirectRoute: 'training/it/phishing-awareness',
  },
  {
    key: 'awareness',
    label: 'Phishing Awareness',
    redirectRoute: 'training/it/phishing-awareness',
  },
] as const;

export function normalizeRedirectRoute(route: string): string {
  const trimmed = route.trim();
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function findRedirectByKey(key: string): RedirectConfigEntry | undefined {
  const normalizedKey = key.trim().toLowerCase();
  return REDIRECT_CONFIG.find((entry) => entry.key.toLowerCase() === normalizedKey);
}

export function isRedirectKey(key: string): boolean {
  return findRedirectByKey(key) != null;
}
