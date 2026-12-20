export interface LucideIconLibraryItem {
  id: string;
  label: string;
  icon: string;
}

/**
 * Keep this module free of `lucide-react` imports.
 * Importing the full lucide package at module scope makes Next.js
 * `collect page data` for /api/integrations/lucide-icons* crash/OOM in Docker CI.
 * Runtime lists come from `data/all-icons.json` via `load-lucide-icons.ts`.
 */
export const LUCIDE_ICON_LIBRARY_ITEMS: LucideIconLibraryItem[] = [];
