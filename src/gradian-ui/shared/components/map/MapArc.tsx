'use client';

import * as MapLibreGL from 'maplibre-gl';
import { useEffect, useId, useMemo, useRef } from 'react';
import { useMap } from './Map';
import {
  buildArcArrowGeoJSON,
  buildArcArrowSizeExpression,
  buildArcCoordinates,
  buildArcLineWidthExpression,
  computeArcValueRange,
  createMapArcArrowImage,
} from './map-arc-utils';

export type MapArcDatum = {
  id: string | number;
  from: [number, number];
  to: [number, number];
  value?: number;
  valueUnit?: string;
  sourceLabel?: string;
  targetLabel?: string;
  sourceType?: string;
  targetType?: string;
};

type MapArcLinePaint = NonNullable<MapLibreGL.LineLayerSpecification['paint']>;

export type MapArcProps<T extends MapArcDatum = MapArcDatum> = {
  data: T[];
  id?: string;
  curvature?: number;
  samples?: number;
  paint?: MapArcLinePaint;
  /** Scale visible line width from arc `value` (default true when any arc has a value). */
  scaleLineWidthByValue?: boolean;
  lineWidthRange?: [number, number];
  /** Draw arrowheads at arc targets indicating flow direction. */
  showDirectionArrow?: boolean;
  arrowColor?: string;
  interactive?: boolean;
  onClick?: (arc: T) => void;
  onHover?: (arc: T | null) => void;
};

const DEFAULT_PAINT: MapArcLinePaint = {
  'line-color': '#6366f1',
  'line-width': 2,
  'line-opacity': 0.85,
};

const DEFAULT_LINE_WIDTH_RANGE: [number, number] = [2, 10];

