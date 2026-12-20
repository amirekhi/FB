import { scanMermaidSourceLines } from './mermaid-registry';
import {
  isQuotedMermaidLabel,
  unwrapOuterParentheses,
  wrapMermaidQuotedLabel,
} from './mermaid-label-quote';

function stripLineComment(line: string): { code: string; comment: string } {
  const idx = line.indexOf('%%');
  if (idx < 0) return { code: line, comment: '' };
  return { code: line.slice(0, idx), comment: line.slice(idx) };
}

/** Icon `(type)` is optional — LLMs often omit it; Mermaid requires it for groups/services. */
const GROUP_RE =
  /^(\s*group\s+)([A-Za-z_][\w.-]*)(\s*(?:\([^)]*\))?\s*)\[([^\]]*)\](\s*(?:in\s+([A-Za-z_][\w.-]*))?\s*)$/i;
const SERVICE_RE =
  /^(\s*service\s+)([A-Za-z_][\w.-]*)(\s*(?:\([^)]*\))?\s*)\[([^\]]*)\](\s*(?:in\s+([A-Za-z_][\w.-]*))?\s*)$/i;
/** Canonical architecture-beta edges: `svc:R -- L:other` / `svc:R --> L:other`. */
const EDGE_RE =
  /^(\s*)([A-Za-z_][\w.-]*)(\{group\})?(:[TBLR])(\s*<?--+>?\s*)([TBLR]:)([A-Za-z_][\w.-]*)(\{group\})?(\s*)$/i;
/**
 * Flowchart-style edges LLMs emit inside architecture-beta (invalid).
 * Examples: `users --> gateway`, `a --- b`, `a -->|"x"| b`
 */
const FLOWCHART_EDGE_RE =
  /^(\s*)([A-Za-z_][\w.-]*)(\{group\})?\s*(-->|---|<-->|-\.->|==>)\s*(?:\|[^|]*\|\s*)?([A-Za-z_][\w.-]*)(\{group\})?(\s*)$/i;

/**
 * Mermaid architecture-beta treats uppercase L|R|T|B as edge-direction tokens, so IDs
 * that start with those letters fail to parse (e.g. Laboratory, LAN, Backup).
 * @see https://github.com/mermaid-js/mermaid/issues/7022
 */
const RESERVED_DIR_ID_PREFIX = /^[LRTB]/;

/** Architecture-beta display labels must always be double-quoted (underscores, RTL, API_*). */
function quoteArchitectureTitle(raw: string): string {
  const t = unwrapOuterParentheses(raw).trim();
  if (!t) return t;
  if (isQuotedMermaidLabel(t)) return t;
  return wrapMermaidQuotedLabel(t);
}

function hasIconToken(iconPart: string): boolean {
  return /\([^)]*\)/.test(iconPart);
}

function withDefaultIcon(iconPart: string, fallback: string): string {
  if (hasIconToken(iconPart)) {
    // Keep existing icon; drop surrounding whitespace so `id(icon)[label]` stays compact.
    return iconPart.replace(/^\s+/, '').replace(/\s+$/, '') || `(${fallback})`;
  }
  return `(${fallback})`;
}

function sanitizeArchitectureId(id: string, used: Set<string>): string {
  if (!RESERVED_DIR_ID_PREFIX.test(id)) return id;

  let next = `${id.charAt(0).toLowerCase()}${id.slice(1)}`;
  if (next === id || used.has(next)) {
    next = `n${id}`;
    let n = 2;
    while (used.has(next)) {
      next = `n${n}${id}`;
      n += 1;
    }
  }
  return next;
}

