/**
 * Parse ASCII/box-drawing trees (├── └── │) into nested nodes for markdown embeds.
 * Also accepts ASCII-pipe trees (`|-` / `L-`) and short box branches (`├─`).
 * Sanitizes side-by-side box diagrams into classic vertical trees first.
 */

export type AsciiTreeNode = {
  id: string;
  label: string;
  children: AsciiTreeNode[];
};

const BRANCH_MARKER = /[├└]/;
/** Pure vertical connectors (box or ASCII pipe). */
const PURE_CONNECTOR = /^[│|\s]+$/;
/** Classic / short box branch: `├──` / `└─` / `├────` */
const BRANCH_PREFIX = /^[├└]─+\s*/;
const BOX_DRAWING_CHARS =
  /[┌┐└┘├┤┬┴┼─━│┃▼▲►◄╔╗╚╝╠╣╦╩╬═║]/;
const BORDER_OR_CONNECTOR_ONLY =
  /^[\s┌┐└┘├┤┬┴┼─━│┃▼▲►◄╔╗╚╝╠╣╦╩╬═║\-]+$/;
const BULLET_PREFIX = /^[•\-\*●◦▪▫]\s*/;
const CLASSIC_TREE_BRANCH = /^[ \t]*[├└]─+/;
/**
 * ASCII-pipe trees LLMs often emit when avoiding Unicode box drawing:
 *   |- Epic
 *   |  |- Feature
 *   |  L- Sibling
 *   |     |- Deeper (space-padded)
 */
