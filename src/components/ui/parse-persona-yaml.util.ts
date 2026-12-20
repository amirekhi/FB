import yaml from 'js-yaml';
import type {
  PersonaAccent,
  PersonaBenefit,
  PersonaBoardItem,
  PersonaBoardLabels,
  PersonaBoardProps,
  PersonaMotivation,
  PersonaSpectrum,
} from '@/components/ui/persona-board';
import { normalizeLlmYamlSource } from '@/components/ui/normalize-llm-yaml.util';
import {
  parsePersonaGender,
  resolvePersonaAvatarUrl,
} from '@/components/ui/persona-avatar.util';

export type PersonaYamlConfig = PersonaBoardProps;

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
    readString(row.value) ??
    readString(row.title) ??
    readString(row.body)
  );
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function readStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    const single = readString(raw);
    return single ? [single] : [];
  }
  return raw.map((item) => readString(item)).filter((v): v is string => Boolean(v));
}

function parseAccent(raw: unknown): PersonaAccent | undefined {
  const v = readString(raw)?.toLowerCase();
  if (!v) return undefined;
  if (v === 'lime' || v === 'emerald' || v === 'green' || v === 'amber' || v === 'yellow') {
    return 'lime';
  }
  if (
    v === 'violet' ||
    v === 'purple' ||
    v === 'sky' ||
    v === 'blue' ||
    v === 'cyan' ||
    v === 'indigo'
  ) {
    return 'violet';
  }
  return undefined;
}

/** Plain strings → scored rows (LLMs often omit value). */
function parseMotivations(raw: unknown, path: string, errors: string[]): PersonaMotivation[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    const single = readString(raw);
    if (single) return [{ label: single, value: 70 }];
    errors.push(`${path} must be a list`);
    return [];
  }
  const out: PersonaMotivation[] = [];
  raw.forEach((entry, index) => {
    const asText = readString(entry);
    if (asText && !asRecord(entry)) {
      out.push({ label: asText, value: 70 });
      return;
    }
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${path}[${index}] must be an object or string`);
      return;
    }
    const label = readString(row.label) ?? readString(row.name) ?? readString(row.title);
    const value = readNumber(row.value) ?? readNumber(row.score) ?? readNumber(row.percent) ?? 70;
    if (!label) {
      errors.push(`${path}[${index}] requires label`);
      return;
    }
    out.push({ label, value: Math.max(0, Math.min(100, value)) });
  });
  return out;
}

const SPECTRUM_SPLIT_RE =
  /\s+(?:vs\.?|versus|مقابل|در برابر|درمقابل)\s+/i;

function spectrumFromString(text: string): PersonaSpectrum | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(SPECTRUM_SPLIT_RE).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { left: parts[0], right: parts.slice(1).join(' vs '), value: 50 };
  }
  // Single trait — keep as a shallow spectrum so the board still renders.
  return { left: trimmed, right: trimmed, value: 50 };
}

function parseSpectrum(raw: unknown, path: string, errors: string[]): PersonaSpectrum[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    const single = readString(raw);
    if (single) {
      const spectrum = spectrumFromString(single);
      return spectrum ? [spectrum] : [];
    }
    errors.push(`${path} must be a list`);
    return [];
  }
  const out: PersonaSpectrum[] = [];
  raw.forEach((entry, index) => {
    const asText = readString(entry);
    if (asText && !asRecord(entry)) {
      const spectrum = spectrumFromString(asText);
      if (spectrum) out.push(spectrum);
      return;
    }
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${path}[${index}] must be an object or string`);
      return;
    }
    const left = readString(row.left) ?? readString(row.from);
    const right = readString(row.right) ?? readString(row.to);
    const value = readNumber(row.value) ?? readNumber(row.score) ?? 50;
    if (!left || !right) {
      errors.push(`${path}[${index}] requires left and right`);
      return;
    }
    out.push({ left, right, value: Math.max(0, Math.min(100, value)) });
  });
  return out;
}

function parseBenefits(raw: unknown, path: string, errors: string[]): PersonaBenefit[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    errors.push(`${path} must be a list`);
    return [];
  }
  const out: PersonaBenefit[] = [];
  raw.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row) {
      errors.push(`${path}[${index}] must be an object`);
      return;
    }
    const title = readString(row.title) ?? readString(row.label) ?? readString(row.name);
    const body = readString(row.body) ?? readString(row.description) ?? readString(row.text);
    if (!title) {
      errors.push(`${path}[${index}] requires title`);
      return;
    }
    if (!body) {
      errors.push(`${path}[${index}] requires body`);
      return;
    }
    out.push({ title, body });
  });
  return out;
}

