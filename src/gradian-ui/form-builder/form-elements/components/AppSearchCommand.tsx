'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Command as CommandIcon, LayoutGrid, Sparkles } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { useBookmarks } from '@/domains/bookmarks/hooks/use-bookmarks';
import { getDisplayedBookmarkLabel } from '@/domains/bookmarks/utils/get-displayed-bookmark-label.util';
import type { UserBookmark } from '@/domains/bookmarks/types';
import { useSchemas } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getSchemaTranslatedPluralName,
  schemaMatchesAppsSearchQuery,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { isSchemaVisibleInNavigation } from '@/gradian-ui/shared/utils/access-control';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { useTenantStore } from '@/stores/tenant.store';
import { useViewAsStore } from '@/stores/view-as.store';
import {
  getDefaultLanguage,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { safeRouterPush } from '@/gradian-ui/shared/utils/safe-router-refresh';
import {
  HEADER_SQUARE_RESPONSIVE_SIZE_CLASS,
  HEADER_SQUARE_SURFACE_CLASS,
} from '@/gradian-ui/layout/constants/page-action-toolbar';
import { useUsageStatistics } from '../hooks/use-usage-statistics';

const OPEN_EVENT = 'gradian:app-search-command-open';
const MOST_USED_LIMIT = 6;

/** App Router wants a path; bookmarks may store absolute same-origin URLs. */
function toAppRouterHref(href: string): { kind: 'internal'; path: string } | { kind: 'external'; url: string } {
  const trimmed = href.trim();
  if (!trimmed) return { kind: 'internal', path: '' };
  if (typeof window === 'undefined') {
    return { kind: 'internal', path: trimmed };
  }
  try {
    const url = new URL(trimmed, window.location.origin);
    if (url.origin !== window.location.origin) {
      return { kind: 'external', url: trimmed };
    }
    return { kind: 'internal', path: `${url.pathname}${url.search}${url.hash}` || '/' };
  } catch {
    return { kind: 'internal', path: trimmed };
  }
}

export function openAppSearchCommand(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
}

export type AppSearchCommandProps = {
  /** When true, renders the header search trigger. Default true. */
  showTrigger?: boolean;
  className?: string;
  /** Form-element factory config (ignored; chrome-only control). */
  config?: unknown;
};

type CommandRow =
  | {
      kind: 'schema';
      id: string;
      href: string;
      label: string;
      icon?: string | null;
      value: string;
      /** Create-count for most-used rows; omitted for the full schema list. */
      count?: number;
    }
  | {
      kind: 'bookmark';
      id: string;
      href: string;
      label: string;
      icon?: string | null;
      value: string;
    };

function compareLabelsAz(a: string, b: string, language: string): number {
  return a.localeCompare(b, language || undefined, { sensitivity: 'base', numeric: true });
}

function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
}

