'use client';

import { useEffect, useRef } from 'react';
import { GRADIAN_FAVICON_URL } from '@/gradian-ui/layout/logo/constants/logo-paths';

const DEFAULT_FAVICON_URL = GRADIAN_FAVICON_URL;
const FAVICON_SIZE = 32;
const BADGE_RADIUS = 10;
const BADGE_OFFSET = 2;
const MAX_DISPLAY = 99;
const BADGE_FILL = '#7c3aed';
const BADGE_STROKE = '#fff';

function resolveFaviconAssetUrl(path: string): string {
  if (path.startsWith('http')) return path;
  if (typeof window === 'undefined') return path;
  if (path.startsWith('/')) return `${window.location.origin}${path}`;
  return `${window.location.origin}/${path}`;
}

function isRestorableFaviconHref(href: string | null | undefined): href is string {
  const trimmed = href?.trim() ?? '';
  return Boolean(trimmed) && !trimmed.startsWith('data:') && !trimmed.startsWith('blob:');
}

function getAllIconLinks(): HTMLLinkElement[] {
  return Array.from(
    document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel~="icon"], link[rel="apple-touch-icon"]',
    ),
  );
}

function getOrCreateIconLink(defaultHref: string): HTMLLinkElement {
  const links = getAllIconLinks();
  if (links.length > 0) return links[0];
  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = resolveFaviconAssetUrl(defaultHref);
  document.head.appendChild(link);
  return link;
}

function resolveOriginalFaviconHref(
  primaryLink: HTMLLinkElement,
  faviconUrl: string,
): string {
  const fromDom = primaryLink.getAttribute('href') ?? '';
  if (isRestorableFaviconHref(fromDom)) return fromDom;
  return faviconUrl.startsWith('/') ? faviconUrl : `/${faviconUrl}`;
}

function drawBadgeOnContext(
  ctx: CanvasRenderingContext2D,
  displayCount: string,
): void {
  const cx = FAVICON_SIZE - BADGE_RADIUS - BADGE_OFFSET;
  const cy = BADGE_RADIUS + BADGE_OFFSET;
  ctx.beginPath();
  ctx.arc(cx, cy, BADGE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = BADGE_FILL;
  ctx.fill();
  ctx.strokeStyle = BADGE_STROKE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = BADGE_STROKE;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayCount, cx, cy);
}

function restoreFaviconLinks(links: HTMLLinkElement[], originalHref: string): void {
  const resolved = resolveFaviconAssetUrl(originalHref);
  links.forEach((link) => {
    link.href = resolved;
  });
}

/**
 * Draw favicon at full opacity, then badge on top. No fading.
 * If favicon fails to load or canvas is tainted, fallback: badge on neutral background.
 */
function createFaviconWithBadge(
  count: number,
  faviconUrl: string,
  allLinks: HTMLLinkElement[],
): void {
  const displayCount = count > MAX_DISPLAY ? `${MAX_DISPLAY}+` : String(count);
  const resolvedUrl = resolveFaviconAssetUrl(faviconUrl);

  const applyToLinks = (dataUrl: string) => {
    if (dataUrl && dataUrl !== 'data:,') {
      allLinks.forEach((link) => {
        link.href = dataUrl;
      });
    }
  };

  const fallbackBadgeOnly = () => {
    const canvas = document.createElement('canvas');
    canvas.width = FAVICON_SIZE;
    canvas.height = FAVICON_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#374151';
    ctx.fillRect(0, 0, FAVICON_SIZE, FAVICON_SIZE);
    drawBadgeOnContext(ctx, displayCount);
    applyToLinks(canvas.toDataURL('image/png'));
  };

  const canvas = document.createElement('canvas');
  canvas.width = FAVICON_SIZE;
  canvas.height = FAVICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    fallbackBadgeOnly();
    return;
  }

  const img = new Image();
  img.onerror = fallbackBadgeOnly;
  img.onload = () => {
    try {
      ctx.clearRect(0, 0, FAVICON_SIZE, FAVICON_SIZE);
      ctx.drawImage(img, 0, 0, FAVICON_SIZE, FAVICON_SIZE);
      drawBadgeOnContext(ctx, displayCount);
      applyToLinks(canvas.toDataURL('image/png'));
    } catch {
      fallbackBadgeOnly();
    }
  };
  img.src = resolvedUrl;
}

export interface UseFaviconBadgeOptions {
  /** Override favicon URL. Default: Gradian logo icon PNG. */
  faviconUrl?: string;
}

/**
 * When count > 0: draws the real favicon at full opacity with a violet badge overlay.
 * When count is 0 or undefined, or on unmount: restores the original favicon.
 */
export function useFaviconBadge(
  count: number | undefined,
  options: UseFaviconBadgeOptions = {},
) {
  const { faviconUrl = DEFAULT_FAVICON_URL } = options;
  const originalHrefRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return;

    const primaryLink = getOrCreateIconLink(faviconUrl);
    const allLinks = getAllIconLinks();

    if (originalHrefRef.current === null) {
      originalHrefRef.current = resolveOriginalFaviconHref(primaryLink, faviconUrl);
    }

    const originalHref = originalHrefRef.current;
    const requestId = ++requestIdRef.current;

    if (count == null || count <= 0) {
      restoreFaviconLinks(allLinks, originalHref);
      return;
    }

    createFaviconWithBadge(count, faviconUrl, allLinks);

    return () => {
      if (requestIdRef.current !== requestId) return;
      restoreFaviconLinks(getAllIconLinks(), originalHref);
    };
  }, [count, faviconUrl]);
}
