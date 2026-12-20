'use client';

import * as MapLibreGL from 'maplibre-gl';
import type { MapOptions } from 'maplibre-gl';
import { getVersion, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import { cn } from '@/gradian-ui/shared/utils';
import darkStyle from '@/gradian-ui/analytics/charts/globe-map/assets/dark-style.json';
import fallbackStyle from '@/gradian-ui/analytics/charts/globe-map/assets/fallback-style.json';
import lightStyle from '@/gradian-ui/analytics/charts/globe-map/assets/light-style.json';
import cartoTiles from '@/gradian-ui/analytics/charts/globe-map/assets/tiles.json';
import fallbackTiles from '@/gradian-ui/analytics/charts/globe-map/assets/fallback-tiles.json';
import { applyBundledTileSource, type BundledTileJson } from '@/gradian-ui/analytics/charts/globe-map/utils/apply-bundled-tile-source';
import { ensureOfflineLandSurface } from '@/gradian-ui/analytics/charts/globe-map/utils/ensure-offline-land-surface';
import { PRESENTATION_INTERACTIVE_VIEWPORT_ATTR } from '@/gradian-ui/data-display/presentation-slider/utils/presentation-interactive-viewport.util';

/** Same-origin worker — avoids Turbopack breaking maplibre's import.meta.url worker discovery. */
if (typeof window !== 'undefined') {
  setWorkerUrl(`/vendor/maplibre-gl/${getVersion()}/maplibre-gl-worker.mjs`);
}

type MapStyle = string | MapLibreGL.StyleSpecification;

function withBundledStyles(style: MapStyle, sourceId: string, tileJson: BundledTileJson): MapStyle {
  if (typeof style === 'string') return style;
  return applyBundledTileSource(style, sourceId, tileJson);
}

const defaultStyles: { dark: MapStyle; light: MapStyle } = {
  dark: withBundledStyles(
    darkStyle as unknown as MapLibreGL.StyleSpecification,
    'carto',
    cartoTiles
  ),
  light: withBundledStyles(
    lightStyle as unknown as MapLibreGL.StyleSpecification,
    'carto',
    cartoTiles
  ),
};

/** Bundled MapLibre style when primary basemap tiles fail. */
const FALLBACK_STYLE = withBundledStyles(
  fallbackStyle as unknown as MapLibreGL.StyleSpecification,
  'maplibre',
  fallbackTiles
);

type Theme = 'light' | 'dark';

function getDocumentTheme(): Theme | null {
  if (typeof document === 'undefined') return null;
  if (document.documentElement.classList.contains('dark')) return 'dark';
  if (document.documentElement.classList.contains('light')) return 'light';
  return null;
}

function getSystemTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function useResolvedTheme(themeProp?: Theme): Theme {
  const [detectedTheme, setDetectedTheme] = useState<Theme>(() => getDocumentTheme() ?? getSystemTheme());

  useEffect(() => {
    if (themeProp) return;
    const observer = new MutationObserver(() => {
      const docTheme = getDocumentTheme();
      if (docTheme) setDetectedTheme(docTheme);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      if (!getDocumentTheme()) setDetectedTheme(e.matches ? 'dark' : 'light');
    };
    mediaQuery.addEventListener('change', handleSystemChange);
    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener('change', handleSystemChange);
    };
  }, [themeProp]);

  return themeProp ?? detectedTheme;
}

type MapContextValue = { map: MapLibreGL.Map | null; isLoaded: boolean };
const MapContext = createContext<MapContextValue | null>(null);

export function useMap(): MapContextValue {
  const context = useContext(MapContext);
  if (!context) throw new Error('useMap must be used within a Map component');
  return context;
}

export type MapViewport = {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
};

export type MapRef = MapLibreGL.Map;

export type MapProps = {
  children?: ReactNode;
  className?: string;
  theme?: Theme;
  styles?: { light?: MapStyle; dark?: MapStyle };
  projection?: MapLibreGL.ProjectionSpecification;
  viewport?: Partial<MapViewport>;
  onViewportChange?: (viewport: MapViewport) => void;
  loading?: boolean;
} & Omit<MapOptions, 'container' | 'style'>;

function DefaultLoader() {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50 backdrop-blur-xs">
      <div className="flex gap-1">
        <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground/60" />
        <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground/60 [animation-delay:150ms]" />
        <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground/60 [animation-delay:300ms]" />
      </div>
    </div>
  );
}

