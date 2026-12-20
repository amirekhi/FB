import dagre from 'dagre';

export type InfographicDagreNodePos = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type InfographicDagreEdgePath = {
  from: string;
  to: string;
  points: Array<{ x: number; y: number }>;
  backward: boolean;
};

export type InfographicDagreLayout = {
  nodes: InfographicDagreNodePos[];
  edges: InfographicDagreEdgePath[];
  width: number;
  height: number;
};

type RankDir = 'TB' | 'LR';

/**
 * Layered graph layout via dagre (node positions).
 * Edge paths are rebuilt as orthogonal corridors so loops stay readable.
 */
export function layoutInfographicDagre(options: {
  nodeIds: string[];
  relations: Array<{ from: string; to: string }>;
  nodeWidth: number;
  nodeHeight: number;
  rankdir?: RankDir;
  nodesep?: number;
  ranksep?: number;
  margin?: number;
}): InfographicDagreLayout {
  const {
    nodeIds,
    relations,
    nodeWidth,
    nodeHeight,
    rankdir = 'TB',
    nodesep = 64,
    ranksep = 96,
    margin = 56,
  } = options;

  const g = new dagre.graphlib.Graph({ multigraph: true });
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir,
    align: 'UL',
    nodesep,
    ranksep,
    marginx: margin,
    marginy: margin,
    edgesep: 28,
  });

  const idSet = new Set(nodeIds);
  nodeIds.forEach((id) => {
    g.setNode(id, { width: nodeWidth, height: nodeHeight });
  });

  relations.forEach((r, i) => {
    if (!idSet.has(r.from) || !idSet.has(r.to)) return;
    g.setEdge(r.from, r.to, {}, `e${i}`);
  });

  dagre.layout(g);

  const nodes: InfographicDagreNodePos[] = nodeIds.map((id) => {
    const n = g.node(id) as { x: number; y: number; width: number; height: number };
    return {
      id,
      x: n.x,
      y: n.y,
      width: n.width,
      height: n.height,
    };
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const rankOf = new Map<string, number>();
  nodes.forEach((n) => {
    // Approximate rank from y (TB) / x (LR) after layout
    rankOf.set(n.id, rankdir === 'TB' ? n.y : n.x);
  });

  // Count back-edges so parallel loops fan out
  let backIndex = 0;
  const edges: InfographicDagreEdgePath[] = [];

  relations.forEach((r) => {
    if (!idSet.has(r.from) || !idSet.has(r.to)) return;
    const from = byId.get(r.from)!;
    const to = byId.get(r.to)!;
    const backward =
      rankdir === 'TB'
        ? to.y + 8 < from.y
        : to.x + 8 < from.x;

    let points: Array<{ x: number; y: number }>;

    if (rankdir === 'TB') {
      const y1 = from.y + from.height / 2;
      const y2 = to.y - to.height / 2;
      if (backward) {
        const lane = backIndex++;
        const maxRight = Math.max(
          ...nodes.map((n) => n.x + n.width / 2),
          from.x + from.width / 2,
          to.x + to.width / 2,
        );
        const side = maxRight + 48 + lane * 36;
        points = [
          { x: from.x + from.width / 2 - 12, y: y1 },
          { x: side, y: y1 + 8 },
          { x: side, y: y2 - 8 },
          { x: to.x + to.width / 2 - 12, y: y2 },
        ];
      } else if (Math.abs(from.x - to.x) < 4) {
        points = [
          { x: from.x, y: y1 },
          { x: to.x, y: y2 },
        ];
      } else {
        const midY = y1 + (y2 - y1) * 0.45;
        points = [
          { x: from.x, y: y1 },
          { x: from.x, y: midY },
          { x: to.x, y: midY },
          { x: to.x, y: y2 },
        ];
      }
    } else {
      const x1 = from.x + from.width / 2;
      const x2 = to.x - to.width / 2;
      if (backward) {
        const lane = backIndex++;
        const maxBottom = Math.max(...nodes.map((n) => n.y + n.height / 2));
        const side = maxBottom + 40 + lane * 32;
        points = [
          { x: x1, y: from.y + from.height / 2 - 8 },
          { x: x1 + 8, y: side },
          { x: x2 - 8, y: side },
          { x: x2, y: to.y + to.height / 2 - 8 },
        ];
      } else {
        const midX = x1 + (x2 - x1) * 0.45;
        points = [
          { x: x1, y: from.y },
          { x: midX, y: from.y },
          { x: midX, y: to.y },
          { x: x2, y: to.y },
        ];
      }
    }

    edges.push({ from: r.from, to: r.to, points, backward });
  });

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  nodes.forEach((n) => {
    minX = Math.min(minX, n.x - n.width / 2);
    minY = Math.min(minY, n.y - n.height / 2);
    maxX = Math.max(maxX, n.x + n.width / 2);
    maxY = Math.max(maxY, n.y + n.height / 2);
  });
  edges.forEach((e) => {
    e.points.forEach((p) => {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    });
  });

  const pad = 28;
  const dx = Number.isFinite(minX) ? -minX + pad : 0;
  const dy = Number.isFinite(minY) ? -minY + pad : 0;
  nodes.forEach((n) => {
    n.x += dx;
    n.y += dy;
  });
  edges.forEach((e) => {
    e.points = e.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  });

  const width = (Number.isFinite(maxX) ? maxX - minX : nodeWidth) + pad * 2;
  const height = (Number.isFinite(maxY) ? maxY - minY : nodeHeight) + pad * 2;

  return { nodes, edges, width, height };
}

/** Orthogonal / polyline path with light rounding at elbows. */
export function pointsToRoundedPath(
  points: Array<{ x: number; y: number }>,
  radius = 14,
): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  if (points.length === 2) {
    return `M ${points[0]!.x} ${points[0]!.y} L ${points[1]!.x} ${points[1]!.y}`;
  }

  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!;
    const cur = points[i]!;
    const next = points[i + 1]!;
    const v1x = cur.x - prev.x;
    const v1y = cur.y - prev.y;
    const v2x = next.x - cur.x;
    const v2y = next.y - cur.y;
    const len1 = Math.hypot(v1x, v1y) || 1;
    const len2 = Math.hypot(v2x, v2y) || 1;
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const p1x = cur.x - (v1x / len1) * r;
    const p1y = cur.y - (v1y / len1) * r;
    const p2x = cur.x + (v2x / len2) * r;
    const p2y = cur.y + (v2y / len2) * r;
    d += ` L ${p1x} ${p1y} Q ${cur.x} ${cur.y} ${p2x} ${p2y}`;
  }
  const last = points[points.length - 1]!;
  d += ` L ${last.x} ${last.y}`;
  return d;
}

/** Smooth vertical S-curve between two ports (hierarchy trees). */
export function curvedTbConnector(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}