function buildArchitectureIdRenameMap(lines: string[]): Map<string, string> {
  const declared: string[] = [];
  for (const line of lines) {
    const { code } = stripLineComment(line);
    const groupMatch = GROUP_RE.exec(code);
    if (groupMatch) {
      declared.push(groupMatch[2]);
      continue;
    }
    const serviceMatch = SERVICE_RE.exec(code);
    if (serviceMatch) {
      declared.push(serviceMatch[2]);
    }
  }

  const used = new Set(declared);
  const rename = new Map<string, string>();
  for (const id of declared) {
    if (rename.has(id)) continue;
    const next = sanitizeArchitectureId(id, used);
    if (next === id) continue;
    used.delete(id);
    used.add(next);
    rename.set(id, next);
  }
  return rename;
}

function renameId(id: string, rename: Map<string, string>): string {
  return rename.get(id) ?? id;
}

function rebuildInClause(parentId: string | undefined, trailing: string): string {
  if (!parentId) return trailing;
  const ws = trailing.match(/\s*$/)?.[0] ?? '';
  return ` in ${parentId}${ws}`;
}

function processDeclarationLine(line: string, rename: Map<string, string>): string {
  const { code, comment } = stripLineComment(line);

  let match = GROUP_RE.exec(code);
  if (match) {
    const id = renameId(match[2], rename);
    const parent = match[6] ? renameId(match[6], rename) : undefined;
    const icon = withDefaultIcon(match[3], 'cloud');
    return `${match[1]}${id}${icon}[${quoteArchitectureTitle(match[4])}]${rebuildInClause(parent, match[5])}${comment}`;
  }

  match = SERVICE_RE.exec(code);
  if (match) {
    const id = renameId(match[2], rename);
    const parent = match[6] ? renameId(match[6], rename) : undefined;
    const icon = withDefaultIcon(match[3], 'server');
    return `${match[1]}${id}${icon}[${quoteArchitectureTitle(match[4])}]${rebuildInClause(parent, match[5])}${comment}`;
  }

  return line;
}

export function isMermaidArchitectureBody(diagram: string): boolean {
  for (const { trimmed, kind } of scanMermaidSourceLines(diagram)) {
    if (kind === 'skip') continue;
    return /^architecture(?:-beta)?\b/i.test(trimmed);
  }
  return false;
}

function collectArchitectureIds(lines: string[]): {
  groups: Set<string>;
  services: Set<string>;
  /** groupId -> first declared service inside it */
  firstServiceInGroup: Map<string, string>;
  /** groupId -> quoted/unquoted label text from declaration */
  groupLabels: Map<string, string>;
} {
  const groups = new Set<string>();
  const services = new Set<string>();
  const firstServiceInGroup = new Map<string, string>();
  const groupLabels = new Map<string, string>();

  for (const line of lines) {
    const { code } = stripLineComment(line);
    const groupMatch = GROUP_RE.exec(code);
    if (groupMatch) {
      groups.add(groupMatch[2]);
      groupLabels.set(groupMatch[2], groupMatch[4]);
      continue;
    }
    const serviceMatch = SERVICE_RE.exec(code);
    if (serviceMatch) {
      const id = serviceMatch[2];
      const parent = serviceMatch[6];
      services.add(id);
      if (parent && !firstServiceInGroup.has(parent)) {
        firstServiceInGroup.set(parent, id);
      }
    }
  }

  return { groups, services, firstServiceInGroup, groupLabels };
}

/** Collect group/service ids referenced by any edge form (canonical or flowchart-style). */
function collectEdgeEndpointIds(lines: string[]): Set<string> {
  const ids = new Set<string>();
  for (const line of lines) {
    const { code } = stripLineComment(line);
    const edge = EDGE_RE.exec(code);
    if (edge) {
      ids.add(edge[2]);
      ids.add(edge[7]);
      continue;
    }
    const simple = FLOWCHART_EDGE_RE.exec(code);
    if (simple) {
      ids.add(simple[2]);
      ids.add(simple[5]);
    }
  }
  return ids;
}

/**
 * Architecture edges cannot use bare group ids. Empty groups that appear on edges
 * get a synthetic internet service so `{group}` edges can resolve.
 */
