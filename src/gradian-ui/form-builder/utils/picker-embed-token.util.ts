/**
 * Short-lived HMAC embed tokens for third-party PopupPicker dialogs.
 * Binds open authorization to origin (+ optional schemaId / userId).
 * User session JWT/cookies are separate and still required inside the iframe.
 */

import { createHmac, timingSafeEqual } from 'crypto';

export const PICKER_EMBED_TOKEN_TTL_MS = 10 * 60 * 1000;

export type PickerEmbedTokenClaims = {
  origin: string;
  schemaId?: string;
  tenantId?: string;
  userId?: string;
  exp: number;
};

function normalizePart(value: string | null | undefined): string {
  return String(value ?? '').trim();
}

export function getPickerEmbedTokenSecret(): string | undefined {
  const dedicated = process.env.PICKER_EMBED_TOKEN_SECRET?.trim();
  if (dedicated) return dedicated;
  const shared = process.env.AI_EMBED_TOKEN_SECRET?.trim();
  if (shared) return shared;
  const fallback = process.env.GRADIAN_INTERNAL_API_KEY?.trim();
  return fallback || undefined;
}

export function canonicalPickerEmbedTokenPayload(claims: PickerEmbedTokenClaims): string {
  return [
    normalizePart(claims.origin),
    normalizePart(claims.schemaId),
    normalizePart(claims.tenantId),
    normalizePart(claims.userId),
    String(claims.exp),
  ].join('\n');
}

export function mintPickerEmbedToken(
  claims: Omit<PickerEmbedTokenClaims, 'exp'> & { exp?: number },
  secret: string,
  nowMs: number = Date.now(),
): { token: string; exp: number } | null {
  const origin = normalizePart(claims.origin);
  const key = secret.trim();
  if (!origin || !key) return null;

  const exp = claims.exp ?? nowMs + PICKER_EMBED_TOKEN_TTL_MS;
  const payload: PickerEmbedTokenClaims = {
    origin,
    schemaId: normalizePart(claims.schemaId) || undefined,
    tenantId: normalizePart(claims.tenantId) || undefined,
    userId: normalizePart(claims.userId) || undefined,
    exp,
  };
  const hmac = createHmac('sha256', key)
    .update(canonicalPickerEmbedTokenPayload(payload))
    .digest('hex');

  const body = Buffer.from(
    JSON.stringify({
      o: payload.origin,
      s: payload.schemaId ?? '',
      t: payload.tenantId ?? '',
      u: payload.userId ?? '',
      e: payload.exp,
    }),
    'utf8',
  ).toString('base64url');

  return { token: `v1.${body}.${hmac}`, exp };
}

export function parsePickerEmbedToken(
  token: string | null | undefined,
): { body: string; hmac: string; claims: PickerEmbedTokenClaims } | null {
  const raw = normalizePart(token);
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const [, body, hmac] = parts;
  if (!body || !hmac || !/^[0-9a-f]{64}$/i.test(hmac)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      o?: string;
      s?: string;
      t?: string;
      u?: string;
      e?: number;
    };
    const origin = normalizePart(parsed.o);
    const exp = Number(parsed.e);
    if (!origin || !Number.isFinite(exp) || exp <= 0) return null;
    return {
      body,
      hmac,
      claims: {
        origin,
        schemaId: normalizePart(parsed.s) || undefined,
        tenantId: normalizePart(parsed.t) || undefined,
        userId: normalizePart(parsed.u) || undefined,
        exp,
      },
    };
  } catch {
    return null;
  }
}

export function verifyPickerEmbedToken(params: {
  token: string | null | undefined;
  secret: string;
  expectedOrigin?: string | null;
  expectedSchemaId?: string | null;
  nowMs?: number;
}): PickerEmbedTokenClaims | null {
  const key = params.secret.trim();
  if (!key) return null;
  const parsed = parsePickerEmbedToken(params.token);
  if (!parsed) return null;

  const nowMs = params.nowMs ?? Date.now();
  if (parsed.claims.exp < nowMs) return null;

  const expected = createHmac('sha256', key)
    .update(canonicalPickerEmbedTokenPayload(parsed.claims))
    .digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(parsed.hmac, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  if (params.expectedOrigin) {
    const want = normalizePart(params.expectedOrigin);
    if (want && want !== '*' && parsed.claims.origin !== want) return null;
  }

  if (params.expectedSchemaId && parsed.claims.schemaId) {
    if (normalizePart(params.expectedSchemaId) !== parsed.claims.schemaId) return null;
  }

  return parsed.claims;
}
