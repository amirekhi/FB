import type {
  InfographicComponentBaseConfig,
  InfographicHierarchyNode,
  InfographicParseResult,
} from './types';
import {
  loadInfographicComponentRecord,
  normalizeInfographicComponentId,
  parseInfographicHierarchyNode,
  readInfographicString,
} from './parse-infographic-component-syntax.util';

export type InfographicHierarchyMindmapConfig = InfographicComponentBaseConfig & {
  root: InfographicHierarchyNode;
};

export function createHierarchyMindmapParser(options: {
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

  /**
   * AntV / LLM fences often emit top-level `items:` branches instead of a
   * single `root:` object. Wrap those as `{ label: title, children: items }`.
   */
  function resolveHierarchyRootRaw(rootDoc: Record<string, unknown>): unknown {
    const explicit = rootDoc.root ?? rootDoc.tree ?? rootDoc.hierarchy;
    if (explicit != null) return explicit;

    const branches = rootDoc.items ?? rootDoc.children ?? rootDoc.nodes;
    if (!Array.isArray(branches) || branches.length === 0) return undefined;

    const label =
      readInfographicString(rootDoc.title) ??
      readInfographicString(rootDoc.label) ??
      readInfographicString(rootDoc.name) ??
      'Root';
    return { label, children: branches };
  }

  function fromRecord(
    rootDoc: Record<string, unknown>,
  ): InfographicParseResult<InfographicHierarchyMindmapConfig> {
    const errors: string[] = [];
    const rawType =
      readInfographicString(rootDoc.componentType) ?? options.canonicalId;
    const normalized = normalizeInfographicComponentId(rawType);
    if (
      !accepted.has(rawType.toLowerCase()) &&
      normalized !== options.canonicalId
    ) {
      errors.push(`componentType must be ${options.canonicalId}`);
    }

    const tree = parseInfographicHierarchyNode(
      resolveHierarchyRootRaw(rootDoc),
      errors,
      'root',
    );
    if (!tree && errors.length === 0) {
      errors.push('root hierarchy is required');
    }

    if (errors.length > 0 || !tree) return { errors };

    return {
      config: {
        componentType: options.canonicalId,
        title: readInfographicString(rootDoc.title),
        desc:
          readInfographicString(rootDoc.desc) ??
          readInfographicString(rootDoc.description) ??
          readInfographicString(rootDoc.subtitle),
        root: tree,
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
