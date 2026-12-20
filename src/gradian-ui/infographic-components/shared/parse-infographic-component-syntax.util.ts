import yaml from 'js-yaml';
import {
  extractFenceComponentType,
  stripFenceComponentType,
} from '@/gradian-ui/data-display/markdown/utils/fence-component-type.util';
import { stripInfographicThemeSyntax } from '@/gradian-ui/data-display/markdown/utils/infographic/infographic-theme';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import { parseInfographicNumeric } from './nice-ticks';
import type {
  InfographicCompareChild,
  InfographicCompareColumn,
  InfographicCompareItem,
  InfographicFlowNode,
  InfographicFlowRelation,
  InfographicHierarchyNode,
  InfographicInteractionLane,
  InfographicInteractionState,
  InfographicListItem,
  InfographicSequenceItem,
  InfographicValueItem,
} from './types';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function readInfographicString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const row = asRecord(value);
  if (!row) return undefined;
  return (
    readInfographicString(row.en) ??
    readInfographicString(row.fa) ??
    readInfographicString(row.label) ??
    readInfographicString(row.text) ??
    readInfographicString(row.value)
  );
}

/**
 * Convert AntV space-DSL fragments into colon-YAML so `js-yaml` can load them.
 * Handles:
 *   componentType:foo
 *   data
 *     lists
 *       - label Step 1
 *         desc Start
 */
export function antvDslToYaml(source: string): string {
  const lines = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];

  for (const line of lines) {
    if (!line.trim()) {
      out.push('');
      continue;
    }

    const componentType = /^([ \t]*componentType)\s*:\s*(.+)$/i.exec(line);
    if (componentType) {
      out.push(`${componentType[1]}: ${componentType[2]!.trim()}`);
      continue;
    }

    // List item start: "- label Step 1" / "- label: Step 1"
    const listItem = /^([ \t]*-\s+)([A-Za-z_][\w-]*)\s+(.+)$/.exec(line);
    if (listItem && !listItem[2]!.includes(':')) {
      const indent = listItem[1]!;
      const key = listItem[2]!;
      const rest = listItem[3]!.trim();
      if (/^:/.test(rest)) {
        out.push(line);
      } else {
        out.push(`${indent}${key}: ${rest}`);
      }
      continue;
    }

    // Flow edge with label: "  a - SYN=1 -> b" or "  a <- Data -> b"
    const labeledBi =
      /^([ \t]+)([A-Za-z_][\w-]*)\s*<-\s*(.+?)\s*->\s*([A-Za-z_][\w-]*)\s*$/.exec(
        line,
      );
    if (labeledBi) {
      out.push(`${labeledBi[1]}- from: ${labeledBi[2]}`);
      out.push(`${labeledBi[1]}  to: ${labeledBi[4]}`);
      out.push(`${labeledBi[1]}  label: ${JSON.stringify(labeledBi[3]!.trim())}`);
      out.push(`${labeledBi[1]}  bidirectional: true`);
      continue;
    }
    const labeled =
      /^([ \t]+)([A-Za-z_][\w-]*)\s*-\s*(.+?)\s*->\s*([A-Za-z_][\w-]*)\s*$/.exec(
        line,
      );
    if (labeled) {
      out.push(`${labeled[1]}- from: ${labeled[2]}`);
      out.push(`${labeled[1]}  to: ${labeled[4]}`);
      out.push(`${labeled[1]}  label: ${JSON.stringify(labeled[3]!.trim())}`);
      continue;
    }
    // Flow edge: "  start -> submit"
    const relation = /^([ \t]+)([A-Za-z_][\w-]*)\s*->\s*([A-Za-z_][\w-]*)\s*$/.exec(
      line,
    );
    if (relation) {
      out.push(`${relation[1]}- from: ${relation[2]}`);
      out.push(`${relation[1]}  to: ${relation[3]}`);
      continue;
    }

    // Nested field: "    desc Start" (no colon yet)
    const field = /^([ \t]+)([A-Za-z_][\w-]*)\s+(.+)$/.exec(line);
    if (field && !line.includes(':')) {
      out.push(`${field[1]}${field[2]}: ${field[3]!.trim()}`);
      continue;
    }

    // Bare section keys: "data" / "  lists" / "theme"
    const bare = /^([ \t]*)([A-Za-z_][\w-]*)\s*$/.exec(line);
    if (bare) {
      out.push(`${bare[1]}${bare[2]}:`);
      continue;
    }

    out.push(line);
  }

  return out.join('\n');
}

