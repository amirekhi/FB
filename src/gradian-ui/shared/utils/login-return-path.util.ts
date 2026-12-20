/**
 * Resolve the in-app path (+ search) to preserve as post-login returnUrl.
 * Prefer middleware-injected headers (original matched path) over nextUrl —
 * a rebuilt NextRequest behind some proxies can report pathname "/" incorrectly.
 */
export function resolveLoginReturnPath(input: {
  headerPathname?: string | null;
  headerSearch?: string | null;
  nextPathname: string;
  nextSearch?: string | null;
}): string {
  const fromHeader = input.headerPathname?.trim() ?? '';
  const pathname =
    fromHeader.startsWith('/') && !fromHeader.startsWith('//')
      ? fromHeader
      : input.nextPathname;

  const searchFromHeader = input.headerSearch?.trim() ?? '';
  const search = searchFromHeader || input.nextSearch || '';
  const safeSearch = !search ? '' : search.startsWith('?') ? search : `?${search}`;
  return `${pathname}${safeSearch}`;
}
