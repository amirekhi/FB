export type PersonaGender = 'male' | 'female';

const MALE_AVATAR_MIN = 1;
const MALE_AVATAR_MAX = 50;
const FEMALE_AVATAR_MIN = 51;
const FEMALE_AVATAR_MAX = 100;

/** Parse `male` / `female` (and common aliases) from YAML / JSON. */
export function parsePersonaGender(raw: unknown): PersonaGender | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim().toLowerCase();
  if (
    v === 'male' ||
    v === 'm' ||
    v === 'man' ||
    v === 'men' ||
    v === 'آقا' ||
    v === 'مرد'
  ) {
    return 'male';
  }
  if (
    v === 'female' ||
    v === 'f' ||
    v === 'woman' ||
    v === 'women' ||
    v === 'خانم' ||
    v === 'زن'
  ) {
    return 'female';
  }
  return undefined;
}

export function formatPersonaGenderLabel(
  gender: PersonaGender | undefined,
  locale: 'en' | 'fa' = 'en',
): string | undefined {
  if (!gender) return undefined;
  if (locale === 'fa') return gender === 'male' ? 'مرد' : 'زن';
  return gender === 'male' ? 'Male' : 'Female';
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Pick a stable avatar index in the gender band (male 1–50, female 51–100). */
export function personaAvatarIndexForGender(
  gender: PersonaGender,
  seed = 'persona',
): number {
  const h = hashSeed(seed);
  if (gender === 'male') {
    return MALE_AVATAR_MIN + (h % (MALE_AVATAR_MAX - MALE_AVATAR_MIN + 1));
  }
  return FEMALE_AVATAR_MIN + (h % (FEMALE_AVATAR_MAX - FEMALE_AVATAR_MIN + 1));
}

export function parsePersonaAvatarIndex(avatarUrl: string | undefined): number | null {
  if (!avatarUrl) return null;
  const match = avatarUrl.trim().match(/(?:^|\/)avatar\/(\d+)\.(?:png|jpe?g|webp|svg)(?:\?.*)?$/i);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n >= 1 && n <= 100 ? n : null;
}

export function isPersonaAvatarInGenderRange(
  index: number,
  gender: PersonaGender,
): boolean {
  if (gender === 'male') return index >= MALE_AVATAR_MIN && index <= MALE_AVATAR_MAX;
  return index >= FEMALE_AVATAR_MIN && index <= FEMALE_AVATAR_MAX;
}

/**
 * Resolve `/avatar/{n}.png` from gender.
 * - male → 1–50, female → 51–100
 * - Keeps an explicit avatarUrl when it already sits in the gender band
 * - Otherwise picks a stable index from `seed` (id / name)
 */
export function resolvePersonaAvatarUrl(options: {
  gender?: PersonaGender;
  avatarUrl?: string;
  seed?: string;
}): string | undefined {
  const { gender, avatarUrl, seed = 'persona' } = options;
  const existing = parsePersonaAvatarIndex(avatarUrl);

  if (gender) {
    if (existing != null && isPersonaAvatarInGenderRange(existing, gender)) {
      return `/avatar/${existing}.png`;
    }
    return `/avatar/${personaAvatarIndexForGender(gender, seed)}.png`;
  }

  if (existing != null) return `/avatar/${existing}.png`;
  return avatarUrl?.trim() || undefined;
}