function injectSyntheticServicesForEmptyEdgeGroups(
  lines: string[],
  groups: Set<string>,
  services: Set<string>,
  firstServiceInGroup: Map<string, string>,
  groupLabels: Map<string, string>,
  edgeEndpoints: Set<string>,
): string[] {
  const needed: Array<{ groupId: string; serviceId: string; label: string }> = [];
  const usedIds = new Set([...groups, ...services]);

  for (const groupId of groups) {
    if (firstServiceInGroup.has(groupId)) continue;
    if (!edgeEndpoints.has(groupId)) continue;

    let serviceId = `${groupId}_node`;
    let n = 2;
    while (usedIds.has(serviceId)) {
      serviceId = `${groupId}_node${n}`;
      n += 1;
    }
    usedIds.add(serviceId);
    needed.push({
      groupId,
      serviceId,
      label: groupLabels.get(groupId) ?? groupId,
    });
    firstServiceInGroup.set(groupId, serviceId);
    services.add(serviceId);
  }

  if (needed.length === 0) return lines;

  const byGroup = new Map(needed.map((item) => [item.groupId, item]));
  const out: string[] = [];
  for (const line of lines) {
    out.push(line);
    const { code } = stripLineComment(line);
    const groupMatch = GROUP_RE.exec(code);
    if (!groupMatch) continue;
    const synth = byGroup.get(groupMatch[2]);
    if (!synth) continue;
    const indent = line.match(/^\s*/)?.[0] ?? '    ';
    out.push(
      `${indent}service ${synth.serviceId}(internet)[${quoteArchitectureTitle(synth.label)}] in ${synth.groupId}`,
    );
  }
  return out;
}

function resolveEdgeEndpoint(
  id: string,
  hasGroupSuffix: boolean,
  groups: Set<string>,
  services: Set<string>,
  firstServiceInGroup: Map<string, string>,
): { id: string; groupSuffix: string } {
  // Invalid: groupId or groupId{group} used as edge endpoint.
  if (groups.has(id) && !services.has(id)) {
    const serviceId = firstServiceInGroup.get(id);
    if (serviceId) {
      return { id: serviceId, groupSuffix: '{group}' };
    }
    // No service found in group — leave as-is (will still fail, but don't invent ids).
    return { id, groupSuffix: hasGroupSuffix ? '{group}' : '' };
  }

  // Valid service{group} or plain service.
  if (hasGroupSuffix) {
    return { id, groupSuffix: '{group}' };
  }
  return { id, groupSuffix: '' };
}

function arrowForFlowchartOp(op: string): string {
  const normalized = op.trim();
  if (normalized === '---') return ' -- ';
  if (normalized === '<-->') return ' <--> ';
  // --> - .-> ==> all become directional
  return ' --> ';
}

function processEdgeLine(
  line: string,
  groups: Set<string>,
  services: Set<string>,
  firstServiceInGroup: Map<string, string>,
  rename: Map<string, string>,
): string {
  const { code, comment } = stripLineComment(line);

  const edgeMatch = EDGE_RE.exec(code);
  if (edgeMatch) {
    const left = resolveEdgeEndpoint(
      renameId(edgeMatch[2], rename),
      Boolean(edgeMatch[3]),
      groups,
      services,
      firstServiceInGroup,
    );
    const right = resolveEdgeEndpoint(
      renameId(edgeMatch[7], rename),
      Boolean(edgeMatch[8]),
      groups,
      services,
      firstServiceInGroup,
    );
    return `${edgeMatch[1]}${left.id}${left.groupSuffix}${edgeMatch[4]}${edgeMatch[5]}${edgeMatch[6]}${right.id}${right.groupSuffix}${edgeMatch[9] ?? ''}${comment}`;
  }

  const simpleMatch = FLOWCHART_EDGE_RE.exec(code);
  if (simpleMatch) {
    const left = resolveEdgeEndpoint(
      renameId(simpleMatch[2], rename),
      Boolean(simpleMatch[3]),
      groups,
      services,
      firstServiceInGroup,
    );
    const right = resolveEdgeEndpoint(
      renameId(simpleMatch[5], rename),
      Boolean(simpleMatch[6]),
      groups,
      services,
      firstServiceInGroup,
    );
    const arrow = arrowForFlowchartOp(simpleMatch[4]);
    // Default left→right sides when LLM omitted architecture direction tokens.
    return `${simpleMatch[1]}${left.id}${left.groupSuffix}:R${arrow}L:${right.id}${right.groupSuffix}${simpleMatch[7] ?? ''}${comment}`;
  }

  return line;
}

