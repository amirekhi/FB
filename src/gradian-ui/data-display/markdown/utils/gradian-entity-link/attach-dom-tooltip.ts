/**
 * Lightweight floating tooltip for plain DOM (e.g. Milkdown node views).
 * Mirrors `@/components/ui/tooltip` look — no native `title` attribute.
 */

const TOOLTIP_CLASS = 'gradian-entity-link-chip-tooltip';
const SHOW_DELAY_MS = 300;

export type DomTooltipHandle = {
  updateText: (text: string) => void;
  destroy: () => void;
};

export function attachDomTooltip(
  target: HTMLElement,
  getText: () => string,
): DomTooltipHandle {
  let tip: HTMLDivElement | null = null;
  let showTimer: ReturnType<typeof setTimeout> | null = null;
  let currentText = getText();

  const clearShowTimer = () => {
    if (showTimer != null) {
      clearTimeout(showTimer);
      showTimer = null;
    }
  };

  const hide = () => {
    clearShowTimer();
    tip?.remove();
    tip = null;
  };

  const position = () => {
    if (!tip) return;
    const rect = target.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const left = Math.min(
      Math.max(8, rect.left + rect.width / 2 - tipRect.width / 2),
      window.innerWidth - tipRect.width - 8,
    );
    const top = Math.max(8, rect.top - tipRect.height - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  const show = () => {
    const text = (getText() || currentText || '').trim();
    if (!text) return;
    currentText = text;
    hide();
    tip = document.createElement('div');
    tip.className = TOOLTIP_CLASS;
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    document.body.appendChild(tip);
    position();
  };

  const scheduleShow = () => {
    clearShowTimer();
    showTimer = setTimeout(show, SHOW_DELAY_MS);
  };

  const onScrollOrResize = () => {
    if (tip) position();
  };

  target.addEventListener('mouseenter', scheduleShow);
  target.addEventListener('mouseleave', hide);
  target.addEventListener('focus', scheduleShow);
  target.addEventListener('blur', hide);
  window.addEventListener('scroll', onScrollOrResize, true);
  window.addEventListener('resize', onScrollOrResize);

  return {
    updateText(text: string) {
      currentText = text;
      if (tip) {
        tip.textContent = text;
        position();
      }
    },
    destroy() {
      hide();
      target.removeEventListener('mouseenter', scheduleShow);
      target.removeEventListener('mouseleave', hide);
      target.removeEventListener('focus', scheduleShow);
      target.removeEventListener('blur', hide);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    },
  };
}
