/**
 * How many leading (or trailing) items fit in `available` width, reserving
 * space for a "+N" chip whenever at least one item is hidden.
 */
export function countVisibleOverflowItems(
  itemWidths: number[],
  available: number,
  gap: number,
  moreWidth: number,
  fromEnd = false,
): number {
  const count = itemWidths.length;
  if (count === 0) return 0;
  if (available <= 0) return 0;

  const ordered = fromEnd ? [...itemWidths].reverse() : itemWidths;
  const total =
    ordered.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, count - 1);
  if (total <= available + 0.5) return count;

  let used = 0;
  let visible = 0;
  for (let i = 0; i < ordered.length; i += 1) {
    const width = ordered[i];
    const next = visible === 0 ? width : used + gap + width;
    const hiddenAfterThis = count - (i + 1);
    const extra = hiddenAfterThis > 0 ? gap + moreWidth : 0;
    if (next + extra <= available + 0.5) {
      used = next;
      visible += 1;
    } else {
      break;
    }
  }
  return visible === 0 ? 1 : visible;
}
