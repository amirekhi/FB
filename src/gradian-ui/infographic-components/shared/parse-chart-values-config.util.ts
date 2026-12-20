import type { InfographicComponentBaseConfig, InfographicParseResult, InfographicValueItem } from './types';
import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicValueItems,
  readInfographicString,
  resolveInfographicValuesRaw,
} from './parse-infographic-component-syntax.util';

export type InfographicChartValuesConfig = InfographicComponentBaseConfig & {
  values: InfographicValueItem[];
};

export function createChartValuesParser(options: {
  canonicalId: string;
  acceptedIds?: string[];
}) {
  const accepted = new Set(
    (options.acceptedIds ?? [options.canonicalId, options.canonicalId.replace(/^infographic-/, '')]).map(
      (id) => id.toLowerCase(),
    ),
  );

  function fromRecord(
    root: Record<string, unknown>,
  ): InfographicParseResult<InfographicChartValuesConfig> {
    const errors: string[] = [];
    const rawType =
      readInfographicString(root.componentType) ?? options.canonicalId;
    const normalized = normalizeInfographicComponentId(rawType);
    if (
      !accepted.has(rawType.toLowerCase()) &&
      normalized !== options.canonicalId
    ) {
      errors.push(`componentType must be ${options.canonicalId}`);
    }

    const values = parseInfographicValueItems(
      resolveInfographicValuesRaw(root),
      errors,
    );
    if (values.length === 0 && errors.length === 0) {
      errors.push('values must include at least one row');
    }

    if (errors.length > 0) return { errors };

    return {
      config: {
        componentType: options.canonicalId,
        title: readInfographicString(root.title),
        desc:
          readInfographicString(root.desc) ??
          readInfographicString(root.description) ??
          readInfographicString(root.subtitle),
        values,
      },
      errors: [],
    };
  }

  function fromYaml(source: string): InfographicParseResult<InfographicChartValuesConfig> {
    const loaded = loadInfographicComponentRecord(source);
    if (!loaded.root) return { errors: loaded.errors };
    return fromRecord(loaded.root);
  }

  return { fromRecord, fromYaml, canonicalId: options.canonicalId };
}
