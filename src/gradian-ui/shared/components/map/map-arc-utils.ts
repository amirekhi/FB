import type * as MapLibreGL from 'maplibre-gl';
import type { MapArcDatum } from './MapArc';

export function buildArcCoordinates(
  from: [number, number],
  to: [number, number],
  curvature: number,
  samples: number
): [number, number][] {
  const [x0, y0] = from;
  const [x2, y2] = to;
  const dx = x2 - x0;
  const dy = y2 - y0;
  const distance = Math.hypot(dx, dy);
  if (distance === 0 || curvature === 0) return [from, to];
  const mx = (x0 + x2) / 2;
  const my = (y0 + y2) / 2;
  const nx = -dy / distance;
  const ny = dx / distance;
  const offset = distance * curvature;
  const cx = mx + nx * offset;
  const cy = my + ny * offset;
  const points: [number, number][] = [];
  const segments = Math.max(2, Math.floor(samples));
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const inv = 1 - t;
    points.push([
      inv * inv * x0 + 2 * inv * t * cx + t * t * x2,
      inv * inv * y0 + 2 * inv * t * cy + t * t * y2,
    ]);
  }
  return points;
}

/** Clockwise degrees from north (MapLibre icon-rotate / map alignment). */
export function bearingDegrees(from: [number, number], to: [number, number]): number {
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1r = (lat1 * Math.PI) / 180;
  const lat2r = (lat2 * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2r);
  const x = Math.cos(lat1r) * Math.sin(lat2r) - Math.sin(lat1r) * Math.cos(lat2r) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function computeArcValueRange(data: MapArcDatum[]): { min: number; max: number } | null {
  const values = data
    .map((d) => d.value)
    .filter((v): v is number => v != null && Number.isFinite(v));
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max };
}

export function buildArcLineWidthExpression(
  range: { min: number; max: number },
  widthRange: [number, number]
): MapLibreGL.ExpressionSpecification | number {
  const [widthMin, widthMax] = widthRange;
  if (range.min === range.max) {
    return (widthMin + widthMax) / 2;
  }
  return [
    'interpolate',
    ['linear'],
    ['coalesce', ['get', 'value'], range.min],
    range.min,
    widthMin,
    range.max,
    widthMax,
  ];
}

export function buildArcArrowGeoJSON(
  data: MapArcDatum[],
  curvature: number,
  samples: number
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: data.map((arc) => {
      const coords = buildArcCoordinates(arc.from, arc.to, curvature, samples);
      const from = coords[Math.max(0, coords.length - 2)] ?? arc.from;
      const to = coords[coords.length - 1] ?? arc.to;
      return {
        type: 'Feature',
        properties: {
          bearing: bearingDegrees(from, to),
          value: arc.value ?? null,
        },
        geometry: {
          type: 'Point',
          coordinates: to,
        },
      };
    }),
  };
}

const ARROW_IMAGE_SIZE = 24;

/** Triangle arrow pointing north; rotate with icon-rotate + map alignment. */
export function createMapArcArrowImage(color: string): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = ARROW_IMAGE_SIZE;
  canvas.height = ARROW_IMAGE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new ImageData(ARROW_IMAGE_SIZE, ARROW_IMAGE_SIZE);
  }
  const cx = ARROW_IMAGE_SIZE / 2;
  const cy = ARROW_IMAGE_SIZE / 2;
  ctx.clearRect(0, 0, ARROW_IMAGE_SIZE, ARROW_IMAGE_SIZE);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, 3);
  ctx.lineTo(cx + 7, ARROW_IMAGE_SIZE - 5);
  ctx.lineTo(cx - 7, ARROW_IMAGE_SIZE - 5);
  ctx.closePath();
  ctx.fill();
  return ctx.getImageData(0, 0, ARROW_IMAGE_SIZE, ARROW_IMAGE_SIZE);
}

export function buildArcArrowSizeExpression(
  range: { min: number; max: number } | null,
  sizeRange: [number, number] = [0.55, 1.05]
): MapLibreGL.ExpressionSpecification | number {
  if (!range) return sizeRange[0];
  const [sizeMin, sizeMax] = sizeRange;
  if (range.min === range.max) return (sizeMin + sizeMax) / 2;
  return [
    'interpolate',
    ['linear'],
    ['coalesce', ['get', 'value'], range.min],
    range.min,
    sizeMin,
    range.max,
    sizeMax,
  ];
}