export function loadInfographicComponentRecord(source: string): {
  root: Record<string, unknown> | null;
  componentType?: string;
  errors: string[];
} {
  const trimmed = stripInfographicThemeSyntax(source.replace(/^\uFEFF/, '').trim());
  if (!trimmed) return { root: null, errors: ['Source is empty'] };

  const componentType = extractFenceComponentType(trimmed);
  const body = stripInfographicThemeSyntax(stripFenceComponentType(trimmed).trim());
  const candidates = [
    normalizeLlmYamlSource(body || trimmed),
    antvDslToYaml(body || trimmed),
    normalizeLlmYamlSource(antvDslToYaml(body || trimmed)),
  ];

  const errors: string[] = [];
  for (const candidate of candidates) {
    try {
      const parsed = yaml.load(candidate);
      const root = asRecord(parsed);
      if (!root) {
        errors.push('Root must be a mapping');
        continue;
      }
      const data = asRecord(root.data);
      const merged: Record<string, unknown> = data ? { ...data, ...root } : { ...root };
      delete merged.data;
      if (componentType) merged.componentType = componentType;
      else if (!merged.componentType && root.componentType) {
        merged.componentType = root.componentType;
      }
      return {
        root: merged,
        componentType:
          readInfographicString(merged.componentType) ?? componentType,
        errors: [],
      };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'YAML parse failed');
    }
  }

  return { root: null, componentType, errors: errors.slice(0, 3) };
}

export function parseInfographicListItems(
  raw: unknown,
  errors: string[],
): InfographicListItem[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('lists must be an array');
    return [];
  }

  const items: InfographicListItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`lists[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`lists[${index}] requires label`);
      return;
    }
    items.push({
      label,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description) ??
        readInfographicString(row.subtitle),
      value:
        readInfographicString(row.value) ??
        readInfographicString(row.number) ??
        readInfographicString(row.step),
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return items;
}

export function parseInfographicValueItems(
  raw: unknown,
  errors: string[],
  fieldName = 'values',
): InfographicValueItem[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push(`${fieldName} must be an array`);
    return [];
  }

  const items: InfographicValueItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${fieldName}[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name) ??
      readInfographicString(row.year) ??
      readInfographicString(row.x);
    if (!label) {
      errors.push(`${fieldName}[${index}] requires label`);
      return;
    }
    const numeric =
      parseInfographicNumeric(row.value) ??
      parseInfographicNumeric(row.y) ??
      parseInfographicNumeric(row.amount) ??
      parseInfographicNumeric(row.number);
    if (numeric == null) {
      errors.push(`${fieldName}[${index}] requires numeric value`);
      return;
    }
    items.push({
      label,
      value: numeric,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description) ??
        readInfographicString(row.subtitle),
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return items;
}

export function parseInfographicCompareColumns(
  raw: unknown,
  errors: string[],
): InfographicCompareColumn[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('compares must be an array');
    return [];
  }

  const columns: InfographicCompareColumn[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`compares[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`compares[${index}] requires label`);
      return;
    }

    const childrenRaw = row.children ?? row.items ?? row.lists;
    const children: InfographicCompareChild[] = [];
    if (Array.isArray(childrenRaw)) {
      childrenRaw.forEach((childEntry, childIndex) => {
        const child = asRecord(childEntry);
        if (!child) {
          errors.push(`compares[${index}].children[${childIndex}] must be an object`);
          return;
        }
        const childLabel =
          readInfographicString(child.label) ??
          readInfographicString(child.title);
        if (!childLabel) {
          errors.push(`compares[${index}].children[${childIndex}] requires label`);
          return;
        }
        children.push({
          label: childLabel,
          desc:
            readInfographicString(child.desc) ??
            readInfographicString(child.description),
        });
      });
    }

    columns.push({
      label,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description),
      children,
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return columns;
}

/** Resolve chart `values` from common AntV / YAML aliases. */
export function resolveInfographicValuesRaw(
  root: Record<string, unknown>,
): unknown {
  return root.values ?? root.data ?? root.items ?? root.lists ?? root.series;
}

