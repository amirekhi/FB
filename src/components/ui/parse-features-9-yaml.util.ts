import yaml from 'js-yaml';
import type {
  Features9ChartPoint,
  Features9Props,
  Features9SupportMessage,
} from '@/components/ui/features-9';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';

export type Features9YamlConfig = Features9Props;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function parseSupportMessages(raw: unknown, errors: string[]): Features9SupportMessage[] | undefined {
  if (raw == null) return undefined;
  if (!Array.isArray(raw)) {
    errors.push('support-messages must be a list');
    return undefined;
  }
  const messages: Features9SupportMessage[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`support-messages[${index}] must be an object`);
      return;
    }
    const text = readString(row.text) ?? readString(row.message) ?? '';
    if (!text) {
      errors.push(`support-messages[${index}] requires text`);
      return;
    }
    const roleRaw = (readString(row.role) ?? 'user').toLowerCase();
    const role: Features9SupportMessage['role'] = roleRaw === 'agent' || roleRaw === 'assistant' ? 'agent' : 'user';
    messages.push({
      role,
      text,
      time: readString(row.time),
    });
  });
  return messages;
}

function parseChartData(raw: unknown, errors: string[]): Features9ChartPoint[] | undefined {
  if (raw == null) return undefined;
  if (!Array.isArray(raw)) {
    errors.push('chart-data must be a list');
    return undefined;
  }
  const points: Features9ChartPoint[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`chart-data[${index}] must be an object`);
      return;
    }
    const month = readString(row.month) ?? readString(row.label) ?? '';
    const desktop = readNumber(row.desktop) ?? 0;
    const mobile = readNumber(row.mobile) ?? 0;
    if (!month) {
      errors.push(`chart-data[${index}] requires month`);
      return;
    }
    points.push({ month, desktop, mobile });
  });
  return points;
}

export function parseFeatures9FromRecord(root: Record<string, unknown>): {
  config?: Features9YamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const supportMessages = parseSupportMessages(
    root['support-messages'] ?? root.supportMessages,
    errors,
  );
  const chartData = parseChartData(root['chart-data'] ?? root.chartData ?? root.chart, errors);

  if (errors.length > 0) {
    return { errors };
  }

  return {
    config: {
      trackingLabel: readString(root['tracking-label'] ?? root.trackingLabel),
      trackingTitle: readString(root['tracking-title'] ?? root.trackingTitle),
      trackingIcon: readString(root['tracking-icon'] ?? root.trackingIcon),
      locationBadge: readString(root['location-badge'] ?? root.locationBadge),
      locationAvatar: readString(root['location-avatar'] ?? root.locationAvatar),
      locationFlag: readString(root['location-flag'] ?? root.locationFlag),
      supportLabel: readString(root['support-label'] ?? root.supportLabel),
      supportTitle: readString(root['support-title'] ?? root.supportTitle),
      supportIcon: readString(root['support-icon'] ?? root.supportIcon),
      supportMessages,
      agentBubbleColor: readString(
        root['agent-bubble-color'] ?? root.agentBubbleColor ?? root['agent-color'],
      ),
      uptime: readString(root.uptime),
      activityLabel: readString(root['activity-label'] ?? root.activityLabel),
      activityTitle: readString(root['activity-title'] ?? root.activityTitle),
      activityMuted: readString(root['activity-muted'] ?? root.activityMuted),
      activityIcon: readString(root['activity-icon'] ?? root.activityIcon),
      chartData,
      chartDesktopLabel: readString(root['chart-desktop-label'] ?? root.chartDesktopLabel),
      chartMobileLabel: readString(root['chart-mobile-label'] ?? root.chartMobileLabel),
      chartDesktopColor: readString(root['chart-desktop-color'] ?? root.chartDesktopColor),
      chartMobileColor: readString(root['chart-mobile-color'] ?? root.chartMobileColor),
      className: readString(root.className ?? root['class-name']),
    },
    errors,
  };
}

export function parseFeatures9Yaml(source: string): {
  config?: Features9YamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  let doc: unknown;
  try {
    doc = yaml.load(normalizeLlmYamlSource(source));
  } catch (error) {
    return {
      errors: [`Invalid YAML: ${error instanceof Error ? error.message : String(error)}`],
    };
  }

  const root = asRecord(doc);
  if (!root) {
    return { errors: ['YAML root must be an object'] };
  }

  return parseFeatures9FromRecord(root);
}
