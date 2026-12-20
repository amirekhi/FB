import { findFormScrollContainer, scrollElementIntoFormView } from './form-scroll-container';
import { scrollFormToTop } from './scroll-form-to-top';

export const FORM_EXPAND_FOR_FIELD_ERRORS_EVENT = 'form-expand-for-field-errors';

export interface ScrollToFirstFormErrorOptions {
  /** Delay before scrolling (allows expand animations). Default 150ms */
  delay?: number;
  /** Optional scroll container selector */
  scrollContainerSelector?: string;
  /** CSS classes to briefly highlight the target field */
  highlightClasses?: string[];
  /** How long to keep highlight classes (ms). Default 2000 */
  highlightDuration?: number;
}

function collectErrorKeys(errors: Record<string, string | undefined | null | false>): string[] {
  return Object.entries(errors)
    .filter(([, message]) => Boolean(message))
    .map(([fieldName]) => fieldName);
}

function findFirstErrorTarget(errorKeys: string[]): HTMLElement | null {
  if (typeof document === 'undefined' || errorKeys.length === 0) return null;

  const errorKeySet = new Set(errorKeys);

  const markedFields = document.querySelectorAll('[data-form-field]');
  for (const node of markedFields) {
    const fieldName = node.getAttribute('data-form-field');
    if (fieldName && errorKeySet.has(fieldName)) {
      return node as HTMLElement;
    }
  }

  for (const key of errorKeys) {
    const sectionEl = document.querySelector(`[data-form-section="${CSS.escape(key)}"]`);
    if (sectionEl) return sectionEl as HTMLElement;
  }

  for (const key of errorKeys) {
    const nestedMatch = key.match(/^.+\[\d+\]\.(.+)$/);
    const simpleId = nestedMatch?.[1] ?? key;
    const byId = document.getElementById(simpleId);
    if (byId) return byId;
  }

  return null;
}

function applyHighlight(
  element: HTMLElement,
  highlightClasses: string[],
  highlightDuration: number
): void {
  if (highlightClasses.length === 0) return;
  element.classList.add(...highlightClasses);
  window.setTimeout(() => {
    element.classList.remove(...highlightClasses);
  }, highlightDuration);
}

/**
 * Expands collapsed sections/items, then scrolls the first validation error into view.
 */
export function scrollToFirstFormError(
  errors: Record<string, string | undefined | null | false>,
  options: ScrollToFirstFormErrorOptions = {}
): void {
  if (typeof window === 'undefined') return;

  const errorKeys = collectErrorKeys(errors);
  if (errorKeys.length === 0) return;

  const {
    delay = 150,
    scrollContainerSelector,
    highlightClasses = ['ring-2', 'ring-red-500/60', 'ring-offset-2', 'rounded-lg'],
    highlightDuration = 2000,
  } = options;

  window.dispatchEvent(
    new CustomEvent(FORM_EXPAND_FOR_FIELD_ERRORS_EVENT, {
      detail: { errorKeys },
    })
  );

  window.setTimeout(() => {
    const target = findFirstErrorTarget(errorKeys);
    if (!target) {
      scrollFormToTop(scrollContainerSelector);
      return;
    }

    scrollElementIntoFormView(target, { scrollContainerSelector });
    applyHighlight(target, highlightClasses, highlightDuration);

    const focusable = target.querySelector<HTMLElement>(
      'input:not([type="hidden"]), textarea, select, button[role="combobox"], [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus({ preventScroll: true });
  }, delay);
}

export { findFormScrollContainer };
