import yaml from 'js-yaml';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function parseAreaRange(raw: unknown): { min_m2: number; preferred_m2: number; max_m2: number } {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { min_m2: raw * 0.8, preferred_m2: raw, max_m2: raw * 1.25 };
  }
  const row = asRecord(raw);
  if (!row) {
    return { min_m2: 40, preferred_m2: 60, max_m2: 90 };
  }
  const min = asNumber(row.min ?? row.min_m2, 40);
  const preferred = asNumber(row.preferred ?? row.preferred_m2, min);
  const max = asNumber(row.max ?? row.max_m2, preferred * 1.3);
  return { min_m2: min, preferred_m2: preferred, max_m2: Math.max(max, preferred) };
}

function parseDimensions(raw: unknown): {
  min_width_mm: number;
  min_length_mm: number;
} {
  const row = asRecord(raw) ?? {};
  const minWidth = asNumber(
    row.min_width_mm ?? row.min_width ?? row.minWidth ?? row.width,
    6000,
  );
  const minLength = asNumber(
    row.min_length_mm ?? row.min_length ?? row.minLength ?? row.length ?? row.height,
    minWidth,
  );
  return { min_width_mm: minWidth, min_length_mm: minLength };
}

function normalizeGrade(raw: unknown): string {
  const grade = asString(raw, 'uncontrolled').toUpperCase();
  if (grade === 'CNC' || grade === 'NC' || grade === 'UNCONTROLLED') return 'uncontrolled';
  return grade;
}

function expandPillarsFromStructure(structure: Record<string, unknown> | null): unknown[] {
  if (!structure) return [];
  const pillarsRaw = structure.pillars;
  if (!Array.isArray(pillarsRaw) || pillarsRaw.length === 0) return [];

  // Standard list of {id,x,y,width,depth}
  if (pillarsRaw.every((item) => asRecord(item)?.x != null || asRecord(item)?.bbox != null)) {
    return pillarsRaw;
  }

  // LLM grid form:
  // pillars:
  //   - grid_x: [...]
  //   - grid_y: [...]
  //   - size: [500, 500]
  let gridX: number[] = [];
  let gridY: number[] = [];
  let size: [number, number] = [500, 500];
  for (const item of pillarsRaw) {
    const row = asRecord(item);
    if (!row) continue;
    if (Array.isArray(row.grid_x)) gridX = row.grid_x.map((v) => asNumber(v));
    if (Array.isArray(row.grid_y)) gridY = row.grid_y.map((v) => asNumber(v));
    if (Array.isArray(row.size) && row.size.length >= 2) {
      size = [asNumber(row.size[0], 500), asNumber(row.size[1], 500)];
    }
  }

  const pillars: Array<Record<string, unknown>> = [];
  // Skip outer envelope columns (0 and max) to leave bay-edge rooms placeable.
  const xs = gridX.filter((x, idx) => idx > 0 && idx < gridX.length - 1);
  const ys = gridY.filter((y, idx) => idx > 0 && idx < gridY.length - 1);
  let n = 0;
  for (const x of xs) {
    for (const y of ys) {
      n += 1;
      pillars.push({
        id: `P${n}`,
        x,
        y,
        width: size[0],
        depth: size[1],
      });
    }
  }
  // Cap density — dense grids make CP-SAT infeasible for large rooms.
  return pillars.slice(0, 8);
}

function normalizeAdjacency(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  const out: unknown[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    if (!row) continue;
    if (row.from && row.to) {
      out.push({
        from: asString(row.from),
        to: asString(row.to),
        relation: asString(row.relation ?? row.type, 'near'),
        mode: asString(row.mode, 'soft'),
        weight: asNumber(row.weight, row.type === 'essential' ? 10 : 6),
        max_distance_mm: asNumber(row.max_distance_mm, 15000),
      });
      continue;
    }
    const ids = Array.isArray(row.ids) ? row.ids.map((id) => asString(id)).filter(Boolean) : [];
    if (ids.length >= 2) {
      const essential = asString(row.type).toLowerCase() === 'essential';
      out.push({
        from: ids[0],
        to: ids[1],
        relation: 'near',
        mode: 'soft',
        weight: essential ? 10 : 6,
        max_distance_mm: essential ? 10000 : 18000,
      });
    }
  }
  return out;
}

function normalizeFlows(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = asRecord(item);
      if (!row) return null;
      const id = asString(row.id);
      if (!id) return null;
      const sequence = Array.isArray(row.sequence)
        ? row.sequence.map((v) => asString(v)).filter(Boolean)
        : Array.isArray(row.path)
          ? row.path.map((v) => asString(v)).filter(Boolean)
          : [];
      if (sequence.length < 2) return null;
      return {
        id,
        type: asString(row.type, 'material'),
        frequency: asNumber(row.frequency ?? row.frequency_per_day, 20),
        path: sequence,
        weight: asNumber(row.weight, 8),
      };
    })
    .filter(Boolean);
}

