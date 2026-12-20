import 'server-only';

export type RateLimitActionId = 'reject';

export interface RateLimitTierConfig {
  limit: number;
  windowMs: number;
  keyBy: string[];
  action: RateLimitActionId;
  messageKey: string;
}

export interface RateLimitRouteMatch {
  method?: string;
  path?: string;
  pathPrefix?: string;
}

export interface RateLimitRouteRule {
  match: RateLimitRouteMatch;
  tier: string;
}

export interface RateLimitExcludedRoute {
  method: string;
  path?: string;
  pathPrefix?: string;
}

export interface RateLimitPolicy {
  version: number;
  enabled: boolean;
  actions: Record<
    RateLimitActionId,
    {
      statusCode: number;
      includeRetryAfter: boolean;
      includeRateLimitHeaders: boolean;
      logLevel: string;
      logType: string;
    }
  >;
  tiers: Record<string, RateLimitTierConfig>;
  routes: RateLimitRouteRule[];
  excludedRoutes: RateLimitExcludedRoute[];
}

export interface RateLimitContext {
  tenantDomain: string;
  companyId?: string;
  userId?: string;
  /** Login/register identifier (email or username); used by auth tier. */
  username?: string;
  ip?: string;
  fingerprint?: string;
}

export interface RateLimitConsumeResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
}
