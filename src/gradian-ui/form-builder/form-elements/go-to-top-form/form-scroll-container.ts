/**
 * Resolves the scroll container for forms (dialog viewport, modal body, or page).
 * Prefer modal/dialog scrollports — never assume window while a dialog is open.
 */

function isVerticallyScrollable(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  const canScroll =
    overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
  return canScroll && el.scrollHeight > el.clientHeight + 1;
}

export function findFormScrollContainer(selector?: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;

  if (selector) {
    const matched = document.querySelector(selector) as HTMLElement | null;
    if (matched) {
      if (matched.matches('[data-radix-scroll-area-viewport]')) return matched;
      const viewport = matched.querySelector(
        '[data-radix-scroll-area-viewport]',
      ) as HTMLElement | null;
      if (viewport) return viewport;
      return matched;
    }
  }

  // FormDialog ScrollArea
  const formDialogScroll = document.querySelector(
    '[data-scroll-container="form-dialog-scroll"]',
  ) as HTMLElement | null;
  if (formDialogScroll) {
    const viewport = formDialogScroll.querySelector(
      '[data-radix-scroll-area-viewport]',
    ) as HTMLElement | null;
    if (viewport) return viewport;
  }

  // FormModal / Modal body (overflow-y-auto)
  const formModalBody = document.querySelector(
    '[data-scroll-container="form-modal-body"]',
  ) as HTMLElement | null;
  if (formModalBody && isVerticallyScrollable(formModalBody)) {
    return formModalBody;
  }
  if (formModalBody) {
    // Body marked but content still short — still bind so progress stays 0, not window.
    return formModalBody;
  }

  const formDialogForm = document.getElementById('form-dialog-form');
  if (formDialogForm) {
    const scrollArea =
      formDialogForm.closest('[data-scroll-container="form-dialog-scroll"]') ||
      formDialogForm.closest('[data-radix-scroll-area-root]');
    if (scrollArea) {
      const viewport = scrollArea.querySelector(
        '[data-radix-scroll-area-viewport]',
      ) as HTMLElement | null;
      if (viewport) return viewport;
    }
  }

  const openDialog = document.querySelector(
    '[role="dialog"][data-state="open"], [role="dialog"]',
  ) as HTMLElement | null;
  if (openDialog) {
    const dialogViewport = openDialog.querySelector(
      '[data-radix-scroll-area-viewport]',
    ) as HTMLElement | null;
    if (dialogViewport) return dialogViewport;

    // Walk for the first overflow-y scrollport inside the open dialog.
    const candidates = openDialog.querySelectorAll<HTMLElement>('*');
    for (const el of candidates) {
      if (isVerticallyScrollable(el)) return el;
    }
    if (isVerticallyScrollable(openDialog)) return openDialog;
  }

  const formElement =
    document.getElementById('form-dialog-form') || document.querySelector('form');
  if (formElement) {
    let parent = formElement.parentElement;
    let depth = 0;
    while (parent && depth < 12) {
      if (isVerticallyScrollable(parent)) return parent;
      parent = parent.parentElement;
      depth++;
    }
  }

  return null;
}

export function scrollElementIntoFormView(
  element: HTMLElement,
  options?: {
    scrollContainerSelector?: string;
    behavior?: ScrollBehavior;
    offset?: number;
  },
): void {
  const { scrollContainerSelector, behavior = 'smooth', offset = 24 } = options ?? {};
  const container = findFormScrollContainer(scrollContainerSelector);

  if (container) {
    const containerRect = container.getBoundingClientRect();
    const elementRect = element.getBoundingClientRect();
    const nextTop = elementRect.top - containerRect.top + container.scrollTop - offset;
    container.scrollTo({ top: Math.max(0, nextTop), behavior });
    return;
  }

  element.scrollIntoView({ behavior, block: 'center', inline: 'nearest' });
}
