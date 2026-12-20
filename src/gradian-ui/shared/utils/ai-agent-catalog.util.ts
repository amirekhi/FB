import { isGradianAiEnabled } from '@/gradian-ui/shared/configs/env-config';
import { normalizeLegacyAiAgentsApiUrl } from '@/gradian-ui/ai/builder/utils/agent-next-action-normalize.util';
import { isStreamExplicitlyEnabled } from '@/gradian-ui/ai/builder/utils/ai-common-utils';
import { applyLegacyPublishForAllTenantsDefault } from '@/gradian-ui/ai/builder/utils/ai-agent-access.util';
import {
  normalizeAiAgentModelBindings,
  syncAgentModelFields,
} from '@/gradian-ui/ai/builder/utils/ai-agent-model-bindings.util';
import { normalizeAllowFillWithAiSchemas } from '@/gradian-ui/ai/builder/utils/allow-fill-with-ai-schemas.util';
import {
  normalizeAiAgentDefaults,
  normalizeRequiredOutputFormat,
} from '@/gradian-ui/ai/builder/utils/ai-agent-normalize.util';
import { isTranslationArray, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import type { AiAgent } from '@/gradian-ui/ai/builder/types';

export type GradianAiAgentRow = {
  agent_id: string;
  label: string;
  agent_type: string;
  model: string;
  models?: Array<{
    modelId?: string;
    model_id?: string;
    apiKeyId?: string;
    api_key_id?: string;
  }>;
  system_prompt: string;
  required_output_format: string;
  runtime_kind: string;
  runtime_config?: Record<string, unknown>;
  config: Record<string, unknown>;
  status?: string;
  version?: number;
  source?: string;
};

/** Agent catalog is authoritative in gradian-ai when the platform is enabled. */
export function shouldUseNativeAiCatalog(): boolean {
  return isGradianAiEnabled();
}

/** Where agent catalog or invoke responses were resolved. */
export type AiPlatformSource = 'gradian-ai';

export function resolveAiAgentsCatalogSource(
  nativeAgents: Record<string, unknown>[] | null,
): AiPlatformSource {
  return 'gradian-ai';
}

export function resolveAiAgentCatalogSource(_foundInNativeCatalog: boolean): AiPlatformSource {
  return 'gradian-ai';
}

export function resolveAiInvokeSource(useNativeInvoke: boolean): AiPlatformSource {
  return 'gradian-ai';
}

export type GradianAiCreateAgentRequest = {
  agent_id: string;
  label: string;
  agent_type: string;
  required_output_format: string;
  model: string;
  models?: Array<{
    modelId: string;
    apiKeyId: string;
    params?: Record<string, unknown>;
  }>;
  system_prompt: string;
  runtime_kind?: string | null;
  runtime_config?: Record<string, unknown>;
  config: Record<string, unknown>;
  status?: string;
};

const LEGACY_AGENT_TOP_LEVEL_KEYS = new Set([
  'id',
  'label',
  'agentType',
  'model',
  'models',
  'systemPrompt',
  'requiredOutputFormat',
  'runtimeKind',
  'runtimeConfig',
  'status',
  'version',
  'source',
  'tenant_id',
  'agent_id',
]);

function normalizeLegacyAgentCatalogFields(
  agent: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...agent };

  if (out.nextAction && typeof out.nextAction === 'object' && !Array.isArray(out.nextAction)) {
    const nextAction = { ...(out.nextAction as Record<string, unknown>) };
    if (typeof nextAction.url === 'string') {
      nextAction.url = normalizeLegacyAiAgentsApiUrl(nextAction.url);
    }
    if (typeof nextAction.route === 'string') {
      nextAction.route = normalizeLegacyAiAgentsApiUrl(nextAction.route);
    }
    out.nextAction = nextAction;
  }

  if (typeof out.systemPrompt === 'string' && out.systemPrompt.includes('/api/ai-agents')) {
    out.systemPrompt = out.systemPrompt.replaceAll('/api/ai-agents', '/api/ai/agents');
  }

  // Persist/read as KeyValue mappings (legacy boolean → []).
  out.allowFillWithAiSchemas = normalizeAllowFillWithAiSchemas(out.allowFillWithAiSchemas);

  return out;
}

