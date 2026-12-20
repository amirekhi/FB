/**
 * Resolve AI-generated image URLs for ImageViewer / chat / builder.
 *
 * New images are stored on gradian-ai public static, but the browser loads them
 * via same-origin proxy so production CSP (`img-src 'self' …`) allows them:
 *   /api/ai/public/images/ai-generated/Gradian_AI_Image_{ulid}.ext
 *
 * Legacy app-local files still use /api/images/{Gradian_Image_*}.
 */

/** Same-origin BFF path that proxies gradian-ai `/images/ai-generated/*`. */
export const AI_GENERATED_IMAGE_PROXY_PREFIX =
  '/api/ai/public/images/ai-generated/';

const AI_IMAGE_NAME_RE = /Gradian_AI_Image_|Gradian_Image_/;
const AI_GENERATED_PATH_RE =
  /\/images\/ai-generated\/(Gradian_AI_Image_[A-Za-z0-9]+(?:\.(?:png|jpe?g|gif|webp))?)/i;

function withPngExtension(filename: string): string {
  if (/\.(png|jpg|jpeg|gif|webp)$/i.test(filename)) return filename;
  return `${filename}.png`;
}

/**
 * Normalize and rewrite AI image URLs for client rendering.
 */
export function resolveAiGeneratedImageUrl(
  url: string,
  _gradianAiBaseUrl?: string | null
): string {
  if (!url) return url;

  let next = url.trim();

  if (AI_IMAGE_NAME_RE.test(next) && !/\.(png|jpg|jpeg|gif|webp)$/i.test(next)) {
    next = `${next}.png`;
  }

  // Already proxied (or legacy API serve).
  if (
    next.startsWith(AI_GENERATED_IMAGE_PROXY_PREFIX) ||
    next.startsWith('/api/images/')
  ) {
    return next;
  }

  // Absolute or relative gradian-ai public path → same-origin proxy.
  const pathMatch = next.match(AI_GENERATED_PATH_RE);
  if (pathMatch?.[1]) {
    const filename = withPngExtension(pathMatch[1]);
    if (filename.startsWith('Gradian_AI_Image_')) {
      return `${AI_GENERATED_IMAGE_PROXY_PREFIX}${filename}`;
    }
    if (filename.startsWith('Gradian_Image_')) {
      return `/api/images/${filename}`;
    }
  }

  if (next.startsWith('/images/ai-generated/')) {
    const filename = withPngExtension(next.replace('/images/ai-generated/', ''));
    if (filename.startsWith('Gradian_AI_Image_')) {
      return `${AI_GENERATED_IMAGE_PROXY_PREFIX}${filename}`;
    }
    return `/api/images/${filename}`;
  }

  return next;
}
