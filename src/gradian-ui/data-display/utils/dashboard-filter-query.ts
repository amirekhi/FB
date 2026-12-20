'use client';

/** Module-level filter params applied to dashboard / ai-platform chart fetches. */
let activeFilterParams = new URLSearchParams();
/** Keys that dashboard filters own — deleted from request URLs before applying active params. */
let managedFilterKeys = new Set<string>();
/** UI language + dashboard calendar for analytics GETs (semantic orchestrator, etc.). */
let activeAnalyticsLang: string | undefined;
let activeAnalyticsCalendar: string | undefined;

export function setDashboardFilterQueryParams(
  params: URLSearchParams | Record<string, string>,
  replaceKeys?: string[],
): void {
  activeFilterParams = new URLSearchParams();
  if (replaceKeys?.length) {
    managedFilterKeys = new Set(replaceKeys.map((key) => key.trim()).filter(Boolean));
  }
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      if (value.trim()) {
        activeFilterParams.set(key, value.trim());
        managedFilterKeys.add(key);
      }
    });
    return;
  }
  Object.entries(params).forEach(([key, value]) => {
    if (value?.trim()) {
      activeFilterParams.set(key, value.trim());
      managedFilterKeys.add(key);
    }
  });
}

export function getDashboardFilterQueryParams(): URLSearchParams {
  return new URLSearchParams(activeFilterParams.toString());
}

/**
 * Sets locale/calendar merged onto semantic/orchestrator analytics fetches so KPI calendars
 * (e.g. EQMS Shamsi `recordsThisMonth`) match the dashboard language / `defaultCalendar`.
 */
export function setDashboardAnalyticsLocale(params: {
  lang?: string | null;
  calendar?: string | null;
}): void {
  const lang = params.lang?.trim();
  const calendar = params.calendar?.trim().toLowerCase();
  activeAnalyticsLang = lang || undefined;
  activeAnalyticsCalendar =
    calendar === 'shamsi' || calendar === 'gregorian' ? calendar : undefined;
}

export function getDashboardAnalyticsLocale(): { lang?: string; calendar?: string } {
  return {
    ...(activeAnalyticsLang ? { lang: activeAnalyticsLang } : {}),
    ...(activeAnalyticsCalendar ? { calendar: activeAnalyticsCalendar } : {}),
  };
}

export function appendDashboardFilterQueryParams(url: string): string {
  const base = url.trim();
  if (!base) return base;
  if (activeFilterParams.size === 0 && managedFilterKeys.size === 0) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    // Drop stale filter keys (e.g. Clear) that may still sit on the page/data URL.
    for (const key of managedFilterKeys) {
      resolved.searchParams.delete(key);
    }
    // Page URLs use repeated `filter=field:op:value`; analytics requests get flat keys.
    resolved.searchParams.delete('filter');
    activeFilterParams.forEach((value, key) => {
      resolved.searchParams.set(key, value);
    });
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    const qs = activeFilterParams.toString();
    return qs ? `${base}${sep}${qs}` : base;
  }
}

/** Appends UI language for APIs that localize chart slice labels (e.g. pre-plan analytics). */
export function appendDashboardLocaleQueryParam(url: string, lang?: string): string {
  const base = url.trim();
  const locale = lang?.trim();
  if (!base || !locale) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    resolved.searchParams.set('lang', locale);
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}lang=${encodeURIComponent(locale)}`;
  }
}

/** Appends `calendar=shamsi|gregorian` when the dashboard sets a default calendar. */
export function appendDashboardCalendarQueryParam(url: string, calendar?: string): string {
  const base = url.trim();
  const cal = calendar?.trim().toLowerCase();
  if (!base || (cal !== 'shamsi' && cal !== 'gregorian')) return base;
  try {
    const resolved =
      base.startsWith('http://') || base.startsWith('https://')
        ? new URL(base)
        : new URL(base, 'http://local.invalid');
    resolved.searchParams.set('calendar', cal);
    if (base.startsWith('http://') || base.startsWith('https://')) {
      return resolved.toString();
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}calendar=${encodeURIComponent(cal)}`;
  }
}

/**
 * Filters + active analytics locale/calendar (for ModelQueryOrchestrator / semantic fetches).
 */
export function appendDashboardAnalyticsQueryParams(url: string): string {
  let out = appendDashboardFilterQueryParams(url);
  out = appendDashboardLocaleQueryParam(out, activeAnalyticsLang);
  out = appendDashboardCalendarQueryParam(out, activeAnalyticsCalendar);
  return out;
}
