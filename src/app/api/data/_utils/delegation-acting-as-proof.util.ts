/**
 * Record-scoped inbox-delegation acting-as proof (BFF ↔ Genora).
 * HMAC only — never treat the shared secret as the HTTP caller.
 */

import { createHmac, timingSafeEqual } from 'crypto';

export const DELEGATION_ACTING_AS_PROOF_TTL_MS = 2 * 60 * 1000;

export const DELEGATION_ACTING_AS_HEADERS = {
  subject: 'x-delegation-acting-as-user-id',
  instanceId: 'x-delegation-instance-id',
  schemaId: 'x-delegation-schema-id',
  proof: 'x-delegation-proof',
  delegationId: 'x-delegation-id',
} as const;

export type DelegationActingAsClaims = {
  actorUserId: string;
  subjectUserId: string;
  schemaId: string;
  instanceId: string;
  exp: number;
};

function normalizePart(value: string | null | undefined): string {
  return String(value ?? '').trim();
}

export function canonicalDelegationActingAsPayload(claims: DelegationActingAsClaims): string {
  return [
    normalizePart(claims.actorUserId),
    normalizePart(claims.subjectUserId),
    normalizePart(claims.schemaId),
    normalizePart(claims.instanceId),
    String(claims.exp),
  ].join('\n');
}

export function mintDelegationActingAsProof(
  claims: Omit<DelegationActingAsClaims, 'exp'> & { exp?: number },
  secret: string,
  nowMs: number = Date.now(),
): { proof: string; exp: number } | null {
  const actorUserId = normalizePart(claims.actorUserId);
  const subjectUserId = normalizePart(claims.subjectUserId);
  const schemaId = normalizePart(claims.schemaId);
  const instanceId = normalizePart(claims.instanceId);
  const key = secret.trim();
  if (!actorUserId || !subjectUserId || !schemaId || !instanceId || !key) return null;
  if (actorUserId === subjectUserId) return null;

  const exp = claims.exp ?? nowMs + DELEGATION_ACTING_AS_PROOF_TTL_MS;
  const hmac = createHmac('sha256', key)
    .update(
      canonicalDelegationActingAsPayload({
        actorUserId,
        subjectUserId,
        schemaId,
        instanceId,
        exp,
      }),
    )
    .digest('hex');
  return { proof: `v1.${exp}.${hmac}`, exp };
}

export function parseDelegationActingAsProof(
  proof: string | null | undefined,
): { exp: number; hmac: string } | null {
  const raw = normalizePart(proof);
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const exp = Number(parts[1]);
  const hmac = parts[2]?.trim() ?? '';
  if (!Number.isFinite(exp) || exp <= 0 || !/^[0-9a-f]{64}$/i.test(hmac)) return null;
  return { exp, hmac };
}

export function verifyDelegationActingAsProof(params: {
  proof: string | null | undefined;
  actorUserId: string;
  subjectUserId: string;
  schemaId: string;
  instanceId: string;
  secret: string;
  nowMs?: number;
}): DelegationActingAsClaims | null {
  const actorUserId = normalizePart(params.actorUserId);
  const subjectUserId = normalizePart(params.subjectUserId);
  const schemaId = normalizePart(params.schemaId);
  const instanceId = normalizePart(params.instanceId);
  const key = params.secret.trim();
  if (!actorUserId || !subjectUserId || !schemaId || !instanceId || !key) return null;
  if (actorUserId === subjectUserId) return null;

  const parsed = parseDelegationActingAsProof(params.proof);
  if (!parsed) return null;
  const nowMs = params.nowMs ?? Date.now();
  if (parsed.exp < nowMs) return null;

  const expected = createHmac('sha256', key)
    .update(
      canonicalDelegationActingAsPayload({
        actorUserId,
        subjectUserId,
        schemaId,
        instanceId,
        exp: parsed.exp,
      }),
    )
    .digest('hex');

  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(parsed.hmac, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return {
    actorUserId,
    subjectUserId,
    schemaId,
    instanceId,
    exp: parsed.exp,
  };
}

export function buildDelegationActingAsHeaderRecord(params: {
  actorUserId: string;
  subjectUserId: string;
  schemaId: string;
  instanceId: string;
  secret: string;
  delegationId?: string | null;
  nowMs?: number;
}): Record<string, string> | null {
  const minted = mintDelegationActingAsProof(params, params.secret, params.nowMs);
  if (!minted) return null;
  const headers: Record<string, string> = {
    [DELEGATION_ACTING_AS_HEADERS.subject]: params.subjectUserId.trim(),
    [DELEGATION_ACTING_AS_HEADERS.instanceId]: params.instanceId.trim(),
    [DELEGATION_ACTING_AS_HEADERS.schemaId]: params.schemaId.trim(),
    [DELEGATION_ACTING_AS_HEADERS.proof]: minted.proof,
  };
  const delegationId = params.delegationId?.trim();
  if (delegationId) headers[DELEGATION_ACTING_AS_HEADERS.delegationId] = delegationId;
  return headers;
}
