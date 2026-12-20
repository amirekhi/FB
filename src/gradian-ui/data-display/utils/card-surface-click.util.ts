/**
 * Shared guards for card / list / hierarchy surfaces that open a dialog on click.
 * Prevents action buttons, expanders, and small pointer drags from triggering onView.
 */

export const CARD_SURFACE_CLICK_IGNORE_SELECTOR = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'label',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[data-action-button]',
  '[data-stop-card-click="true"]',
  '[data-tooltip-trigger]',
  '[data-avatar-user]',
  '[data-radix-collection-item]',
].join(', ');

/** Ignore card open when the pointer moved more than this during press (px). */
export const CARD_SURFACE_CLICK_MOVE_THRESHOLD_PX = 6;

export function shouldIgnoreCardSurfaceClick(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(CARD_SURFACE_CLICK_IGNORE_SELECTOR));
}

export type CardSurfacePointerOrigin = { x: number; y: number };

export function cardSurfacePointerOriginFromEvent(
  event: Pick<PointerEvent | MouseEvent, 'clientX' | 'clientY'>,
): CardSurfacePointerOrigin {
  return { x: event.clientX, y: event.clientY };
}

export function cardSurfaceClickExceededMoveThreshold(
  origin: CardSurfacePointerOrigin | null | undefined,
  event: Pick<MouseEvent, 'clientX' | 'clientY'>,
  thresholdPx: number = CARD_SURFACE_CLICK_MOVE_THRESHOLD_PX,
): boolean {
  if (!origin) return false;
  const dx = event.clientX - origin.x;
  const dy = event.clientY - origin.y;
  return dx * dx + dy * dy > thresholdPx * thresholdPx;
}
