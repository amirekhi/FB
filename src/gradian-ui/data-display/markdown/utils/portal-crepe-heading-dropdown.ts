/**
 * Crepe top-bar heading picker renders inline (not portaled), so form
 * ScrollAreas / overflow-hidden shells clip it. Move the open dropdown to
 * document.body and pin it under the trigger with position:fixed.
 */

const PORTAL_ATTR = 'data-gradian-heading-dropdown-portal';

const CREPE_VAR_NAMES = [
  '--crepe-color-surface',
  '--crepe-color-on-surface',
  '--crepe-color-hover',
  '--crepe-color-primary',
  '--crepe-color-outline',
  '--crepe-font-default',
  '--crepe-shadow-2',
] as const;

function copyCrepeVars(from: Element, to: HTMLElement) {
  const styles = getComputedStyle(from);
  for (const name of CREPE_VAR_NAMES) {
    const value = styles.getPropertyValue(name).trim();
    if (value) {
      to.style.setProperty(name, value);
    }
  }
}

function placeDropdown(dropdown: HTMLElement, anchor: HTMLElement, root: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  const menuWidth = dropdown.offsetWidth || 112;
  const isRtl = root.getAttribute('dir') === 'rtl';
  let left = isRtl ? rect.right - menuWidth : rect.left;
  left = Math.max(8, Math.min(left, window.innerWidth - menuWidth - 8));
  dropdown.style.top = `${Math.round(rect.bottom + 4)}px`;
  dropdown.style.left = `${Math.round(left)}px`;
}

/**
 * Observe `root` for Crepe heading dropdown mounts and portal them to body.
 * Returns a disposer for editor teardown.
 */
export function installCrepeHeadingDropdownPortal(root: HTMLElement): () => void {
  let portaled: HTMLElement | null = null;
  let anchor: HTMLElement | null = null;
  let raf = 0;

  const reposition = () => {
    if (!portaled?.isConnected || !anchor?.isConnected) return;
    placeDropdown(portaled, anchor, root);
  };

  const sync = () => {
    const local = root.querySelector(
      '.milkdown-top-bar .top-bar-heading-dropdown',
    ) as HTMLElement | null;

    if (local) {
      const nextAnchor =
        (local
          .closest('.top-bar-heading-selector')
          ?.querySelector('.top-bar-heading-button') as HTMLElement | null) ?? null;
      if (!nextAnchor) return;

      const milkdown = root.querySelector('.milkdown') ?? root;
      copyCrepeVars(milkdown, local);
      local.setAttribute(PORTAL_ATTR, 'true');
      document.body.appendChild(local);
      portaled = local;
      anchor = nextAnchor;
      // Width is measurable after attach.
      placeDropdown(local, nextAnchor, root);
      return;
    }

    if (portaled && !portaled.isConnected) {
      portaled = null;
      anchor = null;
    }
  };

  const scheduleSync = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(sync);
  };

  const observer = new MutationObserver(scheduleSync);
  observer.observe(root, { childList: true, subtree: true });

  const onScrollOrResize = () => reposition();
  window.addEventListener('scroll', onScrollOrResize, true);
  window.addEventListener('resize', onScrollOrResize);

  scheduleSync();

  return () => {
    observer.disconnect();
    cancelAnimationFrame(raf);
    window.removeEventListener('scroll', onScrollOrResize, true);
    window.removeEventListener('resize', onScrollOrResize);
    if (portaled?.isConnected && portaled.getAttribute(PORTAL_ATTR) === 'true') {
      portaled.remove();
    }
    portaled = null;
    anchor = null;
  };
}
