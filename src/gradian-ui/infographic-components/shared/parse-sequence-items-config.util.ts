import type {
  InfographicComponentBaseConfig,
  InfographicParseResult,
  InfographicSequenceItem,
} from './types';
import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicSequenceItems,
  readInfographicString,
  resolveInfographicSequencesRaw,
} from './parse-infographic-component-syntax.util';

export type InfographicSequenceItemsConfig = InfographicComponentBaseConfig & {
  sequences: InfographicSequenceItem[];
};

export function createSequenceItemsParser(options: {
  canonicalId: string;
  acceptedIds?: string[];
}) {
  const accepted = new Set(
    (
      options.acceptedIds ?? [
        options.canonicalId,
        options.canonicalId.replace(/^infographic-/, ''),
      ]
    ).map((id) => id.toLowerCase()),
  );

  function fromRecord(
    root: Record<string, unknown>,
  ): InfographicParseResult<InfographicSequenceItemsConfig> {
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

    const sequences = parseInfographicSequenceItems(
      resolveInfographicSequencesRaw(root),
      errors,
    );
    if (sequences.length === 0 && errors.length === 0) {
      errors.push('sequences must include at least one item');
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
        sequences,
      },
      errors: [],
    };
  }

  function fromYaml(source: string) {
    const loaded = loadInfographicComponentRecord(source);
    if (!loaded.root) return { errors: loaded.errors };
    return fromRecord(loaded.root);
  }

  return { fromRecord, fromYaml, canonicalId: options.canonicalId };
}
