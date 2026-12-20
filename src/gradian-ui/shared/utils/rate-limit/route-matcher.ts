import 'server-only';
import type { NextRequest } from 'next/server';
import type { RateLimitExcludedRoute, RateLimitPolicy, RateLimitRouteRule } from './policy-types';

function normalizeMethod(method: string): string {
  return method.toUpperCase();
}

function methodMatches(ruleMethod: string | undefined, requestMethod: string): boolean {
  if (!ruleMethod || ruleMethod === '*') return true;
  return normalizeMethod(ruleMethod) === normalizeMethod(requestMethod);
}

function pathMatches(
  pathname: string,
  match: { path?: string; pathPrefix?: string },
): boolean {
  if (match.path) {
    return pathname === match.path;
  }
  if (match.pathPrefix) {
    return pathname === match.pathPrefix || pathname.startsWith(`${match.pathPrefix}/`);
  }
  return false;
}

function ruleMatches(pathname: string, method: string, rule: RateLimitRouteRule): boolean {
  return methodMatches(rule.match.method, method) && pathMatches(pathname, rule.match);
}

export function isExcludedRoute(
  policy: RateLimitPolicy,
  pathname: string,
  method: string,
): boolean {
  return policy.excludedRoutes.some(
    (rule: RateLimitExcludedRoute) =>
      methodMatches(rule.method, method) && pathMatches(pathname, rule),
  );
}

export function resolveTierForRequest(
  policy: RateLimitPolicy,
  pathname: string,
  method: string,
): string | null {
  if (isExcludedRoute(policy, pathname, method)) {
    return null;
  }

  for (const rule of policy.routes) {
    if (ruleMatches(pathname, method, rule)) {
      return rule.tier;
    }
  }

  return null;
}

export function resolveTierFromRequestSync(
  policy: RateLimitPolicy,
  request: NextRequest,
): string | null {
  return resolveTierForRequest(policy, request.nextUrl.pathname, request.method);
}
