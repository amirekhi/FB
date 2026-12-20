/**
 * Marks pannable/zoomable regions inside presentation slides (maps, charts, diagrams, …).
 * The presentation carousel uses this to avoid treating drags as slide navigation.
 */
export const PRESENTATION_INTERACTIVE_VIEWPORT_ATTR = 'data-presentation-diagram-viewport';

export const PRESENTATION_INTERACTIVE_VIEWPORT_SELECTOR = `[${PRESENTATION_INTERACTIVE_VIEWPORT_ATTR}]`;

export function isPresentationInteractiveTarget(target: EventTarget | null): boolean {
  const el = target as Element | null;
  return Boolean(el?.closest(PRESENTATION_INTERACTIVE_VIEWPORT_SELECTOR));
}

/** Embla `watchDrag` — return false to block slide drag from starting. */
export function allowPresentationCarouselDrag(target: EventTarget | null): boolean {
  return !isPresentationInteractiveTarget(target);
}