const ALIGN_BRACKET_RE =
  /^(\s*align\s+(row|column)\s*)\[([^\]]+)\](\s*)$/i;
const ALIGN_LIST_RE = /^(\s*align\s+(row|column)\s+)(.+?)(\s*)$/i;

function parseAlignMemberList(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Normalize `align row [a, b]` (invalid) to `align row a b`.
 * Drops group-only members; maps bare group ids to their first service when present.
 */
function processAlignLine(
  line: string,
  groups: Set<string>,
  services: Set<string>,
  firstServiceInGroup: Map<string, string>,
  rename: Map<string, string>,
): string {
  const { code, comment } = stripLineComment(line);
  const bracketMatch = ALIGN_BRACKET_RE.exec(code);
  const listMatch = bracketMatch ? null : ALIGN_LIST_RE.exec(code);
  if (!bracketMatch && !listMatch) return line;

  const keyword = (bracketMatch?.[2] ?? listMatch?.[2] ?? '').toLowerCase();
  const rawMembers = bracketMatch
    ? parseAlignMemberList(bracketMatch[3])
    : parseAlignMemberList(listMatch![3]);

  const resolved: string[] = [];
  for (const member of rawMembers) {
    const id = renameId(member, rename);
    if (services.has(id)) {
      if (!resolved.includes(id)) resolved.push(id);
      continue;
    }
    if (groups.has(id)) {
      const serviceId = firstServiceInGroup.get(id);
      if (serviceId && !resolved.includes(serviceId)) {
        resolved.push(serviceId);
      }
    }
  }

  if (resolved.length < 2) {
    return `%% dropped invalid align ${keyword}: need at least two services`;
  }

  const indent = line.match(/^\s*/)?.[0] ?? '    ';
  return `${indent}align ${keyword} ${resolved.join(' ')}${comment}`;
}

/**
 * Quote labels, sanitize IDs that collide with edge directions (L|R|T|B),
 * inject missing icons, convert flowchart-style edges to architecture edges,
 * and rewrite invalid group-id edges to service{group} for architecture-beta.
 */
export function preprocessMermaidArchitectureSource(diagram: string): string {
  const lines = diagram.split(/\r?\n/);
  const rename = buildArchitectureIdRenameMap(lines);
  let labeled = lines.map((line) => processDeclarationLine(line, rename));
  const collected = collectArchitectureIds(labeled);
  const edgeEndpoints = collectEdgeEndpointIds(labeled);
  labeled = injectSyntheticServicesForEmptyEdgeGroups(
    labeled,
    collected.groups,
    collected.services,
    collected.firstServiceInGroup,
    collected.groupLabels,
    edgeEndpoints,
  );
  // Re-collect after synthetic service injection.
  const { groups, services, firstServiceInGroup } = collectArchitectureIds(labeled);

  return labeled
    .map((line) => {
      const aligned = processAlignLine(line, groups, services, firstServiceInGroup, rename);
      if (aligned !== line) return aligned;
      return processEdgeLine(line, groups, services, firstServiceInGroup, rename);
    })
    .filter((line) => !/^\s*%%\s*dropped invalid align/i.test(line))
    .join('\n');
}
