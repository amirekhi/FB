import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { getLocaleFromRequest } from '@/app/api/engagements/utils/api-translations';
import { getT, getTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import type { RateLimitTierConfig } from './policy-types';
import { getRejectAction } from './policy-loader';

export interface RateLimitErrorMeta {
  tier: string;
  tierConfig: RateLimitTierConfig;
  limit: number;
  windowMs: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
}

function substituteParams(template: string, params: Record<string, string>): string {
  let msg = template;
  for (const [key, value] of Object.entries(params)) {
    msg = msg.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }
  return msg;
}

export function buildRateLimitErrorResponse(
  request: NextRequest,
  meta: RateLimitErrorMeta,
): NextResponse {
  const action = getRejectAction();
  const { lang, defaultLang } = getLocaleFromRequest(request);
  const params = {
    retryAfterSeconds: String(meta.retryAfterSeconds),
    limit: String(meta.limit),
    windowSeconds: String(Math.ceil(meta.windowMs / 1000)),
  };

  const messageKey = meta.tierConfig.messageKey;
  const message = substituteParams(getT(messageKey, lang, defaultLang), params);
  const messages = getTranslationsArray(messageKey).map((entry) => {
    const localized: Record<string, string> = {};
    for (const [locale, text] of Object.entries(entry)) {
      localized[locale] = substituteParams(text, params);
    }
    return localized;
  });

  const body = {
    success: false,
    statusCode: action.statusCode,
    code: 'RATE_LIMIT_EXCEEDED',
    messageKey,
    message,
    messages,
    retryAfterSeconds: meta.retryAfterSeconds,
    tier: meta.tier,
    limit: meta.limit,
    windowMs: meta.windowMs,
    action: 'reject' as const,
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (action.includeRetryAfter) {
    headers['Retry-After'] = String(meta.retryAfterSeconds);
  }
  if (action.includeRateLimitHeaders) {
    headers['X-RateLimit-Limit'] = String(meta.limit);
    headers['X-RateLimit-Remaining'] = String(Math.max(0, meta.remaining));
    headers['X-RateLimit-Reset'] = String(Math.ceil(meta.resetAtMs / 1000));
    headers['X-RateLimit-Tier'] = meta.tier;
  }

  return NextResponse.json(body, { status: action.statusCode, headers });
}