function normalizeGmp(raw: unknown): Record<string, unknown> {
  const row = asRecord(raw);
  if (!row) {
    return {
      allowed_transitions: {
        B: ['C'],
        C: ['B', 'D'],
        D: ['C', 'uncontrolled'],
        uncontrolled: ['D'],
      },
    };
  }
  if (Array.isArray(row.allowed_transitions)) {
    const map: Record<string, string[]> = {};
    for (const item of row.allowed_transitions) {
      const edge = asRecord(item);
      if (!edge) continue;
      const from = normalizeGrade(edge.from);
      const to = normalizeGrade(edge.to);
      if (!from || !to) continue;
      map[from] = [...(map[from] ?? []), to];
    }
    return { allowed_transitions: map };
  }
  return row;
}

/** True when YAML is an optimization *input* (rooms without placed bbox). */
export function looksLikeFloorMapInputYaml(source: string): boolean {
  const text = source.trim();
  if (!text || !/\bbuilding\s*:/i.test(text) || !/\bareas\s*:/i.test(text)) return false;
  if (/\bbbox\s*:/i.test(text) && /\bsolver\s*:/i.test(text)) return false;
  // Input markers from agents / OR models
  return (
    /\boptimization\s*:/i.test(text) ||
    /\badjacency\s*:/i.test(text) ||
    /\bdimensions\s*:/i.test(text) ||
    /\barea_m2\s*:\s*\{/i.test(text) ||
    (!/\bbbox\s*:/i.test(text) && /\bgrade\s*:/i.test(text))
  );
}

/** True for either solver output or optimizer input floor YAML (markdown auto-embed). */
export function looksLikeFloorMapEmbedYaml(source: string): boolean {
  const text = source.trim();
  if (!text || !/\bbuilding\s*:/i.test(text) || !/\bareas\s*:/i.test(text)) return false;
  if (/\bbbox\s*:/i.test(text) || /\bsolver\s*:/i.test(text)) return true;
  return looksLikeFloorMapInputYaml(text);
}

/**
 * Normalize LLM / loose OR input YAML into floor_optimizer solver input.
 * Returns null when the document cannot be interpreted as a floor problem.
 */
export function normalizeFloorMapInputToSolverYaml(source: string): string | null {
  let parsed: unknown;
  try {
    parsed = yaml.load(source);
  } catch {
    return null;
  }
  const root = asRecord(parsed);
  if (!root) return null;
  const buildingIn = asRecord(root.building);
  if (!buildingIn) return null;

  const width = asNumber(buildingIn.width);
  const length = asNumber(buildingIn.length ?? buildingIn.height);
  if (width <= 0 || length <= 0) return null;

  const areasIn = Array.isArray(root.areas) ? root.areas : [];
  if (areasIn.length === 0) return null;

  const structureIn = asRecord(root.structure);
  const pillars = expandPillarsFromStructure(structureIn);
  const optIn = asRecord(root.optimization) ?? {};

  const areas = areasIn
    .map((item) => {
      const row = asRecord(item);
      if (!row) return null;
      const id = asString(row.id);
      if (!id) return null;
      // Skip nested parent-only markers by keeping them as normal rooms.
      const area = parseAreaRange(row.area ?? row.area_m2);
      const dimensions = parseDimensions(row.dimensions);
      return {
        id,
        name: asString(row.name, id),
        type: asString(row.type, 'production'),
        grade: normalizeGrade(row.grade),
        area,
        dimensions,
        future_expansion_percent: asNumber(row.future_expansion_percent, 10),
      };
    })
    .filter(Boolean);

  if (areas.length === 0) return null;

  const normalized = {
    project: asRecord(root.project) ?? { name: 'Floor Plan', units: 'mm' },
    building: {
      width,
      length,
      area_m2: asNumber(buildingIn.area_m2, (width * length) / 1_000_000),
    },
    optimization: {
      grid_resolution_mm: asNumber(optIn.grid_resolution_mm, 1500),
      max_time_seconds: Math.min(45, asNumber(optIn.max_time_seconds, 30)),
      solutions: asNumber(optIn.solutions, 1),
      strategy: asString(optIn.strategy, 'direct') === 'hierarchical' ? 'hierarchical' : 'direct',
    },
    areas,
    structure: {
      min_pillar_clearance_mm: asNumber(structureIn?.min_pillar_clearance_mm, 400),
      pillars,
    },
    adjacency: normalizeAdjacency(root.adjacency),
    corridors: asRecord(root.corridors) ?? { main_width_mm: 2400 },
    flows: normalizeFlows(root.flows),
    gmp: normalizeGmp(root.gmp),
    objectives: asRecord(root.objectives) ?? {
      adjacency: 10,
      material_flow: 10,
      space_utilization: 8,
      gmp: 10,
    },
  };

  return yaml.dump(normalized, { lineWidth: 100, noRefs: true });
}
