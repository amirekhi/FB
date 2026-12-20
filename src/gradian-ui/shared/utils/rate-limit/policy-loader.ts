import 'server-only';
import { readFileSync } from 'fs';
import type { RateLimitPolicy, RateLimitTierConfig } from './policy-types';
import { isRateLimitEnabled } from '@/gradian-ui/shared/infrastructure/redis/redis-config';
import { resolveRateLimitPolicyFile } from '@/gradian-ui/shared/infrastructure/redis/config-file-paths.server';

let cachedPolicy: RateLimitPolicy | null = null;

function applyEnvTierOverrides(policy: RateLimitPolicy): RateLimitPolicy {
  const envMap: Record<string, string> = {
    RATE_LIMIT_OVERRIDE_AUTH: 'auth',
    RATE_LIMIT_OVERRIDE_CHAT: 'chat',
    RATE_LIMIT_OVERRIDE_AI_INVOKE: 'ai_invoke',
    RATE_LIMIT_OVERRIDE_AI_READ: 'ai_read',
    RATE_LIMIT_OVERRIDE_DATA_READ: 'data_read',
    RATE_LIMIT_OVERRIDE_DATA_WRITE: 'data_write',
    RATE_LIMIT_OVERRIDE_GRAPH: 'graph',
    RATE_LIMIT_OVERRIDE_RELATIONS: 'relations',
  };

  const tiers = { ...policy.tiers };
  for (const [envKey, tierId] of Object.entries(envMap)) {
    const raw = process.env[envKey]?.trim();
    if (!raw || !tiers[tierId]) continue;
    const [limitStr, windowStr] = raw.split(':');
    const limit = Number(limitStr);
    const windowMs = Number(windowStr);
    if (Number.isFinite(limit) && limit > 0) {
      tiers[tierId] = { ...tiers[tierId], limit };
    }
    if (Number.isFinite(windowMs) && windowMs > 0) {
      tiers[tierId] = { ...tiers[tierId], windowMs };
    }
  }

  return { ...policy, tiers };
}

export function loadRateLimitPolicy(): RateLimitPolicy {
  if (cachedPolicy) return cachedPolicy;
  const filePath = resolveRateLimitPolicyFile();
  const raw = readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw) as RateLimitPolicy;
  cachedPolicy = applyEnvTierOverrides(parsed);
  return cachedPolicy;
}

export function resetRateLimitPolicyCache(): void {
  cachedPolicy = null;
}

export function isRateLimitActive(): boolean {
  if (!isRateLimitEnabled()) return false;
  const policy = loadRateLimitPolicy();
  return policy.enabled !== false;
}

export function getTierConfig(tierId: string): RateLimitTierConfig | undefined {
  return loadRateLimitPolicy().tiers[tierId];
}

export function getRejectAction() {
  return loadRateLimitPolicy().actions.reject;
}
