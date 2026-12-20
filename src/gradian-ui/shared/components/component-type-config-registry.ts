/**
 * Single source of truth for component config keys per component id.
 * Data is embedded in `data/component-registry.json` as `configSchema`.
 */
import componentRegistryData from '../../../../data/component-registry.json';
import type { ComponentConfigSchema } from './component-config-schema.types';

type ComponentWithSchema = {
  id: string;
  configSchema?: ComponentConfigSchema;
};

const registryList = componentRegistryData as ComponentWithSchema[];

export const COMPONENT_TYPE_CONFIG_REGISTRY = registryList.reduce<Record<string, ComponentConfigSchema>>(
  (acc, component) => {
    if (component.configSchema?.fields?.length) {
      acc[component.id] = component.configSchema;
    }
    return acc;
  },
  {}
);

/** Resolved config schema field list for a registry component id (e.g. `slider`, `number`). */
export function getComponentTypeConfigSchema(componentId: string): ComponentConfigSchema | undefined {
  return COMPONENT_TYPE_CONFIG_REGISTRY[componentId];
}
