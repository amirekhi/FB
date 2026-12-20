/**
 * Crepe image-block serializes scale into `alt` as a numeric ratio (e.g. "0.50")
 * and caption into `title`. Plain markdown images keep a real alt string.
 */

export type CrepeImageMeta = {
  /** Display scale relative to fitted size (1 = natural fit). */
  ratio: number;
  /** Accessible alt text (never the raw ratio string). */
  altText: string;
  /** Caption from markdown title / Crepe caption field. */
  titleText: string;
  /** True when alt was a Crepe ratio, not a human alt string. */
  altIsRatio: boolean;
};

const RATIO_ALT_RE = /^\d+(\.\d+)?$/;

export function parseCrepeImageMeta(
  alt?: string | null,
  title?: string | null,
): CrepeImageMeta {
  const altStr = typeof alt === 'string' ? alt.trim() : '';
  const titleStr = typeof title === 'string' ? title.trim() : '';
  const altIsRatio = altStr.length > 0 && RATIO_ALT_RE.test(altStr);
  const parsed = altIsRatio ? Number(altStr) : NaN;
  const ratio =
    altIsRatio && Number.isFinite(parsed) && parsed > 0
      ? Math.min(Math.max(parsed, 0.05), 3)
      : 1;

  return {
    ratio,
    altText: altIsRatio ? titleStr : altStr,
    titleText: titleStr,
    altIsRatio,
  };
}
