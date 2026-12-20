/**
 * Avatar URL utilities.
 *
 * Browser image srcs use same-origin `/api/profile-photo/{identity}` so photos work
 * even when `NEXT_PUBLIC_URL_AVATAR` was missing at `next build` time (common in CI).
 * The API route resolves the upstream host from runtime env.
 *
 * Auth photo cache is keyed by LDAP domain + sAMAccountName. Bare `zamanim` defaults
 * to CinnaGen; Aryogen users must be requested as `zamanim@aryogen.ir` (or via a
 * tenant/host that qualifies the bare SAM). Stripping the email domain collapses
 * shared usernames across tenants onto the CinnaGen photo.
 */

import type { TenantLike } from '@/gradian-ui/shared/utils/tenant-hostname.util';

// Direct access so Next can inline when the var is present at build time.
const PUBLIC_AVATAR_URL_TEMPLATE = process.env.NEXT_PUBLIC_URL_AVATAR || '';

const PROFILE_PHOTO_PROXY_PREFIX = '/api/profile-photo/';
/** Bare sAMAccountName (no domain). */
const AVATAR_SAM_PATTERN = /^[a-z0-9._-]{1,64}$/;
/** Email-qualified photo identity accepted by auth `/profiles/{id}/photo`. */
const AVATAR_EMAIL_PATTERN = /^[a-z0-9._-]{1,64}@[a-z0-9.-]{1,253}$/;

const NETBIOS_TO_EMAIL_DOMAIN: Record<string, string> = {
  cinnagen: 'cinnagen.com',
  aryogen: 'aryogen.ir',
};

/**
 * Normalize a login / email / DOMAIN\\user value to the lowercase AD username
 * (sAMAccountName only). Used for username matching — not for photo URLs.
 */
export function normalizeAvatarUsername(username: string): string | undefined {
  if (!username || typeof username !== 'string') return undefined;
  let local = username.trim();
  if (!local) return undefined;

  if (local.includes('\\')) {
    local = local.split('\\').pop()?.trim() || local;
  }
  if (local.includes('@')) {
    local = local.split('@')[0]?.trim() || local;
  }

  const lowered = local.toLowerCase();
  return lowered || undefined;
}

/** @deprecated Prefer isSafeAvatarPhotoIdentity — bare SAM only. */
export function isSafeAvatarUsername(username: string): boolean {
  return AVATAR_SAM_PATTERN.test(username);
}

export function isSafeAvatarPhotoIdentity(identity: string): boolean {
  return AVATAR_SAM_PATTERN.test(identity) || AVATAR_EMAIL_PATTERN.test(identity);
}

/**
 * Map GradIan tenant HTTP host → AD / mail realm used by auth photo lookup.
 * `aryogen.cinnagen.com` must become `aryogen.ir`, not `cinnagen.com`.
 */
export function resolveAvatarEmailDomainFromHostname(
  hostname: string | null | undefined,
): string | undefined {
  const h = (hostname || '').toLowerCase().trim().split(':')[0];
  if (!h) return undefined;
  if (h === 'aryogen.cinnagen.com' || h.startsWith('aryogen.')) return 'aryogen.ir';
  if (h.endsWith('.cinnagen.com') || h === 'cinnagen.com') return 'cinnagen.com';
  return undefined;
}

function resolveTenantEmailDomain(tenant?: TenantLike | null): string | undefined {
  const fromTenant =
    typeof tenant?.defaultDomain === 'string' ? tenant.defaultDomain.trim().toLowerCase() : '';
  if (!fromTenant || fromTenant.includes('/') || fromTenant.includes(':')) return undefined;

  // defaultDomain may be a mail realm (aryogen.ir) or an HTTP host (aryogen.cinnagen.com).
  if (fromTenant === 'aryogen.ir' || fromTenant === 'aryogen.com') return 'aryogen.ir';
  if (fromTenant === 'cinnagen.com') return 'cinnagen.com';
  const fromHost = resolveAvatarEmailDomainFromHostname(fromTenant);
  if (fromHost) return fromHost;
  // Other mail-style realms (not *.cinnagen.com app hosts).
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(fromTenant) && !fromTenant.endsWith('.cinnagen.com')) {
    return fromTenant;
  }
  return undefined;
}

/**
 * Photo identity for auth `/profiles/{identity}/photo`.
 * Keeps email domains so CinnaGen/Aryogen users with the same SAM do not collide.
 */
export function normalizeAvatarPhotoIdentity(
  username: string,
  tenant?: TenantLike | null,
): string | undefined {
  if (!username || typeof username !== 'string') return undefined;
  const raw = username.trim();
  if (!raw) return undefined;

  if (raw.includes('@')) {
    const lowered = raw.toLowerCase();
    return isSafeAvatarPhotoIdentity(lowered) ? lowered : undefined;
  }

  if (raw.includes('\\')) {
    const [domainPart, userPart] = raw.split('\\');
    const sam = (userPart || '').trim().toLowerCase();
    if (!sam || !AVATAR_SAM_PATTERN.test(sam)) return undefined;
    const netbios = (domainPart || '').trim().toLowerCase();
    const emailDomain = NETBIOS_TO_EMAIL_DOMAIN[netbios] || resolveTenantEmailDomain(tenant);
    return emailDomain ? `${sam}@${emailDomain}` : sam;
  }

  const sam = raw.toLowerCase();
  if (!AVATAR_SAM_PATTERN.test(sam)) return undefined;

  const emailDomain = resolveTenantEmailDomain(tenant);
  return emailDomain ? `${sam}@${emailDomain}` : sam;
}