export function parseInfographicCompareItems(
  raw: unknown,
  errors: string[],
): InfographicCompareItem[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('compares must be an array');
    return [];
  }

  const items: InfographicCompareItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`compares[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`compares[${index}] requires label`);
      return;
    }
    items.push({
      label,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description),
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return items;
}

export function parseInfographicHierarchyNode(
  raw: unknown,
  errors: string[],
  path = 'root',
): InfographicHierarchyNode | undefined {
  const row = asRecord(raw);
  if (!row) {
    errors.push(`${path} must be an object`);
    return undefined;
  }
  const label =
    readInfographicString(row.label) ??
    readInfographicString(row.title) ??
    readInfographicString(row.name);
  if (!label) {
    errors.push(`${path} requires label`);
    return undefined;
  }

  const childrenRaw = row.children ?? row.items;
  const children: InfographicHierarchyNode[] = [];
  if (Array.isArray(childrenRaw)) {
    childrenRaw.forEach((child, index) => {
      const parsed = parseInfographicHierarchyNode(
        child,
        errors,
        `${path}.children[${index}]`,
      );
      if (parsed) children.push(parsed);
    });
  }

  return {
    label,
    value: parseInfographicNumeric(row.value),
    desc:
      readInfographicString(row.desc) ??
      readInfographicString(row.description),
    icon: readInfographicString(row.icon),
    color:
      readInfographicString(row.color) ?? readInfographicString(row.fill),
    children,
  };
}

export function formatInfographicStepNumber(
  index: number,
  explicit?: string,
): string {
  const custom = explicit?.trim();
  if (custom) return custom;
  return String(index + 1).padStart(2, '0');
}

/** Strip optional `infographic-` prefix for id matching. */
export function normalizeInfographicComponentId(raw: string | undefined): string {
  const id = (raw ?? '').trim().toLowerCase();
  if (!id) return '';
  return id.startsWith('infographic-') ? id : `infographic-${id}`;
}

const LAYOUT_TOKEN_RE =
  /(?:^|\s)(?:(?:layout|variant)[=:])?(full|wide|default|compact)(?=\s|$)/gi;

function stripInfographicLayoutTokens(value: string): string {
  return value.replace(LAYOUT_TOKEN_RE, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Convert AntV / legacy ```infographic fences into React component YAML:
 * `componentType:infographic-<antv-id>` + data body.
 *
 * Accepts:
 * - `componentType:compare-quadrant-quarter-simple-card` / `infographic-…`
 * - fence meta / language `infographic compare-quadrant-quarter-simple-card`
 * - body first line `infographic compare-quadrant-quarter-simple-card`
 */
export function toInfographicComponentSource(
  code: string,
  options?: { fenceMeta?: string; fenceLanguage?: string },
): string {
  // Drop legacy AntV theme/palette blocks before mapping to React component YAML.
  const trimmed = stripInfographicThemeSyntax(
    code.replace(/^\uFEFF/, '').replace(/\n$/, '').trim(),
  );
  if (!trimmed) return trimmed;

  let type =
    extractFenceComponentType(trimmed) ??
    (() => {
      const meta = options?.fenceMeta?.trim();
      if (meta) {
        const cleaned = stripInfographicLayoutTokens(meta);
        if (cleaned) return cleaned;
      }
      const lang = options?.fenceLanguage?.trim() ?? '';
      const langMatch = /^infographic(?:-component)?\s+(.+)$/i.exec(lang);
      if (langMatch?.[1]) {
        const cleaned = stripInfographicLayoutTokens(langMatch[1]);
        if (cleaned) return cleaned;
      }
      return undefined;
    })();

  let body = stripFenceComponentType(trimmed).trim();

  // AntV DSL head: "infographic compare-swot" / "infographic-compare-swot" (+ optional layout)
  const firstLine = body.split(/\r?\n/, 1)[0]?.trim() ?? '';
  const antvHead = /^infographic[\s-]+(.+)$/i.exec(firstLine);
  if (antvHead?.[1]) {
    const cleaned = stripInfographicLayoutTokens(antvHead[1]);
    if (cleaned && !type) type = cleaned;
    body = body.replace(/^[^\n]*\n?/, '').trim();
  }

  if (!type) {
    // Bare first token before data (rare): "compare-swot\ndata"
    const bare = /^([A-Za-z][\w.-]*)\s*$/m.exec(body.split(/\r?\n/, 1)[0] ?? '');
    if (bare?.[1] && !/^data$/i.test(bare[1])) {
      type = bare[1];
      body = body.replace(/^[^\n]*\n?/, '').trim();
    }
  }

  // Theme may sit after `data` body — strip again so js-yaml only sees component fields.
  body = stripInfographicThemeSyntax(body);

  const id = normalizeInfographicComponentId(
    type ? stripInfographicLayoutTokens(type) : '',
  );
  if (!id) return trimmed;
  return body ? `componentType:${id}\n${body}` : `componentType:${id}`;
}

export function resolveInfographicSequencesRaw(
  root: Record<string, unknown>,
): unknown {
  return root.sequences ?? root.lists ?? root.items ?? root.steps ?? root.values;
}

