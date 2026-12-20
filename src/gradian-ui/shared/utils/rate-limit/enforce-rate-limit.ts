import 'server-only';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { buildRedisKey } from '@/gradian-ui/shared/infrastructure/redis';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import {
  getTierConfig,
  isRateLimitActive,
  loadRateLimitPolicy,
} from './policy-loader';
import type { RateLimitContext } from './policy-types';
import { buildRateLimitKeyHash, resolveRateLimitContext } from './key-resolver';
import { resolveTierFromRequestSync } from './route-matcher';
import { consumeRateLimitPoint } from './rate-limit-store';
import { buildRateLimitErrorResponse } from './rate-limit-error.util';

export async function enforceRateLimit(
  request: NextRequest,
  partialContext?: Partial<RateLimitContext>,
): Promise<NextResponse | null> {
  if (!isRateLimitActive()) {
    return null;
  }

  const policy = loadRateLimitPolicy();
  const tierId = resolveTierFromRequestSync(policy, request);
  if (!tierId) {
    return null;
  }

  const tierConfig = getTierConfig(tierId);
  if (!tierConfig) {
    return null;
  }

  const context = resolveRateLimitContext(request, partialContext);
  const keyHash = buildRateLimitKeyHash(tierConfig, context);
  const redisKey = buildRedisKey('rate_limit', {
    tier: tierId,
    tenantDomain: context.tenantDomain,
    keyHash,
  });

  try {
    const result = await consumeRateLimitPoint(redisKey, tierConfig);

    if (result.allowed) {
      return null;
    }

    const retryAfterSeconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));

    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[RATE_LIMIT] Exceeded tier=${tierId} tenant=${context.tenantDomain} keyHash=${keyHash.slice(0, 8)} retryAfter=${retryAfterSeconds}s`,
    );

    return buildRateLimitErrorResponse(request, {
      tier: tierId,
      tierConfig,
      limit: tierConfig.limit,
      windowMs: tierConfig.windowMs,
      remaining: 0,
      retryAfterSeconds,
      resetAtMs: result.resetAtMs,
    });
  } catch (error) {
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[RATE_LIMIT] Enforcement error (fail-open allow): ${error instanceof Error ? error.message : String(error)}`,
    );
    return null;
  }
}
