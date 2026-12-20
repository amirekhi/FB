/** Set on `document.body` while a presentation is in fullscreen / maximized mode. */
export const PRESENTATION_FULLSCREEN_ATTR = 'data-presentation-fullscreen';

export function setPresentationFullscreenActive(active: boolean): void {
  if (typeof document === 'undefined') return;
  if (active) {
    document.body.setAttribute(PRESENTATION_FULLSCREEN_ATTR, 'true');
  } else {
    document.body.removeAttribute(PRESENTATION_FULLSCREEN_ATTR);
  }
}

export function isPresentationFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  return document.body.getAttribute(PRESENTATION_FULLSCREEN_ATTR) === 'true';
}
