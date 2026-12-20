import yaml from 'js-yaml';
import type {
  PhaseRoadmapItem,
  PhaseRoadmapItemLayout,
  PhaseRoadmapPhase,
  PhaseRoadmapProps,
  PhaseRoadmapTone,
} from '@/components/ui/phase-roadmap';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type PhaseRoadmapYamlConfig = PhaseRoadmapProps;

const TONES = new Set<PhaseRoadmapTone>(['blue', 'green', 'violet', 'amber', 'slate']);

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const row = asRecord(value);
  if (!row) return undefined;
  return (
    readString(row.en) ??
    readString(row.fa) ??
    readString(row.label) ??
    readString(row.text) ??
    readString(row.value)
  );
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'true' || v === 'yes' || v === '1') return true;
    if (v === 'false' || v === 'no' || v === '0') return false;
  }
  return fallback;
}

function readTone(raw: unknown): PhaseRoadmapTone | undefined {
  const token = readString(raw)?.toLowerCase().replace(/_/g, '-');
  if (!token) return undefined;
  if (TONES.has(token as PhaseRoadmapTone)) return token as PhaseRoadmapTone;
  if (token === 'sky' || token === 'cyan' || token === 'indigo') return 'blue';
  if (token === 'emerald' || token === 'teal' || token === 'lime') return 'green';
  if (token === 'purple' || token === 'fuchsia') return 'violet';
  if (token === 'yellow' || token === 'orange' || token === 'gold') return 'amber';
  if (token === 'gray' || token === 'grey' || token === 'neutral') return 'slate';
  return undefined;
}

function readItemLayout(raw: unknown): PhaseRoadmapItemLayout | undefined {
  const token = readString(raw)?.toLowerCase().replace(/_/g, '-');
  if (token === 'corner' || token === 'grid' || token === 'compact') return 'corner';
  if (token === 'stacked' || token === 'center' || token === 'centered') return 'stacked';
  return undefined;
}

function readColumns(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.round(raw);
    if (n >= 1 && n <= 3) return n;
  }
  const text = readString(raw);
  if (!text) return undefined;
  const n = Number(text);
  if (Number.isFinite(n) && n >= 1 && n <= 3) return Math.round(n);
  return undefined;
}

function parseItems(
  raw: unknown,
  phaseIndex: number,
  errors: string[],
): PhaseRoadmapItem[] {
  if (!Array.isArray(raw)) {
    errors.push(`phases[${phaseIndex}].items must be a list`);
    return [];
  }
  const items: PhaseRoadmapItem[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`phases[${phaseIndex}].items[${index}] must be an object`);
      return;
    }
    const title = readString(row.title) ?? readString(row.label) ?? readString(row.name);
    if (!title) {
      errors.push(`phases[${phaseIndex}].items[${index}] requires title`);
      return;
    }
    items.push({
      id: readString(row.id),
      title,
      description:
        readString(row.description) ??
        readString(row.body) ??
        readString(row.subtitle) ??
        readString(row.text),
      icon: readString(row.icon),
    });
  });
  return items;
}

function parsePhases(raw: unknown, errors: string[]): PhaseRoadmapPhase[] {
  if (!Array.isArray(raw)) {
    errors.push('phases must be a list');
    return [];
  }
  const phases: PhaseRoadmapPhase[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`phases[${index}] must be an object`);
      return;
    }
    const title = readString(row.title) ?? readString(row.label) ?? readString(row.name);
    if (!title) {
      errors.push(`phases[${index}] requires title`);
      return;
    }
    const items = parseItems(row.items ?? row.cards ?? row.modules, index, errors);
    if (items.length === 0) {
      errors.push(`phases[${index}] requires at least one item`);
      return;
    }
    phases.push({
      id: readString(row.id),
      title,
      subtitle:
        readString(row.subtitle) ??
        readString(row.description) ??
        readString(row.body),
      icon: readString(row.icon),
      tone: readTone(row.tone ?? row.color ?? row.theme),
      columns: readColumns(row.columns ?? row.cols),
      itemLayout: readItemLayout(
        row.itemLayout ?? row['item-layout'] ?? row.layout ?? row.itemVariant,
      ),
      items,
    });
  });
  return phases;
}

export function parsePhaseRoadmapFromRecord(root: Record<string, unknown>): {
  config?: PhaseRoadmapYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const phases = parsePhases(root.phases ?? root.steps ?? root.stages, errors);
  if (phases.length === 0 && errors.length === 0) {
    errors.push('phases must include at least one phase');
  }
  if (errors.length > 0) return { errors };

  return {
    config: {
      eyebrow: readString(root.eyebrow) ?? readString(root['eyebrow-text']),
      title: readString(root.title),
      subtitle: readString(root.subtitle) ?? readString(root.description),
      phases,
      showEndConnector: readBoolean(
        root.showEndConnector ?? root['show-end-connector'] ?? root.endConnector,
        false,
      ),
      id: readString(root.id),
    },
    errors,
  };
}

export function parsePhaseRoadmapYaml(source: string): {
  config?: PhaseRoadmapYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) return { errors: ['YAML root must be an object'] };
    return parsePhaseRoadmapFromRecord(root);
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : 'Invalid YAML'] };
  }
}
