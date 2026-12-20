// Sidebar Utilities

import {
  Inbox,
  BarChart3,
  Home,
  CalendarDays,
  Wrench,
  Sparkles,
  Blocks,
  BotMessageSquare,
  ClipboardList,
  type LucideIcon,
} from 'lucide-react';
import { NavigationItem } from '../types';
import { AD_MODE } from '@/gradian-ui/shared/configs/env-config';
import { SYSTEM_ADMIN_ROUTES } from '@/gradian-ui/shared/configs/auth-config';
import { isSystemAdminRoute } from '@/gradian-ui/shared/utils/access-control';
import { getIconComponent, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { schemaMatchesAppsSearchQuery } from '@/gradian-ui/schema-manager/utils/schema-utils';

export * from './sidebar-theme';

/**
 * Hide catalog menu links that target System Admin–only routes when the viewer is not elevated.
 * Hardcoded Builder / Dev tools nav already gates on `canAccessSystemAdminRoute`; menu-items must match.
 */
export function filterSystemAdminMenuNavigationItems(
  items: NavigationItem[],
  isSystemAdmin: boolean,
): NavigationItem[] {
  if (isSystemAdmin || !Array.isArray(items) || items.length === 0) return items;
  return items.filter((item) => {
    const href = typeof item.href === 'string' ? item.href : '';
    if (!href || href === '/') return true;
    return !isSystemAdminRoute(href, SYSTEM_ADMIN_ROUTES);
  });
}
/**
 * Fallback home menu item to show when no menu items are available
 */
export const FALLBACK_HOME_MENU_ITEM: NavigationItem = {
  id: 'home-menu-item',
  name: 'Home',
  href: '/',
  icon: Home,
};

/** Task inbox — shown in sidebar directly under Home. */
export const TASK_INBOX_NAV_ITEM: NavigationItem = {
  id: 'task-inbox-nav-item',
  name: 'Task inbox',
  href: '/task-inbox',
  icon: Inbox,
};

/** Developer tools hub — system administrators only (rendered in sidebar after Task inbox). */
export const DEV_TOOLS_NAV_ITEM: NavigationItem = {
  id: 'dev-tools-nav-item',
  name: 'Dev tools',
  href: '/dev-tools',
  icon: Wrench,
  requiresSystemAdmin: true,
};

/** Platform builder hub — system administrators only (after Dev tools). */
export const BUILDER_NAV_ITEM: NavigationItem = {
  id: 'builder-nav-item',
  name: 'Builder',
  href: '/builder',
  icon: Blocks,
  requiresSystemAdmin: true,
};

/** Mega calendar — mobile footer bar + navigation. */
export const CALENDAR_NAV_ITEM: NavigationItem = {
  id: 'calendar-nav-item',
  name: 'Calendar',
  href: '/calendar',
  icon: CalendarDays,
};

/** Workorder planner — Asset Management planning surface. */
export const WORKORDER_PLANNER_NAV_ITEM: NavigationItem = {
  id: 'workorder-planner-nav-item',
  name: 'Workorder planner',
  href: '/workorder-planner',
  icon: ClipboardList,
};

/** Dashboards browser — tenant feature `ANALYTICS` (after AI Builder). */
export const DASHBOARDS_NAV_ITEM: NavigationItem = {
  id: 'dashboards-nav-item',
  name: 'Dashboards',
  href: '/dashboards',
  icon: BarChart3,
};

/** Chat — tenant feature `CHAT` (primary nav; not menu-items catalog). */
export const CHAT_NAV_ITEM: NavigationItem = {
  id: 'chat-nav-item',
  name: 'Chat',
  href: '/chat',
  icon: BotMessageSquare,
};

/** AI Builder — tenant feature `AI_AGENT_BUILDER` (before Chat). */
export const AI_BUILDER_NAV_ITEM: NavigationItem = {
  id: 'ai-builder-nav-item',
  name: 'AI Builder',
  href: '/ai/builder',
  icon: Sparkles,
};

/**
 * Distinct accent for AI Studio (icon + label) when idle.
 * Named `group/nav-item` so sibling row hovers cannot flip this to white.
 * Active rows still force white via {@link SidebarNavItemLink}.
 */
export const AI_BUILDER_NAV_ICON_CLASS =
  '!text-violet-600 dark:!text-violet-300 group-hover/nav-item:!text-violet-700 dark:group-hover/nav-item:!text-violet-200';

/** Catalog menu URLs rendered in the fixed primary nav — hide from Menu accordion. */
export const MAIN_MENU_EXCLUDED_MENU_URLS = new Set(['/chat', '/dashboards']);

function normalizeMenuUrl(url: unknown): string {
  const raw = typeof url === 'string' ? url.trim() : '';
  if (!raw || raw === '/') return '/';
  const withoutQuery = raw.split('?')[0]?.split('#')[0] ?? raw;
  const normalized = withoutQuery.replace(/\/+$/, '') || '/';
  return normalized.toLowerCase();
}

/**
 * Transform menu-items API data into sidebar NavigationItem[]
 * - Applies AD_MODE filter: if AD_MODE is true, hide items where hideInAD is true.
 *   (Skip this filter if showAllItems is true)
 * - Applies company filter: if companyId is set, only show items that either have no companies
 *   or include the selected company in their companies field.
 *   (Skip this filter if showAllItems is true)
 * - Returns [] when no items (Home is shown separately, outside the menu).
 */

// Resolve a menuTitle that may be:
// - a plain string
// - a translations array: [{ en: 'Integrations' }, { fa: 'یکپارچه‌سازی‌ها' }, ...]
// Always returns a safe string for rendering.
// language: optional current UI language (e.g. from useLanguageStore); when not provided, uses store getState().
function resolveMenuTitle(rawTitle: unknown, language?: string): string {
  if (!rawTitle) return 'Menu Item';

  if (typeof rawTitle === 'string') {
    return rawTitle;
  }

  if (!Array.isArray(rawTitle)) {
    try {
      return String(rawTitle);
    } catch {
      return 'Menu Item';
    }
  }

  const lang = language ?? (useLanguageStore.getState().getLanguage?.() ?? useLanguageStore.getState().language ?? getDefaultLanguage());
  const defaultLang = getDefaultLanguage();

  let fallbackValue: string | undefined;

  for (const entry of rawTitle) {
    if (!entry || typeof entry !== 'object') continue;

    const typedEntry = entry as Record<string, string>;

    if (typedEntry[lang]) {
      return typedEntry[lang];
    }

    if (!fallbackValue && typedEntry[defaultLang]) {
      fallbackValue = typedEntry[defaultLang];
    }
  }

  return fallbackValue || 'Menu Item';
}

export function mapMenuItemsToNavigationItems(
  menuItems: any[],
  companyId?: string | number | null,
  showAllItems: boolean = false,
  language?: string
): NavigationItem[] {
  if (!Array.isArray(menuItems)) {
    return [];
  }

  const filtered = menuItems
    // Preserve a stable index-based ordering independent of updatedAt
    .map((item, idx) => ({ ...item, __sortIndex: item.sortIndex ?? idx }))
    .filter((item) => {
      // If showAllItems is true, skip AD_MODE filter
      if (showAllItems) return true;
      if (!AD_MODE) return true;
      return !item.hideInAD;
    })
    .filter((item) => {
      // If showAllItems is true, skip company filter
      if (showAllItems) return true;
      // If no company is selected (or "All Companies" is selected), show all items
      if (companyId === null || companyId === undefined) {
        return true;
      }
      
      const companies = item.companies;
      // If item has no company restrictions, it's visible for all companies
      if (!companies || !Array.isArray(companies) || companies.length === 0) {
        return true;
      }
      
      // Item has company restrictions - check if selected company matches
      // Normalize both IDs to strings for comparison
      const normalizedCompanyId = String(companyId);
      const matches = companies.some((c: any) => {
        if (!c || c.id === null || c.id === undefined) return false;
        return String(c.id) === normalizedCompanyId;
      });
      
      
      return matches;
    })
    .filter((item) => {
      // Exclude Home-like items (href /); Home is shown separately outside the menu
      const url = (typeof (item.menuUrl ?? '/') === 'string' ? item.menuUrl ?? '/' : '/').trim();
      return url !== '/';
    })
    .filter((item) => {
      const url = normalizeMenuUrl(item.menuUrl ?? '/');
      return !MAIN_MENU_EXCLUDED_MENU_URLS.has(url);
    })
    .sort((a, b) => {
      const aIdx = Number.isFinite(a.__sortIndex) ? a.__sortIndex : 0;
      const bIdx = Number.isFinite(b.__sortIndex) ? b.__sortIndex : 0;
      return aIdx - bIdx;
    })
    .map<NavigationItem>((item) => {
      const iconName: string | undefined = item.menuIcon;
      // Use IconRenderer's getIconComponent to dynamically load any Lucide icon
      // Falls back to BarChart3 if icon is not found or invalid
      const Icon = iconName && isValidLucideIcon(iconName) 
        ? getIconComponent(iconName) 
        : BarChart3;
      const href = item.menuUrl ?? '/';

      return {
        id: item.id,
        name: resolveMenuTitle(item.menuTitle, language),
        href,
        icon: Icon as LucideIcon,
        description: item.description,
        requiresSystemAdmin: isSystemAdminRoute(href, SYSTEM_ADMIN_ROUTES),
      };
    });

  // If no items after filtering, return empty (Home is shown separately)
  if (filtered.length === 0) {
    return [];
  }

  return filtered;
}
/**
 * Get initials from a name
 * Maximum 3 characters: first two words + last word if more than 2 words.
 * Always inserts ZWNJ (semi-space) between initials.
 */
export const getInitials = (name: string): string => {
  const safeName = typeof name === 'string' ? name : '';
  if (!safeName) return '?';

  const words = safeName.trim().split(/\s+/).filter((word) => word.length > 0);

  if (words.length === 0) return '?';

  let result: string;
  if (words.length === 1) {
    result = Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  } else if (words.length === 2) {
    const a = Array.from(words[0])[0] ?? '';
    const b = Array.from(words[1])[0] ?? '';
    result = (a + b).toUpperCase();
  } else {
    const a = Array.from(words[0])[0] ?? '';
    const b = Array.from(words[1])[0] ?? '';
    const c = Array.from(words[words.length - 1])[0] ?? '';
    result = (a + b + c).toUpperCase();
  }
  return Array.from(result)
    .filter((ch) => ch !== '\u200C' && !/\s/u.test(ch))
    .join('\u200C');
};

/**
 * Check if a navigation item is active based on current pathname
 */
export const isActiveNavigationItem = (
  item: NavigationItem,
  pathname: string
): boolean => {
  if (item.href === '/') {
    return pathname === '/';
  }

  // Builder should only be active on its exact route (/builder), not on nested routes like /builder/graph-designer
  if (item.href === '/builder') {
    return pathname === '/builder';
  }

  // For other items, treat the item as active for itself and its sub-paths
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
};

/**
 * Filter navigation items based on search query
 * 
 * Security Review:
 * - Input sanitization: Search query is sanitized by converting to lowercase for comparison
 * - XSS risk: No - Only used for filtering, no DOM manipulation
 * - Injection risk: No - Client-side filtering only
 * 
 * Performance Review:
 * - Complexity: O(n) where n is number of items
 * - Case-insensitive search for better UX
 * - Simple string matching, no regex overhead
 * 
 * DRY Review:
 * - Reusable filtering logic for menu items
 */
export const filterNavigationItems = (
  items: NavigationItem[],
  searchQuery: string
): NavigationItem[] => {
  const safeQuery = typeof searchQuery === 'string' ? searchQuery : '';
  if (!safeQuery || safeQuery.trim() === '') {
    return items;
  }

  const query = safeQuery.toLowerCase().trim();
  
  return items.filter((item) => {
    // Search in item name
    const nameMatch = item.name?.toLowerCase().includes(query);
    
    // Search in href (for URL-based matching)
    const hrefMatch = item.href?.toLowerCase().includes(query);
    
    // Search in description (if available)
    const descriptionMatch = item.description?.toLowerCase().includes(query);
    
    return nameMatch || hrefMatch || descriptionMatch;
  });
};

/**
 * Filter form schemas based on search query
 * 
 * Security Review:
 * - Input sanitization: Search query is sanitized by converting to lowercase
 * - XSS risk: No - Only used for filtering
 * - Injection risk: No - Client-side filtering only
 * 
 * Performance Review:
 * - Complexity: O(n) where n is number of schemas
 * - Searches multiple fields (plural_name, singular_name, description, applications)
 * - Case-insensitive matching
 * 
 * DRY Review:
 * - Reusable filtering logic for applications/schemas
 */
export const filterFormSchemas = (
  schemas: any[],
  searchQuery: string,
  language?: string,
): any[] => {
  const safeQuery = typeof searchQuery === 'string' ? searchQuery : '';
  if (!safeQuery || safeQuery.trim() === '') {
    return schemas;
  }

  const lang =
    language ??
    useLanguageStore.getState().getLanguage?.() ??
    useLanguageStore.getState().language ??
    getDefaultLanguage();

  return schemas.filter((schema) =>
    schemaMatchesAppsSearchQuery(schema, safeQuery, lang),
  );
};

