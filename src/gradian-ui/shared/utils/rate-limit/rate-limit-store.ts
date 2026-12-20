import 'server-only';
import type { Redis } from 'ioredis';
import { RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import {
  getRedisClient,
  resetRedisClientForReconnect,
} from '@/gradian-ui/shared/infrastructure/redis/redis-client';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import type { RateLimitTierConfig } from './policy-types';

const limiterCache = new Map<string, RateLimiterRedis>();

/** Hard ceiling so a wedged Redis never blocks auth/login past the proxy timeout. */
const RATE_LIMIT_CONSUME_TIMEOUT_MS = 3_000;

function limiterCacheKey(tier: RateLimitTierConfig): string {
  return `${tier.limit}:${tier.windowMs}`;
}

function getRateLimiterForTier(tier: RateLimitTierConfig, client: Redis): RateLimiterRedis {
  const cacheKey = limiterCacheKey(tier);
  const existing = limiterCache.get(cacheKey);
  if (existing) return existing;

  const durationSec = Math.max(1, Math.ceil(tier.windowMs / 1000));
  const limiter = new RateLimiterRedis({
    storeClient: client,
    keyPrefix: '',
    points: tier.limit,
    duration: durationSec,
  });
  limiterCache.set(cacheKey, limiter);
  return limiter;
}

export function resetRateLimiterCache(): void {
  limiterCache.clear();
}

function failOpenRateLimit(tier: RateLimitTierConfig): {
  allowed: true;
  remaining: number;
  resetAtMs: number;
} {
  return {
    allowed: true,
    remaining: tier.limit,
    resetAtMs: Date.now() + tier.windowMs,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/**
 * Drop a wedged Redis client + limiter instances so the next request can reconnect
 * instead of reusing a connection that no longer completes commands.
 */
function recoverFromWedgedRedis(): void {
  resetRateLimiterCache();
  resetRedisClientForReconnect();
}

export async function consumeRateLimitPoint(
  redisKey: string,
  tier: RateLimitTierConfig,
): Promise<{ allowed: true; remaining: number; resetAtMs: number } | { allowed: false; retryAfterMs: number; resetAtMs: number }> {
  try {
    const client = await withTimeout(
      getRedisClient(),
      RATE_LIMIT_CONSUME_TIMEOUT_MS,
      '[RATE_LIMIT] getRedisClient',
    );
    if (!client) {
      return failOpenRateLimit(tier);
    }

    const limiter = getRateLimiterForTier(tier, client);

    try {
      const res = await withTimeout(
        limiter.consume(redisKey),
        RATE_LIMIT_CONSUME_TIMEOUT_MS,
        '[RATE_LIMIT] Redis consume',
      );
      return {
        allowed: true,
        remaining: res.remainingPoints,
        resetAtMs: Date.now() + res.msBeforeNext,
      };
    } catch (err: unknown) {
      if (err instanceof RateLimiterRes) {
        const rejected = err;
        return {
          allowed: false,
          retryAfterMs: rejected.msBeforeNext,
          resetAtMs: Date.now() + rejected.msBeforeNext,
        };
      }
      const message = err instanceof Error ? err.message : String(err);
      loggingCustom(
        LogType.INFRA_LOG,
        'warn',
        `[RATE_LIMIT] Redis error (fail-open allow): ${message}`,
      );
      // Drop potentially wedged client/limiter so the next request can reconnect.
      recoverFromWedgedRedis();
      return failOpenRateLimit(tier);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    loggingCustom(
      LogType.INFRA_LOG,
      'warn',
      `[RATE_LIMIT] Client unavailable (fail-open allow): ${message}`,
    );
    recoverFromWedgedRedis();
    return failOpenRateLimit(tier);
  }
}