function getViewport(map: MapLibreGL.Map): MapViewport {
  const center = map.getCenter();
  return {
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  };
}

export const Map = forwardRef<MapRef, MapProps>(function Map(
  { children, className, theme: themeProp, styles, projection, viewport, onViewportChange, loading = false, ...props },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreGL.Map | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isStyleLoaded, setIsStyleLoaded] = useState(false);
  const currentStyleRef = useRef<MapStyle | null>(null);
  const styleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const styleFallbackTriedRef = useRef(false);
  const offlineLandTriedRef = useRef(false);
  const basemapTilesOkRef = useRef(false);
  const styleReadyRef = useRef(false);
  const internalUpdateRef = useRef(false);
  const resolvedTheme = useResolvedTheme(themeProp);
  const resolvedThemeRef = useLatestRef(resolvedTheme);
  const isControlled = viewport !== undefined && onViewportChange !== undefined;
  const onViewportChangeRef = useLatestRef(onViewportChange);

  const mapStyles = useMemo(
    () => ({ dark: styles?.dark ?? defaultStyles.dark, light: styles?.light ?? defaultStyles.light }),
    [styles]
  );

  useImperativeHandle(ref, () => mapInstance as MapLibreGL.Map, [mapInstance]);

  const clearStyleTimeout = useCallback(() => {
    if (styleTimeoutRef.current) {
      clearTimeout(styleTimeoutRef.current);
      styleTimeoutRef.current = null;
    }
  }, []);

  const markStyleReady = useCallback(
    (map: MapLibreGL.Map) => {
      if (styleReadyRef.current) {
        try {
          map.resize();
        } catch {
          /* ignore */
        }
        return;
      }
      clearStyleTimeout();
      styleTimeoutRef.current = setTimeout(() => {
        styleReadyRef.current = true;
        setIsStyleLoaded(true);
        try {
          map.resize();
          if (projection) map.setProjection(projection);
        } catch {
          /* ignore */
        }
      }, 100);
    },
    [clearStyleTimeout, projection]
  );

  useEffect(() => {
    if (!containerRef.current) return;
    const initialStyle = resolvedTheme === 'dark' ? mapStyles.dark : mapStyles.light;
    currentStyleRef.current = initialStyle;
    styleFallbackTriedRef.current = false;
    const map = new MapLibreGL.Map({
      container: containerRef.current,
      style: initialStyle,
      renderWorldCopies: false,
      attributionControl: { compact: true },
      ...props,
      ...viewport,
    });
    const styleReadyHandler = () => markStyleReady(map);
    const loadHandler = () => {
      setIsLoaded(true);
      try {
        map.resize();
      } catch {
        /* ignore */
      }
    };
    const handleMove = () => {
      if (internalUpdateRef.current) return;
      onViewportChangeRef.current?.(getViewport(map));
    };
    const handleSourceData = (event: MapLibreGL.MapSourceDataEvent) => {
      if (!event.isSourceLoaded) return;
      if (event.source?.type !== 'vector') return;
      // Vector basemap produced data — don't tear the style down for a later stray tile miss.
      if (event.sourceId === 'carto' || event.sourceId === 'maplibre') {
        basemapTilesOkRef.current = true;
      }
    };
    const handleError = (event: MapLibreGL.ErrorEvent) => {
      // Style JSON is local — style.load fires even when tile fetches are CSP/network-blocked.
      // Only react to source/tile failures (or fetch-like errors), not one-off render noise.
      const detail = event as MapLibreGL.ErrorEvent & { sourceId?: string; tile?: unknown };
      const message = String(detail.error?.message ?? '');
      const looksLikeTileFailure =
        Boolean(detail.sourceId) ||
        Boolean(detail.tile) ||
        /failed to fetch|ajax|load.*tile|networkerror|csp/i.test(message);
      if (!looksLikeTileFailure) return;
      if (basemapTilesOkRef.current) return;

      // First failure: switch to demotiles fallback (still remote, but often reachable).
      if (!styleFallbackTriedRef.current) {
        styleFallbackTriedRef.current = true;
        basemapTilesOkRef.current = false;
        clearStyleTimeout();
        currentStyleRef.current = FALLBACK_STYLE;
        styleReadyRef.current = false;
        setIsStyleLoaded(false);
        try {
          map.setStyle(FALLBACK_STYLE, { diff: false });
        } catch {
          /* ignore */
        }
        return;
      }

      // Fallback tiles also failed — paint same-origin country polygons so the globe is not blank.
      if (offlineLandTriedRef.current) return;
      offlineLandTriedRef.current = true;
      void ensureOfflineLandSurface(map, resolvedThemeRef.current).then((ok) => {
        if (!ok) offlineLandTriedRef.current = false;
      });
    };
    map.on('load', loadHandler);
    map.on('style.load', styleReadyHandler);
    map.on('styledata', styleReadyHandler);
    map.on('sourcedata', handleSourceData);
    map.on('error', handleError);
    map.on('move', handleMove);
    setMapInstance(map);
    // First paint often happens before flex/layout settles — resize after mount.
    const bootResize = window.requestAnimationFrame(() => {
      try {
        map.resize();
      } catch {
        /* ignore */
      }
    });
    return () => {
      window.cancelAnimationFrame(bootResize);
      clearStyleTimeout();
      map.off('load', loadHandler);
      map.off('style.load', styleReadyHandler);
      map.off('styledata', styleReadyHandler);
      map.off('sourcedata', handleSourceData);
      map.off('error', handleError);
      map.off('move', handleMove);
      map.remove();
      styleReadyRef.current = false;
      styleFallbackTriedRef.current = false;
      offlineLandTriedRef.current = false;
      basemapTilesOkRef.current = false;
      setIsLoaded(false);
      setIsStyleLoaded(false);
      setMapInstance(null);
    };
    // Intentionally mount-once: viewport/theme updates are handled in dedicated effects.
     
  }, []);

  useEffect(() => {
    if (!mapInstance || !containerRef.current) return;
    const el = containerRef.current;
    const resize = () => {
      try {
        mapInstance.resize();
      } catch {
        /* ignore */
      }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    ro?.observe(el);
    window.addEventListener('resize', resize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [mapInstance]);

  useEffect(() => {
    if (!mapInstance || !isStyleLoaded) return;
    mapInstance.setProjection(projection ?? { type: 'mercator' });
    try {
      mapInstance.resize();
    } catch {
      /* ignore */
    }
  }, [mapInstance, isStyleLoaded, projection?.type]);

  useEffect(() => {
    if (!mapInstance || !isControlled || !viewport) return;
    if (mapInstance.isMoving()) return;
    const current = getViewport(mapInstance);
    const next = {
      center: viewport.center ?? current.center,
      zoom: viewport.zoom ?? current.zoom,
      bearing: viewport.bearing ?? current.bearing,
      pitch: viewport.pitch ?? current.pitch,
    };
    if (
      next.center[0] === current.center[0] &&
      next.center[1] === current.center[1] &&
      next.zoom === current.zoom &&
      next.bearing === current.bearing &&
      next.pitch === current.pitch
    ) {
      return;
    }
    internalUpdateRef.current = true;
    mapInstance.jumpTo(next);
    internalUpdateRef.current = false;
  }, [mapInstance, isControlled, viewport]);

  useEffect(() => {
    if (!mapInstance || !resolvedTheme) return;
    const newStyle = resolvedTheme === 'dark' ? mapStyles.dark : mapStyles.light;
    if (currentStyleRef.current === newStyle) return;
    // Don't override an active fallback unless the theme style is reachable later.
    if (styleFallbackTriedRef.current && currentStyleRef.current === FALLBACK_STYLE) return;
    clearStyleTimeout();
    currentStyleRef.current = newStyle;
    styleReadyRef.current = false;
    basemapTilesOkRef.current = false;
    offlineLandTriedRef.current = false;
    setIsStyleLoaded(false);
    mapInstance.setStyle(newStyle, { diff: true });
  }, [mapInstance, resolvedTheme, mapStyles, clearStyleTimeout]);

  const contextValue = useMemo(
    () => ({ map: mapInstance, isLoaded: isLoaded && isStyleLoaded }),
    [mapInstance, isLoaded, isStyleLoaded]
  );

  return (
    <MapContext.Provider value={contextValue}>
      <div
        ref={containerRef}
        className={cn('relative h-full min-h-[12rem] w-full bg-slate-100 dark:bg-slate-900', className)}
        {...{ [PRESENTATION_INTERACTIVE_VIEWPORT_ATTR]: '' }}
      >
        {(!isLoaded || !isStyleLoaded || loading) && <DefaultLoader />}
        {mapInstance && children}
      </div>
    </MapContext.Provider>
  );
});
