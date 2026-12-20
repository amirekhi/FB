import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  LUCIDE_ICON_LIBRARY_ITEMS,
  type LucideIconLibraryItem,
} from '@/gradian-ui/shared/constants/lucide-icon-library';
import type { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';

let cachedLucideIcons: LucideIconLibraryItem[] | null = null;
let cachedLucideOptions: NormalizedOption[] | null = null;

const toReadableLabel = (value: string): string =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .toLowerCase();

function readIconsFile(): LucideIconLibraryItem[] | null {
  try {
    const filePath = path.join(process.cwd(), 'data', 'all-icons.json');
    if (!existsSync(filePath)) return null;
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed as LucideIconLibraryItem[];
  } catch {
    return null;
  }
}

/**
 * Prefer committed `data/all-icons.json` so API routes / Next collect-page-data
 * never need to evaluate the full `lucide-react` export graph.
 */
export const loadLucideIcons = (): LucideIconLibraryItem[] => {
  if (!cachedLucideIcons) {
    const fromFile = readIconsFile();
    if (fromFile) {
      cachedLucideIcons = fromFile;
    } else if (LUCIDE_ICON_LIBRARY_ITEMS.length > 0) {
      cachedLucideIcons = [...LUCIDE_ICON_LIBRARY_ITEMS];
    } else {
      cachedLucideIcons = [];
    }
  }
  return cachedLucideIcons;
};

/**
 * Convenience helper that returns normalized option objects,
 * suitable for components like `PopupPicker`.
 */
export const loadLucideIconOptions = (): NormalizedOption[] => {
  if (!cachedLucideOptions) {
    cachedLucideOptions = loadLucideIcons().map((icon) => ({
      id: icon.id,
      label: icon.label || toReadableLabel(icon.id),
      icon: icon.icon || icon.id,
    }));
  }
  return cachedLucideOptions;
};
