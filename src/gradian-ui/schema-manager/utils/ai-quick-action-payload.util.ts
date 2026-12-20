/**
 * Genora historically stripped runAiAgent fields (agentId, selectedFields, …).
 * Until that mapper is deployed everywhere, pack AI config into payloadTemplate
 * (which Genora does persist) and hydrate it back when loading schemas.
 */

export const GRADIAN_AI_QUICK_ACTION_PAYLOAD_KEY = '_gradianAiQuickAction';

const AI_QUICK_ACTION_KEYS = [
  'agentId',
  'selectedFields',
  'selectedSections',
  'additionalSystemPrompt',
  'displayType',
  'runType',
  'language',
  'body',
  'extra_body',
] as const;

type AiQuickActionKey = (typeof AI_QUICK_ACTION_KEYS)[number];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function parsePackedAiConfig(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Restore AI quick-action fields from the packed payloadTemplate bridge. */
export function hydrateAiQuickActionFromPayloadTemplate<T>(action: T): T {
  if (!isPlainObject(action) || action.action !== 'runAiAgent') {
    return action;
  }

  const payload = isPlainObject(action.payloadTemplate)
    ? action.payloadTemplate
    : null;
  if (!payload) {
    return action;
  }

  const packed = parsePackedAiConfig(payload[GRADIAN_AI_QUICK_ACTION_PAYLOAD_KEY]);
  if (!packed) {
    return action;
  }

  const next: Record<string, unknown> = { ...action };
  for (const key of AI_QUICK_ACTION_KEYS) {
    if (next[key] != null && next[key] !== '') {
      continue;
    }
    if (packed[key] != null) {
      next[key] = packed[key];
    }
  }

  return next as T;
}

export function hydrateSchemaAiQuickActions<T>(schema: T): T {
  if (!isPlainObject(schema)) {
    return schema;
  }

  const detail = schema.detailPageMetadata;
  if (!isPlainObject(detail) || !Array.isArray(detail.quickActions)) {
    return schema;
  }

  return {
    ...schema,
    detailPageMetadata: {
      ...detail,
      quickActions: detail.quickActions.map((action) =>
        isPlainObject(action) ? hydrateAiQuickActionFromPayloadTemplate(action) : action,
      ),
    },
  } as T;
}

/** Pack AI fields into payloadTemplate for Genora persistence compatibility. */
export function packAiQuickActionIntoPayloadTemplate<T>(action: T): T {
  if (!isPlainObject(action) || action.action !== 'runAiAgent') {
    return action;
  }

  const packed: Partial<Record<AiQuickActionKey, unknown>> = {};
  for (const key of AI_QUICK_ACTION_KEYS) {
    if (action[key] != null) {
      packed[key] = action[key];
    }
  }
  if (!packed.agentId) {
    return action;
  }

  const payload = isPlainObject(action.payloadTemplate)
    ? { ...action.payloadTemplate }
    : {};
  payload[GRADIAN_AI_QUICK_ACTION_PAYLOAD_KEY] = JSON.stringify(packed);

  return {
    ...action,
    payloadTemplate: payload,
  } as T;
}