export function MapArc<T extends MapArcDatum = MapArcDatum>({
  data,
  id: propId,
  curvature = 0.2,
  samples = 64,
  paint,
  scaleLineWidthByValue,
  lineWidthRange = DEFAULT_LINE_WIDTH_RANGE,
  showDirectionArrow = true,
  arrowColor,
  interactive = true,
  onClick,
  onHover,
}: MapArcProps<T>) {
  const { map, isLoaded } = useMap();
  const autoId = useId();
  const id = propId ?? autoId;
  const sourceId = `arc-source-${id}`;
  const layerId = `arc-layer-${id}`;
  const hitLayerId = `arc-hit-layer-${id}`;
  const arrowSourceId = `arc-arrow-source-${id}`;
  const arrowLayerId = `arc-arrow-layer-${id}`;
  const arrowImageId = `arc-arrow-icon-${id}`;
  const mergedPaint = useMemo(() => ({ ...DEFAULT_PAINT, ...paint }), [paint]);
  const lineColor = (mergedPaint['line-color'] as string | undefined) ?? '#6366f1';
  const resolvedArrowColor = arrowColor ?? lineColor;
  const latestRef = useRef({ data, onClick, onHover });
  useEffect(() => {
    latestRef.current = { data, onClick, onHover };
  }, [data, onClick, onHover]);

  const valueRange = useMemo(() => computeArcValueRange(data), [data]);
  const shouldScaleWidth = scaleLineWidthByValue ?? valueRange != null;

  const lineWidthExpression = useMemo(() => {
    if (!shouldScaleWidth || !valueRange) {
      return mergedPaint['line-width'] ?? DEFAULT_PAINT['line-width'] ?? 2;
    }
    return buildArcLineWidthExpression(valueRange, lineWidthRange);
  }, [shouldScaleWidth, valueRange, lineWidthRange, mergedPaint]);

  const arrowSizeExpression = useMemo(
    () => buildArcArrowSizeExpression(shouldScaleWidth ? valueRange : null),
    [shouldScaleWidth, valueRange]
  );

  const geoJSON = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(
    () => ({
      type: 'FeatureCollection',
      features: data.map((arc) => ({
        type: 'Feature',
        id: arc.id,
        properties: {
          id: arc.id,
          value: arc.value ?? null,
          valueUnit: arc.valueUnit,
          sourceLabel: arc.sourceLabel,
          targetLabel: arc.targetLabel,
          sourceType: arc.sourceType,
          targetType: arc.targetType,
        },
        geometry: {
          type: 'LineString',
          coordinates: buildArcCoordinates(arc.from, arc.to, curvature, samples),
        },
      })),
    }),
    [data, curvature, samples]
  );

  const arrowGeoJSON = useMemo(
    () => (showDirectionArrow ? buildArcArrowGeoJSON(data, curvature, samples) : null),
    [data, curvature, samples, showDirectionArrow]
  );

  useEffect(() => {
    if (!isLoaded || !map) return;

    map.addSource(sourceId, { type: 'geojson', data: geoJSON, promoteId: 'id' });
    map.addLayer({
      id: hitLayerId,
      type: 'line',
      source: sourceId,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': 'rgba(0,0,0,0)', 'line-width': 14, 'line-opacity': 1 },
    });
    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        ...mergedPaint,
        'line-width': lineWidthExpression,
      },
    });

    if (showDirectionArrow && arrowGeoJSON) {
      if (!map.hasImage(arrowImageId)) {
        map.addImage(arrowImageId, createMapArcArrowImage(resolvedArrowColor), { pixelRatio: 2 });
      }
      map.addSource(arrowSourceId, { type: 'geojson', data: arrowGeoJSON });
      map.addLayer({
        id: arrowLayerId,
        type: 'symbol',
        source: arrowSourceId,
        layout: {
          'icon-image': arrowImageId,
          'icon-size': arrowSizeExpression,
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-opacity': mergedPaint['line-opacity'] ?? 0.85 },
      });
    }

    return () => {
      try {
        if (map.getLayer(arrowLayerId)) map.removeLayer(arrowLayerId);
        if (map.getLayer(layerId)) map.removeLayer(layerId);
        if (map.getLayer(hitLayerId)) map.removeLayer(hitLayerId);
        if (map.getSource(arrowSourceId)) map.removeSource(arrowSourceId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
        if (map.hasImage(arrowImageId)) map.removeImage(arrowImageId);
      } catch {
        /* ignore */
      }
    };
  }, [isLoaded, map]);

  useEffect(() => {
    if (!isLoaded || !map) return;
    const source = map.getSource(sourceId) as MapLibreGL.GeoJSONSource | undefined;
    source?.setData(geoJSON);
    if (showDirectionArrow && arrowGeoJSON) {
      const arrowSource = map.getSource(arrowSourceId) as MapLibreGL.GeoJSONSource | undefined;
      arrowSource?.setData(arrowGeoJSON);
    }
  }, [isLoaded, map, geoJSON, arrowGeoJSON, sourceId, arrowSourceId, showDirectionArrow]);

  useEffect(() => {
    if (!isLoaded || !map || !map.getLayer(layerId)) return;
    map.setPaintProperty(layerId, 'line-width', lineWidthExpression);
  }, [isLoaded, map, layerId, lineWidthExpression]);

  useEffect(() => {
    if (!isLoaded || !map || !showDirectionArrow || !map.getLayer(arrowLayerId)) return;
    map.setLayoutProperty(arrowLayerId, 'icon-size', arrowSizeExpression);
    if (map.hasImage(arrowImageId)) {
      map.removeImage(arrowImageId);
    }
    map.addImage(arrowImageId, createMapArcArrowImage(resolvedArrowColor), { pixelRatio: 2 });
  }, [isLoaded, map, arrowLayerId, arrowImageId, arrowSizeExpression, resolvedArrowColor, showDirectionArrow]);

  useEffect(() => {
    if (!isLoaded || !map || !interactive) return;

    const resolveArc = (event: MapLibreGL.MapMouseEvent | MapLibreGL.MapTouchEvent): T | null => {
      const features = map.queryRenderedFeatures(event.point, { layers: [hitLayerId] });
      const featureId = features[0]?.id ?? features[0]?.properties?.id;
      if (featureId == null) return null;
      return (latestRef.current.data.find((a) => String(a.id) === String(featureId)) as T) ?? null;
    };

    const handleClick = (e: MapLibreGL.MapMouseEvent | MapLibreGL.MapTouchEvent) => {
      const arc = resolveArc(e);
      if (arc) latestRef.current.onClick?.(arc);
    };
    const handlePointer = (e: MapLibreGL.MapMouseEvent | MapLibreGL.MapTouchEvent) => {
      const arc = resolveArc(e);
      map.getCanvas().style.cursor = arc ? 'pointer' : '';
      latestRef.current.onHover?.(arc);
    };
    const handleLeave = () => {
      map.getCanvas().style.cursor = '';
      latestRef.current.onHover?.(null);
    };

    map.on('click', handleClick);
    map.on('mousemove', handlePointer);
    map.on('touchend', handlePointer);
    // MapLibre 6: map-level leave is `mouseout` (`mouseleave` is layer-scoped only).
    map.on('mouseout', handleLeave);
    return () => {
      map.off('click', handleClick);
      map.off('mousemove', handlePointer);
      map.off('touchend', handlePointer);
      map.off('mouseout', handleLeave);
      map.getCanvas().style.cursor = '';
    };
  }, [isLoaded, map, hitLayerId, interactive]);

  return null;
}
