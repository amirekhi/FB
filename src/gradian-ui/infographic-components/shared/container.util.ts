/**
 * Infographic roots establish a size container so layout uses `@sm` / `@md` /
 * `@lg` (container queries) instead of viewport `sm:` / `md:` / `lg:`.
 * Required when embeds sit in narrow gallery cards or markdown columns.
 */
export const INFOGRAPHIC_ROOT_CLASS = '@container w-full min-w-0';
