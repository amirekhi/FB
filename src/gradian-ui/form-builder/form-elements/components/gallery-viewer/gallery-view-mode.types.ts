export type GalleryViewMode = 'expandable' | 'flat';

export const GALLERY_VIEW_MODES: readonly GalleryViewMode[] = ['expandable', 'flat'] as const;

export function isGalleryViewMode(value: unknown): value is GalleryViewMode {
  return value === 'expandable' || value === 'flat';
}
