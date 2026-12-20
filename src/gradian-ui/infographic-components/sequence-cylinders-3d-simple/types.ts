import type { InfographicSequenceItemsConfig } from '../shared/parse-sequence-items-config.util';

export const INFOGRAPHIC_SEQUENCE_CYLINDERS_3D_SIMPLE_ID =
  'infographic-sequence-cylinders-3d-simple' as const;

export type InfographicSequenceCylinders3dSimpleConfig =
  InfographicSequenceItemsConfig;

export type InfographicSequenceCylinders3dSimpleProps = {
  config: InfographicSequenceCylinders3dSimpleConfig;
  className?: string;
};
