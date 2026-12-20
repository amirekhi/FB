/**
 * Whether Edge middleware should enforce login redirects.
 *
 * Important CI/Docker fact (see `ci/env-variables.yml`):
 * - `REQUIRE_LOGIN` is **runtime-only** → usually NOT inlined into the Edge bundle
 * - `NEXT_PUBLIC_DEMO_MODE` is a **build** arg → IS inlined into Edge
 *
 * Using DEMO_MODE here made production Edge skip login redirects whenever the
 * image was built with NEXT_PUBLIC_DEMO_MODE=true, while Node layout still had
 * REQUIRE_LOGIN=true at runtime → layout redirected with returnUrl="/" .
 *
 * Policy for Edge:
 * - Explicit NEXT_PUBLIC_REQUIRE_LOGIN / REQUIRE_LOGIN win when present
 * - Otherwise default to **require login**
 * - Never disable login based on DEMO_MODE
 */
export function edgeRequiresLogin(): boolean {
  const publicRequire = process.env.NEXT_PUBLIC_REQUIRE_LOGIN?.trim().toLowerCase();
  if (
    publicRequire === 'true' ||
    publicRequire === '1' ||
    publicRequire === 'yes'
  ) {
    return true;
  }
  if (
    publicRequire === 'false' ||
    publicRequire === '0' ||
    publicRequire === 'no'
  ) {
    return false;
  }

  const requireLogin = process.env.REQUIRE_LOGIN?.trim().toLowerCase();
  if (
    requireLogin === 'true' ||
    requireLogin === '1' ||
    requireLogin === 'yes'
  ) {
    return true;
  }
  if (
    requireLogin === 'false' ||
    requireLogin === '0' ||
    requireLogin === 'no'
  ) {
    return false;
  }

  return true;
}
