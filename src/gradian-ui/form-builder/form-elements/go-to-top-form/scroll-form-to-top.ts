import { findFormScrollContainer } from './form-scroll-container';

/**
 * Finds the form's scroll container (dialog viewport or form scroll area)
 * and scrolls it to top. Same logic as GoToTopForm - scrolls within the
 * form container, not the window, to avoid moving modal layout.
 */
export function scrollFormToTop(selector?: string): void {
  if (typeof document === 'undefined') return;

  const container = findFormScrollContainer(selector);
  if (container) {
    container.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
