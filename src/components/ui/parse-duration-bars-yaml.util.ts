import yaml from 'js-yaml';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import { normalizeBenchmarkTone } from '@/components/ui/benchmark-tone';
import type { DurationBarItem, DurationBarsProps } from '@/components/ui/duration-bars';

export type DurationBarsYamlConfig = DurationBarsProps;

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
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = readString(value);
  if (!text) return undefined;
  const n = Number(text.replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

export function parseDurationBarsYaml(source: string): {
  config: DurationBarsYamlConfig | null;
  errors: string[];
} {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = yaml.load(normalizeLlmYamlSource(source));
  } catch (error) {
    return {
      config: null,
      errors: [`YAML parse error: ${error instanceof Error ? error.message : String(error)}`],
    };
  }

  const root = asRecord(parsed);
  if (!root) {
    return { config: null, errors: ['duration-bars root must be an object'] };
  }

  const rawBars = root.bars ?? root.items ?? root.rows;
  if (!Array.isArray(rawBars) || rawBars.length === 0) {
    return { config: null, errors: ['duration-bars requires a non-empty bars list'] };
  }

  const bars: DurationBarItem[] = [];
  rawBars.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`bars[${index}] must be an object`);
      return;
    }
    const label =
      readString(row.label) ?? readString(row.name) ?? readString(row.title) ?? readString(row.path);
    const value = readNumber(row.value) ?? readNumber(row.seconds) ?? readNumber(row.duration);
    if (!label) {
      errors.push(`bars[${index}] requires label`);
      return;
    }
    if (value == null) {
      errors.push(`bars[${index}] requires value`);
      return;
    }
    bars.push({
      label,
      value,
      tone: normalizeBenchmarkTone(row.tone) ?? normalizeBenchmarkTone(row.color),
      display: readString(row.display) ?? readString(row.formatted),
    });
  });

  if (!bars.length) {
    return { config: null, errors: errors.length ? errors : ['no valid bars'] };
  }

  const labelWidthRaw = readString(root.labelWidth)?.toLowerCase();
  const labelWidth =
    labelWidthRaw === 'sm' || labelWidthRaw === 'md' || labelWidthRaw === 'lg'
      ? labelWidthRaw
      : undefined;

  return {
    config: {
      title: readString(root.title),
      scaleMax: readNumber(root.scaleMax) ?? readNumber(root.scale),
      unit: readString(root.unit) ?? 's',
      caption: readString(root.caption) ?? readString(root.note),
      bars,
      labelWidth,
      id: readString(root.id),
    },
    errors,
  };
}