const ASCII_BRANCH_MARKER = /(?:\|-|L-|`-|\+-)\s+/;

/** Fence languages that explicitly mean hierarchy tree (always try parse). */
export const ASCII_TREE_EXPLICIT_LANGUAGES = new Set([
  'tree',
  'ascii-tree',
  'hierarchy',
]);

/** Plaintext fences that may auto-detect as trees. */
export const ASCII_TREE_PLAIN_LANGUAGES = new Set([
  'text',
  'plaintext',
  'txt',
  'plain',
  '',
]);

/** True when source looks like rectangular / multi-column box art, not ├── trees. */
export function looksLikeBoxDiagram(source: string): boolean {
  if (/┌/.test(source)) return true;
  if (CLASSIC_TREE_BRANCH.test(source)) return false;
  if (ASCII_BRANCH_MARKER.test(source) && /^[|\s]*(?:\|-|L-)/m.test(source)) {
    return false;
  }  const multiColRows = source
    .split('\n')
    .filter((line) => (line.match(/[│|]/g) ?? []).length >= 3);
  return multiColRows.length >= 2;
}

/** Split a line into text cells between vertical bars / pipes. */
function extractBoxCells(line: string): string[] {
  const parts = line.split(/[│|]/).map((part) => part.trim());
  return parts.filter((part) => {
    if (!part) return false;
    if (BORDER_OR_CONNECTOR_ONLY.test(part)) return false;
    if (/^[▼▲►◄]+$/.test(part)) return false;
    return true;
  });
}

/** Merge bullet + indented continuation lines into one label each. */
function groupBulletLines(lines: string[]): string[] {
  const items: string[] = [];
  let current: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (BULLET_PREFIX.test(trimmed)) {
      if (current) items.push(current);
      current = trimmed.replace(BULLET_PREFIX, '').trim();
      continue;
    }
    if (current) {
      current = `${current} ${trimmed}`.trim();
    } else {
      items.push(trimmed);
    }
  }
  if (current) items.push(current);
  return items.filter(Boolean);
}

function formatVerticalTree(
  root: string,
  branches: { title: string; items: string[] }[],
): string {
  const out: string[] = [root];
  branches.forEach((branch, branchIndex) => {
    const isLastBranch = branchIndex === branches.length - 1;
    const branchPrefix = isLastBranch ? '└── ' : '├── ';
    const childPad = isLastBranch ? '    ' : '│   ';
    out.push(`${branchPrefix}${branch.title}`);
    branch.items.forEach((item, itemIndex) => {
      const isLastItem = itemIndex === branch.items.length - 1;
      out.push(`${childPad}${isLastItem ? '└── ' : '├── '}${item}`);
    });
  });
  return out.join('\n');
}

/**
 * Convert side-by-side / boxed hierarchy art into a classic vertical ├── tree.
 * Returns null when the diagram cannot be interpreted.
 */
export function convertBoxDiagramToVerticalTree(source: string): string | null {
  const rows: string[][] = [];

  for (const line of source.replace(/\n$/, '').split('\n')) {
    if (!line.trim()) continue;
    if (BORDER_OR_CONNECTOR_ONLY.test(line.trim())) continue;

    const cells = extractBoxCells(line);
    if (cells.length === 0) {
      // Plain text line without bars (e.g. a title above boxes)
      const plain = line.replace(BOX_DRAWING_CHARS, '').trim();
      if (plain && !BORDER_OR_CONNECTOR_ONLY.test(plain)) {
        rows.push([plain]);
      }
      continue;
    }
    rows.push(cells);
  }

  if (rows.length < 2) return null;

  let rootIdx = rows.findIndex((row) => row.length === 1);
  if (rootIdx === -1) rootIdx = 0;
  const root = rows[rootIdx]![0]!.trim();
  if (!root) return null;

  let headerIdx = -1;
  for (let i = rootIdx + 1; i < rows.length; i++) {
    if (rows[i]!.length >= 2) {
      headerIdx = i;
      break;
    }
  }

  // Single-column stack under root
  if (headerIdx === -1) {
    const stackItems = rows
      .slice(rootIdx + 1)
      .map((row) => row[0]?.trim())
      .filter((label): label is string => Boolean(label));
    if (stackItems.length === 0) return null;
    return formatVerticalTree(
      root,
      stackItems.map((title) => ({ title, items: [] })),
    );
  }

  const headers = rows[headerIdx]!;
  const colCount = headers.length;
  const columns = headers.map((title) => ({
    title: title.trim(),
    lines: [] as string[],
  }));

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i]!;
    if (row.length === 1 && colCount > 1) continue;
    for (let c = 0; c < colCount; c++) {
      const cell = row[c]?.trim();
      if (cell) columns[c]!.lines.push(cell);
    }
  }

  const branches = columns
    .filter((col) => col.title)
    .map((col) => ({
      title: col.title,
      items: groupBulletLines(col.lines),
    }));

  if (branches.length === 0) return null;
  return formatVerticalTree(root, branches);
}

/**
 * Normalize hierarchy source before parse: convert box diagrams, leave classic trees.
 */
export function sanitizeAsciiTreeSource(source: string): string {
  const body = source.replace(/\n$/, '');
  if (!body.trim()) return body;
  if (!looksLikeBoxDiagram(body)) return body;
  return convertBoxDiagramToVerticalTree(body) ?? body;
}

function parseAsciiPipeBranch(
  raw: string,
): { depth: number; label: string } | null {
  const match = ASCII_BRANCH_MARKER.exec(raw);
  if (!match || match.index == null) return null;

  const before = raw.slice(0, match.index);
  // Only pipes / whitespace may precede the branch marker.
  if (before.length > 0 && !/^[|\s]+$/.test(before)) return null;

  const label = raw.slice(match.index + match[0].length).trim();
  if (!label) return null;

  // Depth from marker column. Typical step is 3 (`|  ` / `|- `).
  const depth = Math.max(1, Math.floor(match.index / 3) + 1);
  return { depth, label };
}

/**
 * Depth + label for one tree line, or null for blank / connector-only lines.
 * Indent unit is 4 columns (`│   ` / `    ` before `├──` / `└──`).
 */
export function parseAsciiTreeLine(
  line: string,
): { depth: number; label: string } | null {
  const raw = line.replace(/\r$/, '');
  if (!raw.trim()) return null;
  if (PURE_CONNECTOR.test(raw)) return null;
  if (BORDER_OR_CONNECTOR_ONLY.test(raw.trim())) return null;

  const asciiPipe = parseAsciiPipeBranch(raw);
  if (asciiPipe) return asciiPipe;

  const branchIdx = raw.search(BRANCH_MARKER);
  if (branchIdx === -1) {
    const leading = (raw.match(/^[ \t]*/)?.[0].length ?? 0);
    const label = raw.trim();
    if (!label) return null;
    // Skip leftover box walls that slipped through
    if (BOX_DRAWING_CHARS.test(label) && !CLASSIC_TREE_BRANCH.test(raw)) {
      const cleaned = label
        .replace(BOX_DRAWING_CHARS, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) return null;
      return { depth: Math.floor(leading / 4), label: cleaned };
    }
    return { depth: Math.floor(leading / 4), label };
  }

  // Classic / short box branch line (`├──` / `└─`)
  const afterMarker = raw.slice(branchIdx);
  if (BRANCH_PREFIX.test(afterMarker)) {
    const depth = Math.floor(branchIdx / 4) + 1;
    const label = afterMarker.replace(BRANCH_PREFIX, '').trim();
    if (!label) return null;
    return { depth, label };
  }

  // Box-corner `└`/`├` without dash label prefix — treat as border
  if (BORDER_OR_CONNECTOR_ONLY.test(raw.trim())) return null;
  return null;
}

/** Build a forest of nodes from ASCII tree source. */
export function parseAsciiTree(source: string): AsciiTreeNode[] {
  const sanitized = sanitizeAsciiTreeSource(source);
  const lines = sanitized.replace(/\n$/, '').split('\n');
  const roots: AsciiTreeNode[] = [];
  const stack: AsciiTreeNode[] = [];
  let seq = 0;

  for (const line of lines) {
    const parsed = parseAsciiTreeLine(line);
    if (!parsed) continue;

    const node: AsciiTreeNode = {
      id: `ascii-tree-${seq++}`,
      label: parsed.label,
      children: [],
    };

    while (stack.length > parsed.depth) {
      stack.pop();
    }

    if (stack.length === 0) {
      roots.push(node);
    } else {
      stack[stack.length - 1]!.children.push(node);
    }
    stack.push(node);
  }

  return roots;
}

/** Count branch markers (box-drawing or ASCII-pipe) in source. */
export function countAsciiTreeBranches(source: string): number {
  const box = (source.match(/[├└]/g) ?? []).length;
  const ascii = (source.match(/^[ \t|]*(?:\|-|L-|`-|\+-)\s+\S/gm) ?? []).length;
  return box + ascii;
}

