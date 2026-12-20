import { removeAllMenuItemsDataRowsFromCache } from '@/gradian-ui/indexdb-manager/data-record-cache';

/** Legacy localStorage key; removed on logout for older clients. Menu data lives in IndexedDB `enc:data:menu-items*`. */
export const MENU_ITEMS_STORAGE_KEY = 'menu-items-store';

/**
 * Clear IndexedDB `enc:data:menu-items*` rows and notify the sidebar to refetch.
 * Safe during logout / tenant change / cache clear.
 */
export async function clearMenuItemsCache(): Promise<void> {
  try {
    await removeAllMenuItemsDataRowsFromCache();
  } catch (error) {
    console.warn('[menu-items] Failed to clear IndexedDB menu-items cache:', error);
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('menu-items-cleared'));
    } catch (error) {
      console.warn('[menu-items] Failed to dispatch menu-items-cleared event:', error);
    }
  }
}