function bookmarkMatchesQuery(
  bookmark: UserBookmark,
  label: string,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [label, bookmark.fullUrl, bookmark.labelMetadata?.schemaId, bookmark.id]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

/**
 * Global app search command palette (Ctrl/Cmd+K).
 * Non-blocking: usage stats load in the background; schemas/bookmarks use existing caches.
 */
export function AppSearchCommand({
  showTrigger = true,
  className,
}: AppSearchCommandProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const mac = React.useMemo(() => isMacPlatform(), []);

  const tenantId = useTenantStore((s) => s.getTenantId());
  const selectedTenant = useTenantStore((s) => s.selectedTenant);
  const isLocalTenant = Boolean(selectedTenant?.name?.toLowerCase() === 'local');
  const effectiveTenantId = isLocalTenant
    ? undefined
    : tenantId
      ? String(tenantId)
      : undefined;

  const { user: aclUser, roleIds: userRoleIds, roleIdsReady } = useEffectiveAclIdentity();
  const viewAsActive = useViewAsStore((s) => s.active);

  const { schemas: allSchemas } = useSchemas({
    summary: true,
    tenantIds: isLocalTenant ? undefined : tenantId ? String(tenantId) : undefined,
    callerName: 'AppSearchCommand',
  });

  const { data: bookmarks = [] } = useBookmarks();
  const { data: usageRows = [] } = useUsageStatistics({
    limit: MOST_USED_LIMIT,
    callerName: 'AppSearchCommand',
  });

  const schemaById = React.useMemo(() => {
    const map = new Map<string, FormSchema>();
    for (const schema of allSchemas) {
      if (schema?.id) map.set(schema.id, schema);
      const altId = (schema as { schemaId?: string } | undefined)?.schemaId;
      if (altId) map.set(altId, schema);
    }
    return map;
  }, [allSchemas]);

  const navSchemas = React.useMemo(() => {
    return allSchemas
      .filter((schema: FormSchema) => schema?.showInNavigation === true)
      .filter((schema: FormSchema) => !schema.inactive)
      .filter((s): s is FormSchema => s != null && typeof s === 'object')
      .filter((schema) =>
        roleIdsReady
          ? isSchemaVisibleInNavigation(schema, effectiveTenantId, aclUser, userRoleIds, {
              ignoreAccessLevel: viewAsActive,
            })
          : true,
      );
  }, [allSchemas, effectiveTenantId, aclUser, userRoleIds, roleIdsReady, viewAsActive]);

  const mostUsedSchemas = React.useMemo(() => {
    type SchemaCommandRow = Extract<CommandRow, { kind: 'schema' }>;
    const rows: SchemaCommandRow[] = [];
    for (const usage of usageRows) {
      const schema = schemaById.get(usage.schemaId);
      if (!schema?.id) continue;
      if (!navSchemas.some((s) => s.id === schema.id)) continue;
      const label = getSchemaTranslatedPluralName(schema, language, schema.plural_name ?? schema.id);
      rows.push({
        kind: 'schema',
        id: `used-${schema.id}`,
        href: `/page/${schema.id}`,
        label,
        icon: schema.icon ?? null,
        value: `used:${schema.id}`,
        count: Number(usage.count) || 0,
      });
    }
    // Count DESC (API is usually already sorted; enforce after ACL filtering).
    return rows
      .sort((a, b) => {
        const countDiff = (b.count ?? 0) - (a.count ?? 0);
        if (countDiff !== 0) return countDiff;
        return compareLabelsAz(a.label, b.label, language);
      })
      .slice(0, MOST_USED_LIMIT);
  }, [usageRows, schemaById, navSchemas, language]);

  const bookmarkRows = React.useMemo(() => {
    return bookmarks.map((bookmark): CommandRow => {
      const label = getDisplayedBookmarkLabel(
        bookmark,
        language,
        defaultLang,
        schemaById,
      );
      return {
        kind: 'bookmark',
        id: `bm-${bookmark.id}`,
        href: bookmark.fullUrl,
        label,
        icon: bookmark.labelMetadata?.icon ?? null,
        value: `bookmark:${bookmark.id}`,
      };
    });
  }, [bookmarks, language, defaultLang, schemaById]);

  const schemaRows = React.useMemo(() => {
    return navSchemas
      .map((schema): CommandRow => {
        const label = getSchemaTranslatedPluralName(
          schema,
          language,
          schema.plural_name ?? schema.id,
        );
        return {
          kind: 'schema',
          id: `schema-${schema.id}`,
          href: `/page/${schema.id}`,
          label,
          icon: schema.icon ?? null,
          value: `schema:${schema.id}`,
        };
      })
      .sort((a, b) => compareLabelsAz(a.label, b.label, language));
  }, [navSchemas, language]);

  const filteredMostUsed = React.useMemo(() => {
    // Preserve count DESC order while filtering.
    if (!query.trim()) return mostUsedSchemas;
    return mostUsedSchemas.filter((row) => {
      const schema = schemaById.get(row.href.replace(/^\/page\//, ''));
      if (schema) return schemaMatchesAppsSearchQuery(schema, query, language);
      return row.label.toLowerCase().includes(query.trim().toLowerCase());
    });
  }, [mostUsedSchemas, query, schemaById, language]);

  const filteredBookmarks = React.useMemo(() => {
    if (!query.trim()) return bookmarkRows;
    return bookmarkRows.filter((row) => {
      const bookmark = bookmarks.find((b) => `bm-${b.id}` === row.id);
      return bookmark ? bookmarkMatchesQuery(bookmark, row.label, query) : false;
    });
  }, [bookmarkRows, bookmarks, query]);

  const filteredSchemas = React.useMemo(() => {
    const mostUsedIds = new Set(
      mostUsedSchemas.map((row) => row.href.replace(/^\/page\//, '')),
    );
    return schemaRows.filter((row) => {
      const schemaId = row.href.replace(/^\/page\//, '');
      // Keep most-used rows only in the top section when not searching.
      if (!query.trim() && mostUsedIds.has(schemaId)) return false;
      if (!query.trim()) return true;
      const schema = schemaById.get(schemaId);
      return schema ? schemaMatchesAppsSearchQuery(schema, query, language) : false;
    });
  }, [schemaRows, mostUsedSchemas, query, schemaById, language]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k') return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen((prev) => !prev);
    };
    const onOpenEvent = () => setOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_EVENT, onOpenEvent);
    };
  }, []);

  React.useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const runNavigate = React.useCallback(
    (href: string) => {
      const target = toAppRouterHref(href);
      setOpen(false);
      if (target.kind === 'external') {
        window.location.assign(target.url);
        return;
      }
      if (!target.path) return;
      // Defer + hard-assign fallback — raw router.push often no-ops while the dialog tears down.
      safeRouterPush(router, target.path);
    },
    [router],
  );

  const placeholder = getT(
    TRANSLATION_KEYS.PLACEHOLDER_APP_SEARCH_COMMAND,
    language,
    defaultLang,
  );
  const mostUsedLabel = getT(
    TRANSLATION_KEYS.LABEL_APP_SEARCH_MOST_USED,
    language,
    defaultLang,
  );
  const bookmarksLabel = getT(TRANSLATION_KEYS.SIDEBAR_BOOKMARKS, language, defaultLang);
  const schemasLabel = getT(
    TRANSLATION_KEYS.LABEL_APP_SEARCH_ALL_SCHEMAS,
    language,
    defaultLang,
  );
  const emptyLabel = getT(
    TRANSLATION_KEYS.MESSAGE_APP_SEARCH_NO_RESULTS,
    language,
    defaultLang,
  );
  const triggerLabel = getT(
    TRANSLATION_KEYS.ARIA_APP_SEARCH_COMMAND,
    language,
    defaultLang,
  );
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);
  const shortcutLabel = mac ? '⌘K' : 'Ctrl+K';

  const cardEase = 'ease-[cubic-bezier(0.16,1,0.3,1)]';
  const cardShell = cn(
    'group/item relative overflow-hidden gap-2.5 rounded-2xl border border-slate-200/80',
    'bg-gradient-to-br from-white via-white to-slate-50/80 px-2.5 py-2',
    'shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_20px_-16px_rgba(15,23,42,0.12)]',
    'text-slate-800 transition-[transform,border-color,background-color,box-shadow] duration-300',
    cardEase,
    'hover:-translate-y-0.5 hover:border-slate-300/90 hover:shadow-[0_2px_6px_rgba(15,23,42,0.05),0_14px_28px_-16px_rgba(15,23,42,0.18)]',
    'data-[selected=true]:-translate-y-0.5 data-[selected=true]:border-slate-300/90',
    'data-[selected=true]:bg-slate-50/90 data-[selected=true]:shadow-[0_2px_6px_rgba(15,23,42,0.05),0_14px_28px_-16px_rgba(15,23,42,0.18)]',
    'aria-selected:-translate-y-0.5 aria-selected:border-slate-300/90 aria-selected:bg-slate-50/90',
    'dark:border-white/[0.08] dark:bg-none dark:bg-[#14101c] dark:text-slate-100 dark:shadow-none',
    'dark:hover:border-white/15 dark:hover:bg-[#1a1622]',
    'dark:data-[selected=true]:border-white/15 dark:data-[selected=true]:bg-[#1a1622]',
    'dark:aria-selected:border-white/15 dark:aria-selected:bg-[#1a1622]',
  );
  const iconWell = cn(
    'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl',
    'bg-gradient-to-br from-slate-100 to-violet-50 text-slate-600 ring-1 ring-slate-200/70',
    'transition-[transform,background-color,color,box-shadow] duration-300',
    cardEase,
    'group-hover/item:scale-[1.04] group-hover/item:from-violet-100 group-hover/item:to-orange-50 group-hover/item:text-violet-700',
    'group-data-[selected=true]/item:scale-[1.04] group-data-[selected=true]/item:from-violet-100 group-data-[selected=true]/item:to-orange-50 group-data-[selected=true]/item:text-violet-700',
    'group-aria-selected/item:scale-[1.04] group-aria-selected/item:from-violet-100 group-aria-selected/item:to-orange-50 group-aria-selected/item:text-violet-700',
    'dark:from-white/10 dark:to-violet-500/10 dark:text-slate-200 dark:ring-white/10',
    'dark:group-hover/item:from-violet-500/20 dark:group-hover/item:to-orange-400/15 dark:group-hover/item:text-orange-100',
    'dark:group-data-[selected=true]/item:from-violet-500/20 dark:group-data-[selected=true]/item:to-orange-400/15 dark:group-data-[selected=true]/item:text-orange-100',
  );

  const renderRow = (row: CommandRow) => (
    <CommandItem
      key={row.id}
      value={`${row.label} ${row.value}`}
      keywords={[row.label, row.href, row.value]}
      onSelect={() => runNavigate(row.href)}
      className={cardShell}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/50 to-transparent opacity-0 transition-opacity duration-300 group-hover/item:opacity-100 group-data-[selected=true]/item:opacity-100 dark:via-orange-200/30"
      />
      <span className={iconWell}>
        {row.kind === 'bookmark' && !row.icon ? (
          <Bookmark className="h-3.5 w-3.5" aria-hidden strokeWidth={1.75} />
        ) : row.icon ? (
          <IconRenderer iconName={row.icon} className="h-3.5 w-3.5" />
        ) : (
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden strokeWidth={1.75} />
        )}
      </span>
      <span className="min-w-0 flex-1 truncate font-pitch-display text-[12.5px] font-medium tracking-tight text-slate-800 transition-colors duration-300 group-hover/item:text-slate-950 group-data-[selected=true]/item:text-slate-950 dark:text-slate-100 dark:group-hover/item:text-white dark:group-data-[selected=true]/item:text-white">
        {renderHighlightedText(
          row.label,
          query,
          'rounded bg-violet-100/80 px-0.5 text-slate-950 dark:bg-violet-500/25 dark:text-violet-50',
        )}
      </span>
      {row.kind === 'bookmark' ? (
        <CommandShortcut className="hidden text-[9px] font-medium uppercase tracking-[0.12em] text-slate-400 sm:inline dark:text-slate-500">
          {getT(TRANSLATION_KEYS.SIDEBAR_BOOKMARKS, language, defaultLang)}
        </CommandShortcut>
      ) : row.count != null && row.count > 0 ? (
        <CommandShortcut className="hidden tabular-nums text-[10px] font-medium text-slate-400 sm:inline dark:text-slate-500">
          {row.count}
        </CommandShortcut>
      ) : null}
    </CommandItem>
  );

  return (
    <>
      {showTrigger ? (
        <Button
          type="button"
          variant="square"
          size="sm"
          onClick={() => setOpen(true)}
          className={cn(
            // Mobile: same square footprint as other header tools (h-8 below md)
            HEADER_SQUARE_SURFACE_CLASS,
            HEADER_SQUARE_RESPONSIVE_SIZE_CLASS,
            // Desktop: expand into the search pill (text + shortcut)
            'md:h-9 md:min-h-9 md:w-auto md:min-w-0 md:max-w-[13.5rem] md:justify-start md:gap-2 md:px-3',
            'md:border md:border-slate-200/80 md:bg-white/95 md:text-slate-700 md:shadow-none',
            'md:ring-1 md:ring-slate-200/50',
            'transition-[border-color,background-color,box-shadow,width] duration-300',
            cardEase,
            'md:hover:border-slate-300/80 md:hover:bg-white md:hover:text-slate-900',
            'dark:md:border-white/10 dark:md:bg-white/[0.05] dark:md:text-slate-200 dark:md:ring-white/[0.05]',
            'dark:md:hover:border-white/14 dark:md:hover:bg-white/[0.08]',
            className,
          )}
          aria-label={triggerLabel}
        >
          <CommandIcon className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300 md:h-3.5 md:w-3.5" aria-hidden strokeWidth={1.75} />
          <span className="hidden min-w-0 truncate text-start text-xs font-medium text-slate-600 md:inline dark:text-slate-300">
            {placeholder}
          </span>
          <kbd
            className={cn(
              'pointer-events-none ms-auto hidden h-5 select-none items-center gap-0.5 rounded-[5px] px-1.5',
              'border border-slate-300/90 border-b-[2.5px] border-b-slate-400/80',
              'bg-gradient-to-b from-white to-slate-100',
              'font-mono text-[9px] font-semibold tracking-wide text-slate-600',
              'shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]',
              'md:inline-flex',
              'dark:border-white/18 dark:border-b-white/28',
              'dark:from-white/[0.14] dark:to-white/[0.05] dark:text-slate-300',
              'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
            )}
          >
            {shortcutLabel}
          </kbd>
        </Button>
      ) : null}

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        shouldFilter={false}
        contentClassName="w-[min(96vw,46rem)] max-w-[46rem] rounded-[1.35rem]"
        commandClassName={cn(
          '[&_[cmdk-group-heading]]:col-span-full [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:pt-2.5',
          '[&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-medium',
          '[&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.12em]',
          '[&_[cmdk-group-heading]]:text-slate-400 dark:[&_[cmdk-group-heading]]:text-slate-500',
          '[&_[cmdk-group]]:px-1 [&_[cmdk-group]]:pb-1.5',
        )}
      >
        <CommandInput
          placeholder={placeholder}
          value={query}
          onValueChange={setQuery}
          onClose={() => setOpen(false)}
          closeLabel={closeLabel}
          className="h-11 text-[13px] font-normal tracking-tight placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />
        <CommandList className="max-h-[min(64vh,32rem)] scroll-py-2 px-2 py-1.5">
          <CommandEmpty className="py-8 text-xs font-medium text-slate-400 dark:text-slate-500">
            {emptyLabel}
          </CommandEmpty>

          {filteredMostUsed.length > 0 ? (
            <CommandGroup
              className="[&_[cmdk-group-items]]:grid [&_[cmdk-group-items]]:grid-cols-1 [&_[cmdk-group-items]]:gap-1.5 sm:[&_[cmdk-group-items]]:grid-cols-2"
              heading={
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-slate-400" aria-hidden strokeWidth={1.75} />
                  <span>{mostUsedLabel}</span>
                </span>
              }
            >
              {filteredMostUsed.map(renderRow)}
            </CommandGroup>
          ) : null}

          {filteredMostUsed.length > 0 &&
          (filteredBookmarks.length > 0 || filteredSchemas.length > 0) ? (
            <CommandSeparator className="mx-2 my-1 bg-slate-200/70 dark:bg-white/10" />
          ) : null}

          {filteredBookmarks.length > 0 ? (
            <CommandGroup
              className="[&_[cmdk-group-items]]:grid [&_[cmdk-group-items]]:grid-cols-1 [&_[cmdk-group-items]]:gap-1.5 sm:[&_[cmdk-group-items]]:grid-cols-2"
              heading={bookmarksLabel}
            >
              {filteredBookmarks.map(renderRow)}
            </CommandGroup>
          ) : null}

          {filteredSchemas.length > 0 ? (
            <CommandGroup
              className="[&_[cmdk-group-items]]:grid [&_[cmdk-group-items]]:grid-cols-1 [&_[cmdk-group-items]]:gap-1.5 sm:[&_[cmdk-group-items]]:grid-cols-2"
              heading={schemasLabel}
            >
              {filteredSchemas.map(renderRow)}
            </CommandGroup>
          ) : null}
        </CommandList>
      </CommandDialog>
    </>
  );
}

AppSearchCommand.displayName = 'AppSearchCommand';

export default AppSearchCommand;
