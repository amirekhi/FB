'use client';

import React, { useMemo, useState } from 'react';
import { ExpandableGallery } from '@/components/ui/gallery-animation';
import { FormElementProps } from '../types';
import { cn } from '../../../shared/utils';
import { resolveAiGeneratedImageUrl } from '@/lib/images/resolve-ai-generated-image-url';
import { FlatGalleryGrid } from './gallery-viewer/FlatGalleryGrid';
import { GalleryViewModeSwitcher } from './gallery-viewer/GalleryViewModeSwitcher';
import {
  isGalleryViewMode,
  type GalleryViewMode,
} from './gallery-viewer/gallery-view-mode.types';

export type { GalleryViewMode } from './gallery-viewer/gallery-view-mode.types';

export interface GalleryViewerProps extends Omit<FormElementProps, 'config'> {
  config?: any;
  images?: string[];
  sourceUrls?: string[];
  className?: string;
  /** Initial layout mode. Default: expandable. */
  defaultMode?: GalleryViewMode;
  /** Controlled mode (skips internal state when set). */
  mode?: GalleryViewMode;
  onModeChange?: (mode: GalleryViewMode) => void;
  /** Show expandable/flat switcher when there is more than one image. Default: true. */
  showModeSwitcher?: boolean;
  /** Height-fit layout for inline contexts (e.g. chat bubbles). Defaults to flat mode. */
  compact?: boolean;
}

function asImageList(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const src =
            rec.src ??
            rec.url ??
            rec.sourceUrl ??
            rec['source-url'] ??
            rec.imageUrl ??
            rec.image;
          return typeof src === 'string' ? src.trim() : '';
        }
        return '';
      })
      .filter((s) => s.length > 0);
  }
  return [];
}

function resolveInitialMode(
  mode: GalleryViewMode | undefined,
  defaultMode: GalleryViewMode | undefined,
  config: any,
): GalleryViewMode {
  if (isGalleryViewMode(mode)) return mode;
  if (isGalleryViewMode(defaultMode)) return defaultMode;
  if (isGalleryViewMode(config?.galleryMode) || isGalleryViewMode(config?.defaultMode)) {
    return (config.galleryMode ?? config.defaultMode) as GalleryViewMode;
  }
  return 'expandable';
}

export const GalleryViewer: React.FC<GalleryViewerProps> = ({
  config,
  value,
  images: imagesProp,
  sourceUrls,
  className,
  defaultMode,
  mode: modeProp,
  onModeChange,
  showModeSwitcher = true,
  compact = false,
}) => {
  const images = useMemo(() => {
    const fromProp = asImageList(imagesProp);
    const fromSourceUrls = asImageList(sourceUrls ?? config?.sourceUrls);
    const fromConfig = asImageList(config?.images);
    const fromValueImages =
      value && typeof value === 'object' && !Array.isArray(value)
        ? asImageList((value as Record<string, unknown>).images)
        : [];
    const fromValueArray = Array.isArray(value) ? asImageList(value) : [];

    const merged =
      fromProp.length > 0
        ? fromProp
        : fromSourceUrls.length > 0
          ? fromSourceUrls
          : fromConfig.length > 0
            ? fromConfig
            : fromValueImages.length > 0
              ? fromValueImages
              : fromValueArray;

    return merged.map((url) => resolveAiGeneratedImageUrl(url)).filter(Boolean);
  }, [imagesProp, sourceUrls, config, value]);

  const [internalMode, setInternalMode] = useState<GalleryViewMode>(() => {
    if (compact) return 'flat';
    return resolveInitialMode(modeProp, defaultMode, config);
  });
  const mode = isGalleryViewMode(modeProp) ? modeProp : internalMode;

  const handleModeChange = (next: GalleryViewMode) => {
    if (!isGalleryViewMode(modeProp)) {
      setInternalMode(next);
    }
    onModeChange?.(next);
  };

  if (!images.length) return null;

  const switcherVisible = !compact && showModeSwitcher && images.length > 1;

  return (
    <div className={cn('relative w-full', className)}>
      {switcherVisible ? (
        <div className="mb-2 flex justify-end">
          <GalleryViewModeSwitcher mode={mode} onChange={handleModeChange} />
        </div>
      ) : null}
      {mode === 'flat' ? (
        <FlatGalleryGrid images={images} compact={compact} />
      ) : (
        <ExpandableGallery images={images} compact={compact} />
      )}
    </div>
  );
};

GalleryViewer.displayName = 'GalleryViewer';
