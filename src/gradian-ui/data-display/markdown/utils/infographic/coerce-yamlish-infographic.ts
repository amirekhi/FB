import yaml from 'js-yaml';

type YamlishNode = {
  id?: unknown;
  label?: unknown;
  title?: unknown;
  description?: unknown;
  desc?: unknown;
  children?: unknown;
  value?: unknown;
  icon?: unknown;
  time?: unknown;
  date?: unknown;
  badge?: unknown;
  number?: unknown;
  step?: unknown;
  category?: unknown;
  letter?: unknown;
  status?: unknown;
  left_card?: unknown;
  right_card?: unknown;
  leftCard?: unknown;
  rightCard?: unknown;
};

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function asRecord(value: unknown): YamlishNode | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as YamlishNode;
}

/** Map loose icon tokens to AntV-style icon ids. */
function normalizeIcon(raw: string): string {
  const icon = raw.trim();
  if (!icon) return '';
  if (icon.includes('/')) return icon;
  const map: Record<string, string> = {
    build: 'lucide/hammer',
    settings: 'lucide/settings',
    business: 'lucide/briefcase',
    psychology: 'lucide/brain',
  };
  return map[icon.toLowerCase()] ?? `lucide/${icon}`;
}

/** True when body looks like colon-YAML rather than AntV space-DSL. */
export function looksYamlishInfographicBody(body: string): boolean {
  if (!body.trim()) return false;
  if (
    /^data\s*$/m.test(body) &&
    /^\s+title\s+\S/m.test(body) &&
    !/^(title|nodes|rows|steps|milestones)\s*:/m.test(body)
  ) {
    return false;
  }
  return (
    /^(title|subtitle|desc|description|nodes|items|values|compares|sequences|lists|rows|steps|milestones)\s*:/m.test(
      body,
    ) ||
    /^\s+-\s+id\s*:/m.test(body) ||
    /^\s+(label|description|color|children|category|left_card|right_card)\s*:/m.test(body)
  );
}

function emitItemFields(
  indent: number,
  opts: {
    label: string;
    desc?: string;
    value?: string;
    icon?: string;
    time?: string;
  },
): string[] {
  const pad = ' '.repeat(indent);
  const lines = [`${pad}- label ${opts.label}`];
  if (opts.value) lines.push(`${pad}  value ${opts.value}`);
  if (opts.desc) lines.push(`${pad}  desc ${opts.desc}`);
  if (opts.time) lines.push(`${pad}  time ${opts.time}`);
  if (opts.icon) lines.push(`${pad}  icon ${normalizeIcon(opts.icon)}`);
  return lines;
}

function emitHierarchyItem(node: YamlishNode, indent: number): string[] {
  const label =
    asText(node.label) || asText(node.title) || asText(node.id) || 'Item';
  const lines = emitItemFields(indent, {
    label,
    desc: asText(node.description) || asText(node.desc),
    value: asText(node.value) || asText(node.number),
    icon: asText(node.icon),
    time: asText(node.time) || asText(node.date),
  });
  const children = Array.isArray(node.children) ? node.children : [];
  if (children.length > 0) {
    const pad = ' '.repeat(indent);
    lines.push(`${pad}  children`);
    for (const child of children) {
      const rec = asRecord(child);
      if (!rec) continue;
      lines.push(...emitHierarchyItem(rec, indent + 4));
    }
  }
  return lines;
}

function emitListItems(items: unknown[], indent: number): string[] {
  const lines: string[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      lines.push(...emitItemFields(indent, { label: item.trim() }));
      continue;
    }
    const rec = asRecord(item);
    if (!rec) continue;
    lines.push(...emitHierarchyItem(rec, indent));
  }
  return lines;
}

function emitStepsAsSequences(steps: unknown[], indent: number): string[] {
  const lines: string[] = [];
  for (const step of steps) {
    const rec = asRecord(step);
    if (!rec) continue;
    const label =
      asText(rec.title) || asText(rec.label) || asText(rec.step) || asText(rec.id) || 'Step';
    lines.push(
      ...emitItemFields(indent, {
        label,
        desc: asText(rec.description) || asText(rec.desc),
        value: asText(rec.number) || asText(rec.value) || asText(rec.step),
        icon: asText(rec.icon),
        time: asText(rec.time) || asText(rec.date),
      }),
    );
  }
  return lines;
}

function emitMilestonesAsSequences(milestones: unknown[], indent: number): string[] {
  const lines: string[] = [];
  for (const milestone of milestones) {
    const rec = asRecord(milestone);
    if (!rec) continue;
    const badge = asText(rec.badge);
    const title = asText(rec.title) || asText(rec.label) || 'Milestone';
    lines.push(
      ...emitItemFields(indent, {
        label: badge ? `${badge}: ${title}` : title,
        desc: asText(rec.description) || asText(rec.desc),
        time: asText(rec.date) || asText(rec.time),
        icon: asText(rec.icon) || 'lucide/flag',
      }),
    );
  }
  return lines;
}

