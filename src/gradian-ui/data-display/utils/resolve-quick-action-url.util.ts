import { withCloseOnSaveQuery } from '@/domains/eqms/utils/close-opened-tab.util';
import type { FormSchema, QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { replaceDynamicContext } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';

/** Resolved URL for `goToUrl` / `openUrl` after template and reference-id expansion. */
export function resolveGoOrOpenUrlTarget(
  action: QuickAction,
  schema: FormSchema | null | undefined,
  rowData: Record<string, unknown> | null | undefined,
): string | null {
  if ((action.action !== 'goToUrl' && action.action !== 'openUrl') || !action.targetUrl) {
    return null;
  }
  let url = replaceDynamicContext(action.targetUrl, {
    formSchema: schema as FormSchema,
    formData: rowData,
    referenceData: rowData,
  });
  if (action.passItemAsReference && rowData && (rowData as { id?: unknown }).id) {
    const id = String((rowData as { id: unknown }).id);
    url = `${url}${url.endsWith('/') ? '' : '/'}${id}`;
  }
  return url;
}

export function isUrlQuickAction(action: QuickAction | null | undefined): boolean {
  return action?.action === 'goToUrl' || action?.action === 'openUrl';
}

/**
 * Navigate to an already-resolved URL. New-tab opens must stay in the user-gesture stack;
 * a blocked popup falls back to `routerPush`.
 */
export function navigateToResolvedUrl(
  url: string,
  options: {
    openNewTab: boolean;
    routerPush?: (url: string) => void;
    /** When opening a new tab, mark the URL so the page can close itself after save. */
    markCloseOnSave?: boolean;
  },
): void {
  const targetUrl =
    options.openNewTab && options.markCloseOnSave === true
      ? withCloseOnSaveQuery(url)
      : url;

  if (options.openNewTab) {
    const opened =
      typeof globalThis.open === 'function'
        ? globalThis.open(targetUrl, '_blank', 'noopener,noreferrer')
        : null;
    if (!opened && options.routerPush) {
      options.routerPush(targetUrl);
    }
    return;
  }

  if (options.routerPush) {
    options.routerPush(targetUrl);
    return;
  }

  if (typeof globalThis.location?.assign === 'function') {
    globalThis.location.assign(targetUrl);
  }
}

/**
 * Run goToUrl/openUrl immediately (must stay in the user-gesture stack for window.open).
 * Returns true when the action was a URL navigation and was handled.
 */
export function executeUrlQuickAction(
  action: QuickAction,
  schema: FormSchema | null | undefined,
  rowData: Record<string, unknown> | null | undefined,
  options?: {
    routerPush?: (url: string) => void;
    /** When true with goToUrl, always open a new tab (repeating-section Add). */
    forceNewTab?: boolean;
    /** Mark the opened URL with closeOnSave=1 (related-table workspace pages). */
    markCloseOnSave?: boolean;
  },
): boolean {
  const url = resolveGoOrOpenUrlTarget(action, schema, rowData);
  if (!url) return false;

  const openNewTab =
    action.action === 'openUrl' ||
    options?.forceNewTab === true ||
    (action.action === 'goToUrl' && action.openInNewTab === true);

  navigateToResolvedUrl(url, {
    openNewTab,
    routerPush: options?.routerPush,
    // Repeating-section Add (`forceNewTab`) and explicit callers mark close-after-save.
    markCloseOnSave:
      options?.markCloseOnSave === true || options?.forceNewTab === true,
  });
  return true;
}