/** Map legacy ai-agents.json shape → gradian-ai CreateAgentRequest body. */
export function mapLegacyAgentToGradianAiCreateRequest(
  agent: Record<string, unknown>,
): GradianAiCreateAgentRequest {
  const normalized = normalizeLegacyAgentCatalogFields(agent);
  const synced = syncAgentModelFields({
    model: typeof normalized.model === 'string' ? normalized.model : undefined,
    models: normalizeAiAgentModelBindings(normalized.models),
  });
  const config: Record<string, unknown> = { ...normalized };
  for (const key of LEGACY_AGENT_TOP_LEVEL_KEYS) {
    delete config[key];
  }
  config.id = normalized.id;
  // Keep models in config for UI round-trips; top-level models is authoritative for runtime.
  if (synced.models?.length) {
    config.models = synced.models;
  }

  const rawLabel = normalized.label;
  const labelForColumn =
    typeof rawLabel === 'string' && rawLabel.trim()
      ? rawLabel.trim()
      : resolveDisplayLabel(rawLabel, 'en', 'en') || String(normalized.id ?? '');
  // Multilingual labels live in config; DB column stays a plain display string.
  if (isTranslationArray(rawLabel)) {
    config.label = rawLabel;
  }

  return {
    agent_id: String(normalized.id),
    label: labelForColumn,
    agent_type: String(normalized.agentType ?? 'chat'),
    required_output_format: String(
      normalizeRequiredOutputFormat(normalized.requiredOutputFormat) ?? 'string',
    ),
    model: String(synced.model ?? synced.models?.[0]?.modelId ?? ''),
    models: synced.models?.length
      ? synced.models.map((b) => ({
          modelId: b.modelId,
          apiKeyId: b.apiKeyId,
          ...(b.params ? { params: b.params } : {}),
        }))
      : undefined,
    system_prompt: String(normalized.systemPrompt ?? ''),
    runtime_kind: normalized.runtimeKind != null ? String(normalized.runtimeKind) : null,
    runtime_config: (normalized.runtimeConfig as Record<string, unknown> | undefined) ?? {},
    config,
    status: String(normalized.status ?? 'published'),
  };
}

/** Map gradian-ai catalog row → legacy ai-agents.json shape (config fields merged). */
export function mapGradianAiAgentRowToLegacy(row: GradianAiAgentRow): Record<string, unknown> {
  const models = normalizeAiAgentModelBindings(
    row.models ?? (row.config as Record<string, unknown> | undefined)?.models,
  );
  const synced = syncAgentModelFields({
    model: row.model,
    models,
  });

  const configLabel = row.config?.label;
  const preferTranslatedConfigLabel = isTranslationArray(configLabel);

  const legacy = normalizeAiAgentDefaults(
    normalizeLegacyAgentCatalogFields({
      ...row.config,
      id: row.agent_id,
      // Prefer multilingual config.label when present; row.label is a plain string column.
      label: preferTranslatedConfigLabel ? configLabel : row.label,
      agentType: row.agent_type,
      model: synced.model,
      models: synced.models,
      systemPrompt: row.system_prompt,
      requiredOutputFormat: row.required_output_format,
      runtimeKind: row.runtime_kind,
      runtimeConfig: row.runtime_config ?? {},
      status: row.status,
      version: row.version,
      source: row.source,
    }),
  );

  legacy.stream = isStreamExplicitlyEnabled(legacy.stream);

  // Existing agents without publish fields → publishForAllTenants true (migration).
  Object.assign(
    legacy,
    applyLegacyPublishForAllTenantsDefault(legacy as unknown as AiAgent),
  );

  return legacy;
}

export type GradianAiAgentVersionListItem = {
  version: number;
  is_current: boolean;
  label: string;
  created_at?: string;
  agent: GradianAiAgentRow;
};

export type LegacyAgentVersionEntry = {
  version: number;
  isCurrent: boolean;
  label: string;
  createdAt?: string;
  agent: Record<string, unknown>;
};

/** Map gradian-ai version list item → legacy shape for the agent editor UI. */
export function mapGradianAiAgentVersionToLegacy(
  item: GradianAiAgentVersionListItem,
): LegacyAgentVersionEntry {
  const legacy = mapGradianAiAgentRowToLegacy(item.agent);
  legacy.version = item.version;
  return {
    version: item.version,
    isCurrent: item.is_current,
    label: item.label,
    createdAt: item.created_at,
    agent: legacy,
  };
}