/**
 * Whether a fenced code block should render as a hierarchy viewer.
 * Explicit `tree` / `ascii-tree` / `hierarchy`, or plaintext with ≥2 branch markers.
 */
export function isAsciiTreeCodeBlock(
  language: string | null | undefined,
  code: string,
): boolean {
  const lang = (language ?? '').toLowerCase().trim();
  const body = code.replace(/\n$/, '').trim();
  if (!body) return false;

  const sanitized = sanitizeAsciiTreeSource(body);
  const branches = countAsciiTreeBranches(sanitized);
  const isBox = looksLikeBoxDiagram(body);

  if (ASCII_TREE_EXPLICIT_LANGUAGES.has(lang)) {
    return (
      branches >= 1 ||
      isBox ||
      body.split('\n').filter((l) => l.trim()).length >= 2
    );
  }
  if (!ASCII_TREE_PLAIN_LANGUAGES.has(lang)) return false;
  if (isBox) return parseAsciiTree(body).length > 0;
  if (branches < 2) return false;
  return parseAsciiTree(body).length > 0;
}

/** Flatten node count for badges. */
export function countAsciiTreeNodes(nodes: AsciiTreeNode[]): number {
  let n = 0;
  const walk = (list: AsciiTreeNode[]) => {
    for (const node of list) {
      n += 1;
      if (node.children.length) walk(node.children);
    }
  };
  walk(nodes);
  return n;
}

/** Collect all node ids that have children (default expanded set). */
export function collectExpandableAsciiTreeIds(nodes: AsciiTreeNode[]): string[] {
  const ids: string[] = [];
  const walk = (list: AsciiTreeNode[]) => {
    for (const node of list) {
      if (node.children.length > 0) {
        ids.push(node.id);
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return ids;
}

/**
 * Keep matching nodes and their ancestors so the path to each hit stays visible.
 * Non-matching siblings of a match are dropped; matched leaves keep empty children.
 */
export function filterAsciiTreeByQuery(
  nodes: AsciiTreeNode[],
  query: string,
): AsciiTreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const filterNode = (node: AsciiTreeNode): AsciiTreeNode | null => {
    const filteredChildren = node.children
      .map(filterNode)
      .filter((child): child is AsciiTreeNode => child !== null);
    const selfMatch = node.label.toLowerCase().includes(q);
    if (!selfMatch && filteredChildren.length === 0) return null;
    return { ...node, children: filteredChildren };
  };

  return nodes
    .map(filterNode)
    .filter((node): node is AsciiTreeNode => node !== null);
}
