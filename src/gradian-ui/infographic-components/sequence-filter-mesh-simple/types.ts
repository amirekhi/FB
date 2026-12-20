import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_FILTER_MESH_SIMPLE_ID =
  'infographic-sequence-filter-mesh-simple' as const;

export type InfographicSequenceFilterMeshSimpleConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceFilterMeshSimpleProps = {
  config: InfographicSequenceFilterMeshSimpleConfig;
  className?: string;
};