/**
 * Qualify a photo identity using the incoming request host when the client only
 * had a bare SAM (common for org-chart UserName). No-op when already emailed.
 */
export function qualifyAvatarPhotoIdentityForHost(
  identity: string,
  hostname: string | null | undefined,
): string | undefined {
  const trimmed = identity.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (trimmed.includes('@')) {
    return isSafeAvatarPhotoIdentity(trimmed) ? trimmed : undefined;
  }
  if (!AVATAR_SAM_PATTERN.test(trimmed)) return undefined;
  const emailDomain = resolveAvatarEmailDomainFromHostname(hostname);
  return emailDomain ? `${trimmed}@${emailDomain}` : trimmed;
}

/**
 * Upstream photo URL template for server-side fetches.
 * Prefers explicit avatar envs, then derives from URL_AUTHENTICATION.
 */
export function resolveAvatarUrlTemplate(): string {
  const fromPublic = (process.env.NEXT_PUBLIC_URL_AVATAR || '').trim();
  if (fromPublic) return fromPublic;

  const fromPrivate = (process.env.URL_AVATAR || '').trim();
  if (fromPrivate) return fromPrivate;

  const auth = (process.env.URL_AUTHENTICATION || '').trim().replace(/\/$/, '');
  if (auth) return `${auth}/profiles/{username}/photo`;

  return PUBLIC_AVATAR_URL_TEMPLATE;
}

/**
 * Absolute upstream profile-photo URL (server / proxy use only).
 * Pass an already-qualified identity (email preferred) or a bare SAM + tenant/host.
 */
export function getUpstreamAvatarUrlFromUsername(
  username: string,
  tenant?: TenantLike | null,
): string | undefined {
  if (!username || typeof username !== 'string') return undefined;
  // Prefer preserving an already-safe identity (incl. email); else normalize with tenant.
  const lowered = username.trim().toLowerCase();
  const avatarKey = isSafeAvatarPhotoIdentity(lowered)
    ? lowered.includes('@')
      ? lowered
      : normalizeAvatarPhotoIdentity(lowered, tenant) || lowered
    : normalizeAvatarPhotoIdentity(username, tenant);
  if (!avatarKey || !isSafeAvatarPhotoIdentity(avatarKey)) return undefined;

  const template = resolveAvatarUrlTemplate();
  if (!template) return undefined;

  return template.replace(/\{username\}/gi, encodeURIComponent(avatarKey));
}

/**
 * Browser-safe avatar URL. Always same-origin proxy so client bundles do not
 * depend on NEXT_PUBLIC_URL_AVATAR being present at build time.
 * Preserves email so auth can distinguish CinnaGen vs Aryogen for shared SAMs.
 */
export function getAvatarUrlFromUsername(
  username: string,
  tenant?: TenantLike | null,
): string | undefined {
  if (!username || typeof username !== 'string') return undefined;
  const avatarKey = normalizeAvatarPhotoIdentity(username, tenant);
  if (!avatarKey || !isSafeAvatarPhotoIdentity(avatarKey)) return undefined;
  return `${PROFILE_PHOTO_PROXY_PREFIX}${encodeURIComponent(avatarKey)}`;
}

/** Extract photo identity (email preferred) from `/profiles/{id}/photo` paths. */
function extractProfilePhotoIdentity(pathname: string): string | undefined {
  const parts = pathname.split('/').filter(Boolean);
  for (let i = 0; i < parts.length - 2; i += 1) {
    if (parts[i] !== 'profiles' || parts[i + 2] !== 'photo') continue;
    const decoded = decodeURIComponent(parts[i + 1] || '')
      .trim()
      .toLowerCase();
    if (isSafeAvatarPhotoIdentity(decoded)) return decoded;
    const normalized = normalizeAvatarPhotoIdentity(decoded);
    if (normalized && isSafeAvatarPhotoIdentity(normalized)) return normalized;
  }
  return undefined;
}

/**
 * Browser image URLs for profile photos.
 * Rewrites absolute `/profiles/{user}/photo` hosts to the same-origin proxy
 * (avoids cross-site Set-Cookie / NotSameSite blocks).
 * Preserves email-qualified identities when present in the upstream path.
 */
export function toSameSiteAvatarSrc(src: string | null | undefined): string | undefined {
  if (!src || typeof src !== 'string') return undefined;
  const trimmed = src.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith(PROFILE_PHOTO_PROXY_PREFIX)) return trimmed;

  let incoming: URL;
  try {
    incoming = new URL(trimmed);
  } catch {
    return trimmed;
  }

  const identity = extractProfilePhotoIdentity(incoming.pathname);
  if (identity) {
    return `${PROFILE_PHOTO_PROXY_PREFIX}${encodeURIComponent(identity)}`;
  }

  return trimmed;
}

/** Resolve a view-as / welcome hero avatar without falling back to the actor. */
export function resolveSubjectAvatarUrl(
  subject: {
    avatar?: string | null;
    email?: string | null;
    username?: string | null;
  } | null | undefined,
  tenant?: TenantLike | null,
): string | undefined {
  if (!subject) return undefined;
  const direct =
    typeof subject.avatar === 'string' && subject.avatar.trim()
      ? subject.avatar.trim()
      : undefined;
  if (direct) return direct;
  const key =
    (typeof subject.email === 'string' && subject.email.trim()) ||
    (typeof subject.username === 'string' && subject.username.trim()) ||
    '';
  return key ? getAvatarUrlFromUsername(key, tenant) : undefined;
}