export function parseInfographicSequenceItems(
  raw: unknown,
  errors: string[],
  fieldName = 'sequences',
): InfographicSequenceItem[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push(`${fieldName} must be an array`);
    return [];
  }

  const items: InfographicSequenceItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${fieldName}[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`${fieldName}[${index}] requires label`);
      return;
    }
    items.push({
      label,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description),
      value: parseInfographicNumeric(row.value),
      time:
        readInfographicString(row.time) ??
        readInfographicString(row.year) ??
        readInfographicString(row.date),
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return items;
}

export function parseInfographicFlowNodes(
  raw: unknown,
  errors: string[],
): InfographicFlowNode[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('nodes must be an array');
    return [];
  }
  const nodes: InfographicFlowNode[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`nodes[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`nodes[${index}] requires label`);
      return;
    }
    const id =
      readInfographicString(row.id) ??
      label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    nodes.push({
      id,
      label,
      desc:
        readInfographicString(row.desc) ??
        readInfographicString(row.description),
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
    });
  });
  return nodes;
}

export function parseInfographicFlowRelations(
  raw: unknown,
  errors: string[],
): InfographicFlowRelation[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('relations must be an array');
    return [];
  }
  const relations: InfographicFlowRelation[] = [];
  raw.forEach((entry, index) => {
    if (typeof entry === 'string') {
      const bi = entry
        .trim()
        .match(/^([A-Za-z_][\w-]*)\s*<-\s*(.+?)\s*->\s*([A-Za-z_][\w-]*)$/);
      if (bi) {
        relations.push({
          from: bi[1]!,
          to: bi[3]!,
          label: bi[2]!.trim(),
          bidirectional: true,
        });
        return;
      }
      const labeled = entry
        .trim()
        .match(/^([A-Za-z_][\w-]*)\s*-\s*(.+?)\s*->\s*([A-Za-z_][\w-]*)$/);
      if (labeled) {
        relations.push({
          from: labeled[1]!,
          to: labeled[3]!,
          label: labeled[2]!.trim(),
        });
        return;
      }
      const match = entry.trim().match(/^([A-Za-z_][\w-]*)\s*->\s*([A-Za-z_][\w-]*)$/);
      if (!match) {
        errors.push(`relations[${index}] must look like "from -> to"`);
        return;
      }
      relations.push({ from: match[1]!, to: match[2]! });
      return;
    }
    const row = asRecord(entry);
    if (!row) {
      errors.push(`relations[${index}] must be an object or "from -> to" string`);
      return;
    }
    const from =
      readInfographicString(row.from) ?? readInfographicString(row.source);
    const to =
      readInfographicString(row.to) ?? readInfographicString(row.target);
    if (!from || !to) {
      errors.push(`relations[${index}] requires from and to`);
      return;
    }
    const label = readInfographicString(row.label);
    const bidirectional =
      row.bidirectional === true ||
      String(row.bidirectional).toLowerCase() === 'true';
    relations.push({
      from,
      to,
      ...(label ? { label } : {}),
      ...(bidirectional ? { bidirectional: true } : {}),
    });
  });
  return relations;
}

export function parseInfographicInteractionLanes(
  raw: unknown,
  errors: string[],
): InfographicInteractionLane[] {
  if (!Array.isArray(raw)) {
    if (raw != null) errors.push('sequences must be an array of lanes');
    return [];
  }
  const lanes: InfographicInteractionLane[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`sequences[${index}] must be an object`);
      return;
    }
    const label =
      readInfographicString(row.label) ??
      readInfographicString(row.title) ??
      readInfographicString(row.name);
    if (!label) {
      errors.push(`sequences[${index}] requires label`);
      return;
    }
    const childrenRaw = row.children ?? row.states ?? row.items;
    const children: InfographicInteractionState[] = [];
    if (Array.isArray(childrenRaw)) {
      childrenRaw.forEach((childEntry, childIndex) => {
        const child = asRecord(childEntry);
        if (!child) {
          errors.push(`sequences[${index}].children[${childIndex}] must be an object`);
          return;
        }
        const childLabel =
          readInfographicString(child.label) ??
          readInfographicString(child.title);
        if (!childLabel) {
          errors.push(`sequences[${index}].children[${childIndex}] requires label`);
          return;
        }
        const id =
          readInfographicString(child.id) ??
          `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${childLabel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')}`;
        children.push({
          id,
          label: childLabel,
          icon: readInfographicString(child.icon),
          step: parseInfographicNumeric(child.step),
        });
      });
    }
    lanes.push({
      label,
      icon: readInfographicString(row.icon),
      color:
        readInfographicString(row.color) ?? readInfographicString(row.fill),
      children,
    });
  });
  return lanes;
}