/** Convert LLM `rows` with left_card/right_card into AntV `compares`. */
function emitRowsAsCompares(rows: unknown[], indent: number): string[] {
  const lines: string[] = [];
  const childIndent = indent + 4;
  for (const row of rows) {
    const rec = asRecord(row);
    if (!rec) continue;
    const left = asRecord(rec.left_card ?? rec.leftCard);
    const right = asRecord(rec.right_card ?? rec.rightCard);
    const category = asText(rec.category) || asText(rec.label) || asText(rec.title);
    const letter = asText(left?.letter) || asText(rec.letter);
    const rowLabel = letter && category ? `${letter} · ${category}` : category || letter || 'Compare';
    const pad = ' '.repeat(indent);
    lines.push(`${pad}- label ${rowLabel}`);
    lines.push(`${pad}  children`);
    if (left) {
      lines.push(
        ...emitItemFields(childIndent, {
          label: asText(left.title) || asText(left.label) || 'Current',
          desc: asText(left.description) || asText(left.desc) || asText(left.status),
        }),
      );
    }
    if (right) {
      lines.push(
        ...emitItemFields(childIndent, {
          label: asText(right.title) || asText(right.label) || 'Target',
          desc: asText(right.description) || asText(right.desc) || asText(right.status),
        }),
      );
    }
  }
  return lines;
}

/**
 * Convert common LLM YAML mistakes under `infographic <template>` into AntV DSL.
 * Supports nodes/items, rows (→ compares), steps/milestones (→ sequences).
 */
export function coerceYamlishInfographicSyntax(syntax: string): string | null {
  const trimmed = syntax.replace(/\n$/, '').trim();
  if (!trimmed) return null;

  const lines = trimmed.split(/\r?\n/);
  const first = lines[0]?.trim() ?? '';
  const hasInfographicPrefix = /^infographic[\s-]/i.test(first);
  const templateLine = hasInfographicPrefix ? first : null;
  const body = (hasInfographicPrefix ? lines.slice(1).join('\n') : trimmed).trim();
  if (!body || !looksYamlishInfographicBody(body)) return null;

  let parsed: unknown;
  try {
    parsed = yaml.load(body);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;

  const title = asText(obj.title);
  const desc = asText(obj.subtitle) || asText(obj.desc) || asText(obj.description);
  const nodes = Array.isArray(obj.nodes) ? obj.nodes : null;
  const items = Array.isArray(obj.items) ? obj.items : null;
  const values = Array.isArray(obj.values) ? obj.values : null;
  const compares = Array.isArray(obj.compares) ? obj.compares : null;
  const sequences = Array.isArray(obj.sequences) ? obj.sequences : null;
  const lists = Array.isArray(obj.lists) ? obj.lists : null;
  const rows = Array.isArray(obj.rows) ? obj.rows : null;
  const steps = Array.isArray(obj.steps) ? obj.steps : null;
  const milestones = Array.isArray(obj.milestones) ? obj.milestones : null;

  const hasData =
    (nodes && nodes.length > 0) ||
    (items && items.length > 0) ||
    (values && values.length > 0) ||
    (compares && compares.length > 0) ||
    (sequences && sequences.length > 0) ||
    (lists && lists.length > 0) ||
    (rows && rows.length > 0) ||
    (steps && steps.length > 0) ||
    (milestones && milestones.length > 0);
  if (!hasData) return null;

  const out: string[] = [];
  if (templateLine) out.push(templateLine);
  out.push('data');
  if (title) out.push(`  title ${title}`);
  if (desc) out.push(`  desc ${desc}`);

  if (rows && rows.length > 0) {
    out.push('  compares');
    out.push(...emitRowsAsCompares(rows, 4));
  } else if (steps && steps.length > 0) {
    out.push('  sequences');
    out.push(...emitStepsAsSequences(steps, 4));
  } else if (milestones && milestones.length > 0) {
    out.push('  sequences');
    out.push(...emitMilestonesAsSequences(milestones, 4));
  } else if (sequences && sequences.length > 0) {
    out.push('  sequences');
    out.push(...emitListItems(sequences, 4));
  } else if (lists && lists.length > 0) {
    out.push('  lists');
    out.push(...emitListItems(lists, 4));
  } else if (nodes) {
    out.push('  items');
    const roots = nodes.filter((n): n is YamlishNode => Boolean(asRecord(n)));
    const onlyRoot = roots.length === 1 ? roots[0] : null;
    const onlyRootChildren =
      onlyRoot && Array.isArray(onlyRoot.children)
        ? onlyRoot.children.filter((c): c is YamlishNode => Boolean(asRecord(c)))
        : [];
    if (onlyRoot && onlyRootChildren.length > 0) {
      const rootLabel = asText(onlyRoot.label) || asText(onlyRoot.title);
      if (rootLabel && !title) {
        const dataIdx = out.indexOf('data');
        if (dataIdx >= 0) out.splice(dataIdx + 1, 0, `  title ${rootLabel}`);
      }
      for (const child of onlyRootChildren) {
        out.push(...emitHierarchyItem(child, 4));
      }
    } else {
      for (const node of roots) {
        out.push(...emitHierarchyItem(node, 4));
      }
    }
  } else if (compares) {
    out.push('  compares');
    out.push(...emitListItems(compares, 4));
  } else if (values) {
    out.push('  values');
    out.push(...emitListItems(values, 4));
  } else {
    out.push('  items');
    out.push(...emitListItems(items ?? [], 4));
  }

  return out.join('\n');
}