function parsePersonaItem(
  row: Record<string, unknown>,
  index: number,
  errors: string[],
): PersonaBoardItem | null {
  const path = `personas[${index}]`;
  const id = readString(row.id) ?? `persona-${index + 1}`;
  const name = readString(row.name);
  const role = readString(row.role) ?? readString(row.title);
  if (!name) {
    errors.push(`${path} requires name`);
    return null;
  }
  if (!role) {
    errors.push(`${path} requires role`);
    return null;
  }

  const experienceRaw =
    row.experienceYears ??
    row['experience-years'] ??
    row.experience_years ??
    row.experience ??
    // Legacy YAML key — map into experienceYears for older fences.
    row.age;
  const experienceNum = readNumber(experienceRaw);
  const experienceStr = experienceNum == null ? readString(experienceRaw) : undefined;
  const gender = parsePersonaGender(row.gender ?? row.sex);
  const explicitAvatar =
    readString(row.avatarUrl) ??
    readString(row['avatar-url']) ??
    readString(row.avatar) ??
    readString(row.image);

  return {
    id,
    name,
    role,
    roleShort: readString(row.roleShort) ?? readString(row['role-short']) ?? readString(row.shortRole),
    accent: parseAccent(row.accent),
    avatarTone: readString(row.avatarTone) ?? readString(row['avatar-tone']),
    gender,
    avatarUrl: resolvePersonaAvatarUrl({
      gender,
      avatarUrl: explicitAvatar,
      seed: id || name,
    }),
    experienceYears: experienceNum ?? experienceStr,
    education: readString(row.education),
    occupation: readString(row.occupation) ?? readString(row.job),
    focus: readString(row.focus) ?? readString(row.focusDomain),
    summary: readString(row.summary) ?? readString(row.description),
    keywords: readStringList(row.keywords ?? row.tags),
    bio: readString(row.bio),
    preferredChannels: readStringList(
      row.preferredChannels ??
        row['preferred-channels'] ??
        row.preferred_channels ??
        row.channels ??
        row.communicationChannels ??
        row['communication-channels'],
    ),
    motivations: parseMotivations(row.motivations, `${path}.motivations`, errors),
    frustrations: readStringList(row.frustrations ?? row.pains),
    goals: readStringList(row.goals),
    personality: parseSpectrum(row.personality, `${path}.personality`, errors),
    focusAreas: parseMotivations(
      row.focusAreas ?? row['focus-areas'] ?? row.focus_areas,
      `${path}.focusAreas`,
      errors,
    ),
    benefits: parseBenefits(row.benefits, `${path}.benefits`, errors),
  };
}

function parseLabels(raw: unknown): PersonaBoardLabels | undefined {
  const row = asRecord(raw);
  if (!row) return undefined;
  const labels: PersonaBoardLabels = {
    buyerPersona:
      readString(row.buyerPersona) ??
      readString(row['buyer-persona']) ??
      readString(row.personaLabel),
    gender: readString(row.gender),
    experienceYears:
      readString(row.experienceYears) ??
      readString(row['experience-years']) ??
      readString(row.experience_years) ??
      readString(row.age),
    education: readString(row.education),
    occupation: readString(row.occupation),
    focus: readString(row.focus),
    bio: readString(row.bio),
    preferredChannels:
      readString(row.preferredChannels) ??
      readString(row['preferred-channels']) ??
      readString(row.channels),
    motivations: readString(row.motivations),
    focusAreas: readString(row.focusAreas) ?? readString(row['focus-areas']),
    frustrations: readString(row.frustrations),
    goals: readString(row.goals),
    personality: readString(row.personality),
    benefits: readString(row.benefits),
  };
  return Object.values(labels).some(Boolean) ? labels : undefined;
}

function collectPersonaRows(root: Record<string, unknown>): Record<string, unknown>[] {
  const listRaw = root.personas ?? root.items ?? root.people;
  if (Array.isArray(listRaw)) {
    return listRaw
      .map((entry) => asRecord(entry))
      .filter((row): row is Record<string, unknown> => Boolean(row));
  }

  const single = asRecord(root.persona) ?? asRecord(root.person);
  if (single) return [single];

  // Bare persona object at root (has name + role)
  if (readString(root.name) && (readString(root.role) || readString(root.title))) {
    return [root];
  }

  return [];
}

export function parsePersonaFromRecord(root: Record<string, unknown>): {
  config?: PersonaYamlConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const rows = collectPersonaRows(root);
  if (rows.length === 0) {
    errors.push('personas must include at least one persona (or a single root persona with name + role)');
    return { errors };
  }

  const personas = rows
    .map((row, index) => parsePersonaItem(row, index, errors))
    .filter((p): p is PersonaBoardItem => Boolean(p));

  if (personas.length === 0) return { errors };

  const activeId =
    readString(root.activeId) ??
    readString(root['active-id']) ??
    readString(root.selectedId) ??
    readString(root['selected-id']);

  return {
    config: {
      eyebrow: readString(root.eyebrow),
      title: readString(root.title),
      subtitle: readString(root.subtitle) ?? readString(root.description),
      personas,
      labels: parseLabels(root.labels),
      activeId,
      id: readString(root.id),
    },
    errors,
  };
}

export function parsePersonaYaml(source: string): {
  config?: PersonaYamlConfig;
  errors: string[];
} {
  try {
    const loaded = yaml.load(normalizeLlmYamlSource(source));
    const root = asRecord(loaded);
    if (!root) return { errors: ['YAML root must be an object'] };
    return parsePersonaFromRecord(root);
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : 'Invalid YAML'] };
  }
}
