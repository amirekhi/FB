import type { StyleSpecification, VectorSourceSpecification } from 'maplibre-gl';

export type BundledTileJson = {
  tiles?: string[];
  minzoom?: number;
  maxzoom?: number;
  attribution?: string;
  bounds?: number[];
};

export function vectorSourceFromTileJson(tileJson: BundledTileJson): VectorSourceSpecification {
  const source: VectorSourceSpecification = {
    type: 'vector',
    tiles: tileJson.tiles ?? [],
  };
  if (tileJson.minzoom !== undefined) source.minzoom = tileJson.minzoom;
  if (tileJson.maxzoom !== undefined) source.maxzoom = tileJson.maxzoom;
  if (tileJson.attribution) source.attribution = tileJson.attribution;
  if (tileJson.bounds?.length === 4) {
    source.bounds = tileJson.bounds as [number, number, number, number];
  }
  return source;
}

/** Replace a style's remote TileJSON `url` with an inlined bundled tile spec. */
export function applyBundledTileSource(
  style: StyleSpecification,
  sourceId: string,
  tileJson: BundledTileJson
): StyleSpecification {
  const source = style.sources?.[sourceId];
  if (!source || source.type !== 'vector') return style;
  return {
    ...style,
    sources: {
      ...style.sources,
      [sourceId]: vectorSourceFromTileJson(tileJson),
    },
  };
}
