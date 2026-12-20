import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '../../../../components/ui/avatar';

/** Zero-width non-joiner — Persian نیم‌فاصله; also keeps Latin initials from reading as one glyph cluster. */
export const AVATAR_INITIALS_SEMI_SPACE = '\u200C';

/**
 * Insert a semi-space (ZWNJ) between every initial letter.
 * Applies for both RTL and LTR so Persian letters do not cursive-join and Latin stays evenly spaced.
 */
export function formatAvatarInitialsSemiSpace(initials: string): string {
  const chars = Array.from(initials.normalize('NFC')).filter(
    (ch) =>
      ch !== AVATAR_INITIALS_SEMI_SPACE &&
      ch !== '\u200B' &&
      ch !== '\u2009' &&
      !/\s/u.test(ch),
  );
  if (chars.length <= 1) return chars.join('') || initials.trim();
  return chars.join(AVATAR_INITIALS_SEMI_SPACE);
}

/**
 * Get initials from a name string (or value that will be coerced to string).
 * Safe for translation arrays/objects: only strings get trimmed/split; otherwise returns 'A'.
 * Maximum 3 characters: first two words + last word if more than 2 words.
 * Always inserts ZWNJ (semi-space) between initials (RTL and LTR).
 * Examples:
 * - "Git Sync Environment Variables" -> "G‌S‌V"
 * - "John Doe" -> "J‌D"
 * - "موج" -> "م‌و"
 * - "Single" -> "S‌I"
 */
export const getInitials = (name: unknown, _lang?: string): string => {
  const str = typeof name === 'string' ? name : '';
  if (!str) return 'A';

  const words = str.trim().split(/\s+/).filter((word) => word.length > 0);

  if (words.length === 0) return 'A';

  let result: string;
  if (words.length === 1) {
    result = Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  } else if (words.length === 2) {
    const a = Array.from(words[0])[0] ?? '';
    const b = Array.from(words[1])[0] ?? '';
    result = (a + b).toUpperCase();
  } else {
    const a = Array.from(words[0])[0] ?? '';
    const b = Array.from(words[1])[0] ?? '';
    const c = Array.from(words[words.length - 1])[0] ?? '';
    result = (a + b + c).toUpperCase();
  }
  return formatAvatarInitialsSemiSpace(result);
};

interface GetAvatarContentProps {
  metadata: any;
  formSchema: any;
  data: any;
  getInitials: (name: string) => string;
}

/**
 * Get avatar content using role-based resolution
 */
export const getAvatarContent = ({
  metadata,
  formSchema,
  data,
  getInitials: getInitialsFn,
}: GetAvatarContentProps): React.ReactNode | null => {
  if (!metadata.avatar || !formSchema) return null;

  // Find field with role='avatar' or 'title' for fallback
  let avatarField: any;
  let fallbackField: any;

  if (formSchema.fields) {
    for (const field of formSchema.fields) {
      if (field.role === 'avatar' && data[field.name]) {
        avatarField = data[field.name];
      }
      if (field.role === 'title' && data[field.name]) {
        fallbackField = data[field.name];
      }
    }
  }

  const initials = getInitialsFn(avatarField || fallbackField || 'A');

  return (
    <Avatar className="h-12 w-12">
      {metadata.avatar.imagePath && avatarField ? (
        <img
          src={`${metadata.avatar.imagePath}/${avatarField.toLowerCase().replace(/\s+/g, '-')}.jpg`}
          alt={avatarField || 'Avatar'}
          className="h-12 w-12 rounded-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <AvatarFallback className="h-12 w-12 rounded-full bg-slate-300 flex items-center justify-center text-sm font-medium text-slate-700">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
};
