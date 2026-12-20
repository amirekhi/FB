'use client';

import { Accordion, AccordionContent, AccordionItem } from '@/components/ui/accordion';
import { Separator } from '@/components/ui/separator';
import { TooltipProvider } from '@/components/ui/tooltip';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutGrid, Package, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SidebarAccordionTrigger } from './SidebarAccordionTrigger';
import { SidebarApplicationSchemaLink } from './SidebarApplicationSchemaLink';
import { SidebarApplicationGroupTrigger } from './SidebarApplicationGroupTrigger';
import { SidebarCollapsedFlyout } from './SidebarCollapsedFlyout';
import { usePathname } from 'next/navigation';
import React, { useMemo, useEffect, useState, useRef } from 'react';
import { cn } from '../../../shared/utils';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import { useSchemas } from '@/gradian-ui/schema-manager/hooks/use-schemas';
import { useTenantStore } from '@/stores/tenant.store';
import { filterFormSchemas } from '../utils';
import {
  SIDEBAR_ACCORDION_HEADER_LABEL,
  SIDEBAR_NAV_ICON,
  SIDEBAR_HIGHLIGHT_CLASS,
  SIDEBAR_COLLAPSED_APP_GROUPS_STACK,
  SIDEBAR_COLLAPSED_ACCORDION_CONTENT,
  SIDEBAR_NAV_ITEM_STACK,
  SIDEBAR_NAV_NESTED_LEVEL_1,
  SIDEBAR_NAV_NESTED_LEVEL_2,
} from '../utils/sidebar-theme';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL, getT, getDefaultLanguage, resolveDisplayName } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  getSchemaApplication,
  getSchemaTranslatedPluralName,
  getSchemaTranslatedSingularName,
  groupSchemasByApplication,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { isSchemaDraftForTenant } from '@/gradian-ui/schema-manager/utils/published-for-tenants.util';
import { isSchemaVisibleInNavigation } from '@/gradian-ui/shared/utils/access-control';
import { useEffectiveAclIdentity } from '@/gradian-ui/shared/hooks/use-effective-acl-identity';
import { useViewAsStore } from '@/stores/view-as.store';
import { resolveSidebarApplicationsNavPhase } from '../utils/sidebar-applications-nav-state';

const UNGROUPED_APP_ID = '__ungrouped__';

interface SidebarNavigationDynamicProps {
  isCollapsed: boolean;
  isMobile: boolean;
  className?: string;
  searchQuery?: string;
  /** Called when a nav link is clicked (e.g. close mobile sidebar). */
  onNavigate?: () => void;
}

const ACCORDION_STATE_KEY = 'gradian-sidebar-accordion-open';

export const SidebarNavigationDynamic: React.FC<SidebarNavigationDynamicProps> = ({
  isCollapsed,
  isMobile,
  className,
  searchQuery,
  onNavigate,
}) => {
  const pathname = usePathname();
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const lang = language; // alias for compatibility (e.g. useMemo deps)
  const defaultLang = getDefaultLanguage();
  const applicationsLabel = getT(TRANSLATION_KEYS.SIDEBAR_APPLICATIONS, language, defaultLang);
  const rtl = isRTL(language);
  const tooltipSide = rtl ? 'left' : 'right';
  const tenantId = useTenantStore((state) => state.getTenantId());
  const selectedTenant = useTenantStore((state) => state.selectedTenant);
  const { user: aclUser, roleIds: userRoleIds, roleIdsReady } = useEffectiveAclIdentity();
  const viewAsActive = useViewAsStore((s) => s.active);
  // Check if tenant name is "local" - if so, don't filter by tenantIds in API call
  const isLocalTenant = React.useMemo(() => {
    return Boolean(selectedTenant?.name?.toLowerCase() === 'local');
  }, [selectedTenant?.name]);
  const effectiveTenantId = isLocalTenant
    ? undefined
    : tenantId
      ? String(tenantId)
      : undefined;
  const [isMounted, setIsMounted] = useState(false);
  // Persist accordion state across route changes
  // Use '' for closed (never undefined): Radix single collapsible uses '' internally; undefined makes the root uncontrolled and triggers React warnings.
  const [accordionValue, setAccordionValue] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const stored = localStorage.getItem(ACCORDION_STATE_KEY);
    return stored === 'open' ? 'applications' : '';
  });
  
  // Track which application groups are open (nested accordions — expanded rail only)
  const [openApplicationGroups, setOpenApplicationGroups] = useState<Set<string>>(new Set());
  /** Collapsed rail: which application group flyout is open (labeled panel, not inline stack). */
  const [collapsedFlyoutKey, setCollapsedFlyoutKey] = useState<string | null>(null);
  
  // Track previous pathname to detect route changes within chat
  // Use state instead of ref to avoid accessing refs during render
  const [prevPathname, setPrevPathname] = React.useState<string | null>(null);
  const prevIsCollapsedRef = useRef<boolean>(isCollapsed);
  const prevActiveSchemaIdRef = useRef<string | null>(null);
  const isRouteChangeWithinChat = React.useMemo(() => {
    const prev = prevPathname;
    const current = pathname || null;
    const wasChatRoute = prev?.startsWith('/chat');
    const isChatRoute = current?.startsWith('/chat');
    return wasChatRoute && isChatRoute && prev !== current;
  }, [pathname, prevPathname]);
  
  // Update pathname state after render
  React.useEffect(() => {
    setPrevPathname(pathname || null);
  }, [pathname]);

  const [navRefreshing, setNavRefreshing] = React.useState(false);

  const {
    schemas: allSchemas,
    isLoading,
    isError,
    aclUnavailable,
    refetchFresh,
  } = useSchemas({
    summary: true,
    tenantIds: isLocalTenant ? undefined : (tenantId ? String(tenantId) : undefined),
  });
  
  // Prevent refetch when switching between chat routes (use cached data)
  const shouldRefetchRef = useRef(true);
  React.useEffect(() => {
    if (isRouteChangeWithinChat) {
      shouldRefetchRef.current = false;
    } else {
      shouldRefetchRef.current = true;
    }
  }, [isRouteChangeWithinChat]);

  // Only render Accordion after client-side mount to avoid hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Persist accordion state to localStorage when it changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCORDION_STATE_KEY, accordionValue === 'applications' ? 'open' : 'closed');
  }, [accordionValue]);

  // Listen for cache clear events and refetch schemas
  useEffect(() => {
    const handleCacheClear = (event: Event) => {
      const detail = (event as CustomEvent<{ queryKeys?: string[] }>).detail;
      const keys = detail?.queryKeys;
      const isSchemaRefresh =
        !keys || keys.some((key) => key === 'schemas' || key === 'schemas-summary');
      if (isSchemaRefresh) {
        void refetchFresh();
      }
    };

    // Listen for custom cache clear event
    window.addEventListener('react-query-cache-clear', handleCacheClear);
    
    // Listen for storage events (from other tabs/windows)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key !== 'react-query-cache-cleared' || !e.newValue || isRouteChangeWithinChat) {
        return;
      }
      try {
        const payload = JSON.parse(e.newValue) as { queryKeys?: string[] };
        const keys = payload?.queryKeys;
        const isSchemaRefresh =
          !keys || keys.some((key) => key === 'schemas' || key === 'schemas-summary');
        if (isSchemaRefresh) {
          void refetchFresh();
        }
      } catch {
        void refetchFresh();
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('react-query-cache-clear', handleCacheClear);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [refetchFresh, isRouteChangeWithinChat]);

  const handleRefreshNav = React.useCallback(async () => {
    try {
      setNavRefreshing(true);
      await refetchFresh();
    } finally {
      setNavRefreshing(false);
    }
  }, [refetchFresh]);

  // Only schemas with showInNavigation === true (all users, including System Admin / local tenant).
  const schemas = useMemo(() => {
    const registry = allSchemas
      .filter((schema: FormSchema) => schema?.showInNavigation === true)
      .filter((schema: FormSchema) => !schema.inactive)
      .filter((s): s is FormSchema => s != null && typeof s === 'object')
      // Hide schemas until role ids are ready. Passing them through would flash cached rows as ready.
      .filter((schema) =>
        roleIdsReady
          ? isSchemaVisibleInNavigation(schema, effectiveTenantId, aclUser, userRoleIds, {
              ignoreAccessLevel: viewAsActive,
            })
          : false,
      );

    let filtered = registry;

    // Apply search filter if provided
    if (searchQuery) {
      filtered = filterFormSchemas(filtered, searchQuery, language);
    }

    return filtered;
  }, [allSchemas, searchQuery, language, effectiveTenantId, aclUser, userRoleIds, roleIdsReady, viewAsActive]);

  const navPhase = resolveSidebarApplicationsNavPhase({
    isLoading,
    roleIdsReady,
    aclUnavailable,
    isError,
    visibleSchemaCount: schemas.length,
    cachedSchemaCount: allSchemas.length,
  });

  const showNavLoading = navPhase === 'loading';
  const showNavAclUnavailable = navPhase === 'acl_unavailable';
  const showNavReadyEmpty = navPhase === 'ready_empty';

  // Same ownership grouping as AppListWrapper (schema.application, legacy applications[]).
  // When every schema is ungrouped, keep a flat first-level list (no empty "Other" accordion).
  const groupedSchemas = useMemo(() => {
    const groups = groupSchemasByApplication(schemas, language);
    const uncategorizedOnly =
      groups.length === 1 && groups[0]?.id === UNGROUPED_APP_ID;

    if (uncategorizedOnly) {
      return [
        {
          key: '__flat_first_level__',
          name: groups[0].name,
          icon: undefined as string | undefined,
          application: null as { id: string; name: string; icon?: string } | null,
          schemas: groups[0].schemas as FormSchema[],
          flatFirstLevel: true as const,
        },
      ];
    }

    return groups.map((group) => ({
      key: group.id,
      name: group.name || group.id,
      icon: group.icon,
      application:
        group.id === UNGROUPED_APP_ID
          ? null
          : { id: group.id, name: group.name, icon: group.icon },
      schemas: group.schemas as FormSchema[],
      flatFirstLevel: false as const,
    }));
  }, [schemas, language]);

  const activeSchemaId = useMemo(() => {
    const pagePrefix = '/page/';
    if (!pathname.startsWith(pagePrefix)) return null;
    const segment = pathname.slice(pagePrefix.length).split('/')[0];
    return segment || null;
  }, [pathname]);

  const activeApplicationGroupKey = useMemo(() => {
    if (!activeSchemaId) return null;
    const group = groupedSchemas.find((g) => g.schemas.some((s) => s.id === activeSchemaId));
    return group?.key ?? null;
  }, [groupedSchemas, activeSchemaId]);

  const isSchemaActive = (schemaId: string) => activeSchemaId === schemaId;
  const isApplicationGroupActive = (groupKey: string) => activeApplicationGroupKey === groupKey;

  // Auto-open Applications + parent group when navigating to a schema route (not on manual collapse)
  useEffect(() => {
    const prevSchemaId = prevActiveSchemaIdRef.current;
    prevActiveSchemaIdRef.current = activeSchemaId;

    if (!activeSchemaId || !activeApplicationGroupKey) return;
    if (searchQuery?.trim()) return;
    if (prevSchemaId === activeSchemaId) return;

    setAccordionValue('applications');
    setOpenApplicationGroups(new Set([activeApplicationGroupKey]));
  }, [activeSchemaId, activeApplicationGroupKey, searchQuery]);

  // Sync Applications accordion when sidebar rail expands/collapses
  useEffect(() => {
    const prev = prevIsCollapsedRef.current;

    if (prev && !isCollapsed) {
      setAccordionValue('applications');
      setCollapsedFlyoutKey(null);
    }

    if (!prev && isCollapsed && !isMobile) {
      // Keep Applications section open so group icons stay reachable; do not
      // expand a nested group shell in the narrow rail (flyouts handle that).
      setAccordionValue('applications');
      setCollapsedFlyoutKey(null);
    }

    prevIsCollapsedRef.current = isCollapsed;
  }, [isCollapsed, isMobile]);

  // Auto-open application groups that contain schemas matching the search query
  useEffect(() => {
    if (searchQuery && searchQuery.trim().length > 0) {
      const matchingGroups = new Set<string>();
      const searchLower = searchQuery.toLowerCase();
      
      groupedSchemas.forEach((group) => {
        if (group.flatFirstLevel) return;
        const applicationNameMatch = group.name.toLowerCase().includes(searchLower);

        const schemaMatch = group.schemas.some((schema) => {
          const translatedPlural = getSchemaTranslatedPluralName(schema, language, schema.plural_name ?? '');
          const translatedSingular = getSchemaTranslatedSingularName(schema, language, schema.singular_name ?? '');
          const owningApp = getSchemaApplication(schema);
          return (
            translatedPlural.toLowerCase().includes(searchLower) ||
            translatedSingular.toLowerCase().includes(searchLower) ||
            schema.plural_name?.toLowerCase().includes(searchLower) ||
            schema.singular_name?.toLowerCase().includes(searchLower) ||
            schema.id?.toLowerCase().includes(searchLower) ||
            schema.description?.toLowerCase().includes(searchLower) ||
            (owningApp
              ? resolveDisplayName(owningApp.name, language, defaultLang)
                  .toLowerCase()
                  .includes(searchLower)
              : false)
          );
        });

        if (applicationNameMatch || schemaMatch) {
          matchingGroups.add(group.key);
        }
      });
      
      // Open matching groups and the main applications accordion
      if (matchingGroups.size > 0) {
        const collapsedRail = isCollapsed && !isMobile;
        const firstMatch = Array.from(matchingGroups)[0] ?? null;
        if (collapsedRail) {
          setCollapsedFlyoutKey(firstMatch);
          setOpenApplicationGroups(new Set());
        } else {
          setOpenApplicationGroups(matchingGroups);
          setCollapsedFlyoutKey(null);
        }
        setAccordionValue('applications');
      }
    } else if (activeApplicationGroupKey) {
      setOpenApplicationGroups(new Set([activeApplicationGroupKey]));
      if (!(isCollapsed && !isMobile)) {
        setCollapsedFlyoutKey(null);
      }
    } else {
      setOpenApplicationGroups((prev) => (prev.size === 0 ? prev : new Set()));
      setCollapsedFlyoutKey(null);
    }
  }, [searchQuery, groupedSchemas, isCollapsed, isMobile, activeApplicationGroupKey, language, defaultLang]);


  // Track previous schemas to detect actual changes (not just re-renders)
  // Use state instead of refs to avoid accessing refs during render
  const [prevSchemasKey, setPrevSchemasKey] = React.useState<string>('');
  const [prevAccordionOpen, setPrevAccordionOpen] = React.useState<boolean>(false);
  const schemasKey = React.useMemo(() => {
    return schemas.map(schema => schema.id).join(',');
  }, [schemas]);
  
  // Only animate if schemas actually changed (new schemas added/removed)
  // or when accordion first opens
  const isAccordionOpen = accordionValue === 'applications';
  const isAccordionJustOpened = isAccordionOpen && !prevAccordionOpen;
  const shouldAnimate = prevSchemasKey !== schemasKey || isAccordionJustOpened;
  
  // Sync derived "prev" state when schemas or accordion state change. Do not include prevSchemasKey
  // in deps to avoid re-running when we update it (which would cause an infinite update loop).
  React.useEffect(() => {
    setPrevSchemasKey((prev) => (prev !== schemasKey ? schemasKey : prev));
    setPrevAccordionOpen(isAccordionOpen);
  }, [schemasKey, isAccordionOpen]);

  // Loading with no data: keep layout quiet (no flash of empty Applications).
  if (showNavLoading) {
    return null;
  }

  // True empty entitlement — hide Applications section (same as before for users with no apps).
  if (showNavReadyEmpty) {
    return null;
  }

  const shouldShowTooltip = isCollapsed && !isMobile;
  const showApplicationsLabel = !isCollapsed || isMobile;

  const handleMultipleApplicationGroupsChange = (value: string[]) => {
    setOpenApplicationGroups(new Set(value));
  };

  const closeCollapsedFlyout = () => setCollapsedFlyoutKey(null);

  return (
    <TooltipProvider delayDuration={200}>
      <div
        className={cn(
          'mt-3 mb-8 w-full min-w-0 max-w-full px-0',
          shouldShowTooltip ? 'overflow-visible' : 'overflow-hidden',
          className,
        )}
      >
        <Separator
          className={cn(
            'my-4',
            shouldShowTooltip ? 'mx-2 h-px bg-slate-200 dark:bg-slate-800/80' : 'bg-slate-200 dark:bg-slate-700',
          )}
        />
        
        {isMounted ? (
          <Accordion 
            type="single" 
            collapsible 
            className={cn(
              'w-full min-w-0 max-w-full',
              shouldShowTooltip ? 'overflow-visible' : 'overflow-hidden',
            )}
            // Collapsed rail always shows app-group flyouts (no parent accordion chrome).
            value={shouldShowTooltip ? 'applications' : accordionValue}
            onValueChange={shouldShowTooltip ? undefined : setAccordionValue}
          >
            <AccordionItem
              value="applications"
              className={cn(
                'w-full min-w-0 max-w-full border-none',
                shouldShowTooltip ? 'overflow-visible' : 'overflow-hidden',
              )}
            >
              {!shouldShowTooltip ? (
                <div className="flex min-w-0 w-full items-center gap-0.5">
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <SidebarAccordionTrigger
                      isCollapsed={isCollapsed}
                      isMobile={isMobile}
                      tooltipLabel={applicationsLabel}
                      tooltipSide={tooltipSide}
                    >
                      <div
                        className={cn(
                          'flex min-h-[1.5em] min-w-0 items-center overflow-hidden',
                          showApplicationsLabel
                            ? 'min-w-0 flex-1 justify-start gap-2 text-start'
                            : 'justify-center',
                        )}
                      >
                        <LayoutGrid className={SIDEBAR_NAV_ICON} />
                        {showApplicationsLabel ? (
                          <span className={SIDEBAR_ACCORDION_HEADER_LABEL}>{applicationsLabel}</span>
                        ) : null}
                      </div>
                    </SidebarAccordionTrigger>
                  </div>
                  {showApplicationsLabel ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="me-1 h-7 w-7 shrink-0 rounded-full opacity-70 hover:opacity-100"
                      title="Refresh applications"
                      aria-label="Refresh applications"
                      disabled={showNavLoading || navRefreshing}
                      onClick={() => {
                        void handleRefreshNav();
                      }}
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', navRefreshing && 'animate-spin')} />
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <AccordionContent
                className={cn(
                  'overflow-visible pe-0 pb-1.5 pt-0.5',
                  shouldShowTooltip && SIDEBAR_COLLAPSED_ACCORDION_CONTENT,
                )}
              >
              {showNavAclUnavailable ? (
                <div
                  className={cn(
                    'mb-2 mt-1 space-y-2 px-2 py-2 text-xs text-slate-500 dark:text-slate-400',
                    !shouldShowTooltip && SIDEBAR_NAV_NESTED_LEVEL_1,
                  )}
                >
                  {showApplicationsLabel ? (
                    <>
                      <p>Applications temporarily unavailable. Retry shortly.</p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        disabled={navRefreshing}
                        onClick={() => {
                          void handleRefreshNav();
                        }}
                      >
                        <RefreshCw className={cn('me-1 h-3.5 w-3.5', navRefreshing && 'animate-spin')} />
                        Retry
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Retry loading applications"
                      aria-label="Retry loading applications"
                      disabled={navRefreshing}
                      onClick={() => {
                        void handleRefreshNav();
                      }}
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', navRefreshing && 'animate-spin')} />
                    </Button>
                  )}
                </div>
              ) : null}
              <AnimatePresence mode="wait">
                {isAccordionOpen && !showNavAclUnavailable && (
                  <motion.nav
                    key="applications-nav"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className={cn(
                      'min-w-0 w-full max-w-full overflow-hidden',
                      !shouldShowTooltip && SIDEBAR_NAV_NESTED_LEVEL_1,
                    )}
                  >
                    {(() => {
                      const flatGroup =
                        groupedSchemas.length === 1 &&
                        groupedSchemas[0] &&
                        'flatFirstLevel' in groupedSchemas[0]
                          ? groupedSchemas[0]
                          : null;

                      const renderSchemaLink = (
                        schema: FormSchema,
                        schemaIndex: number,
                        options?: { nestedInOpenGroup?: boolean; forceExpanded?: boolean },
                      ) => {
                        const pluralName = getSchemaTranslatedPluralName(
                          schema,
                          language,
                          schema.plural_name ?? '',
                        );
                        return (
                          <SidebarApplicationSchemaLink
                            key={schema.id}
                            href={`/page/${schema.id}`}
                            label={pluralName}
                            labelContent={
                              searchQuery?.trim()
                                ? renderHighlightedText(
                                    pluralName,
                                    searchQuery.trim(),
                                    SIDEBAR_HIGHLIGHT_CLASS,
                                  )
                                : undefined
                            }
                            iconName={schema.icon}
                            isActive={isSchemaActive(schema.id)}
                            isCollapsed={options?.forceExpanded ? false : isCollapsed}
                            isMobile={options?.forceExpanded ? true : isMobile}
                            tooltipSide={tooltipSide}
                            onNavigate={() => {
                              if (options?.forceExpanded) closeCollapsedFlyout();
                              onNavigate?.();
                            }}
                            animationIndex={schemaIndex}
                            nestedInOpenGroup={options?.nestedInOpenGroup ?? false}
                            isDraft={isSchemaDraftForTenant(schema, effectiveTenantId)}
                          />
                        );
                      };

                      const groupIcon = (group: (typeof groupedSchemas)[number]) =>
                        group.icon || group.application?.icon ? (
                          <IconRenderer
                            iconName={group.icon || group.application?.icon}
                            className={cn('shrink-0', SIDEBAR_NAV_ICON)}
                          />
                        ) : group.key === UNGROUPED_APP_ID ? (
                          <Package className={SIDEBAR_NAV_ICON} />
                        ) : (
                          <LayoutGrid className={SIDEBAR_NAV_ICON} />
                        );

                      if (flatGroup && 'schemas' in flatGroup && flatGroup.schemas) {
                        // Collapsed: individual icon tiles — no truncated group shell.
                        return (
                          <div
                            className={cn(
                              'mt-1 min-w-0 w-full max-w-full',
                              shouldShowTooltip
                                ? cn(SIDEBAR_COLLAPSED_APP_GROUPS_STACK, 'overflow-visible')
                                : cn(SIDEBAR_NAV_ITEM_STACK, 'overflow-hidden'),
                            )}
                          >
                            {flatGroup.schemas.map((schema, schemaIndex) =>
                              renderSchemaLink(schema, schemaIndex),
                            )}
                          </div>
                        );
                      }

                      // Collapsed rail: one icon per app group → labeled flyout (not an inline stack).
                      if (shouldShowTooltip) {
                        return (
                          <div className={cn('mt-1', SIDEBAR_COLLAPSED_APP_GROUPS_STACK)}>
                            {groupedSchemas.map((group, groupIndex) => (
                              <motion.div
                                key={group.key}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{
                                  duration: 0.35,
                                  delay: groupIndex * 0.03,
                                  ease: 'easeIn',
                                }}
                                className="flex justify-center"
                              >
                                <SidebarCollapsedFlyout
                                  label={group.name}
                                  side={tooltipSide}
                                  isActive={isApplicationGroupActive(group.key)}
                                  open={collapsedFlyoutKey === group.key}
                                  onOpenChange={(open) =>
                                    setCollapsedFlyoutKey(open ? group.key : null)
                                  }
                                  trigger={groupIcon(group)}
                                >
                                  {group.schemas.map((schema, schemaIndex) =>
                                    renderSchemaLink(schema, schemaIndex, {
                                      forceExpanded: true,
                                    }),
                                  )}
                                </SidebarCollapsedFlyout>
                              </motion.div>
                            ))}
                          </div>
                        );
                      }

                      return (
                        <Accordion
                          type="multiple"
                          className={cn('w-full min-w-0 max-w-full', SIDEBAR_NAV_ITEM_STACK)}
                          value={Array.from(openApplicationGroups)}
                          onValueChange={handleMultipleApplicationGroupsChange}
                        >
                          {groupedSchemas.map((group, groupIndex) => {
                            const isGroupOpen = openApplicationGroups.has(group.key);
                            return (
                              <motion.div
                                key={group.key}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{
                                  duration: 0.35,
                                  delay: groupIndex * 0.03,
                                  ease: 'easeIn',
                                }}
                                className="min-w-0 w-full max-w-full overflow-hidden"
                              >
                                <AccordionItem
                                  value={group.key}
                                  className="min-w-0 w-full max-w-full border-none"
                                >
                                  <SidebarApplicationGroupTrigger
                                    tooltipLabel={group.name}
                                    label={
                                      searchQuery?.trim()
                                        ? renderHighlightedText(
                                            group.name,
                                            searchQuery.trim(),
                                            SIDEBAR_HIGHLIGHT_CLASS,
                                          )
                                        : group.name
                                    }
                                    icon={groupIcon(group)}
                                    isCollapsed={isCollapsed}
                                    isMobile={isMobile}
                                    tooltipSide={tooltipSide}
                                    nestedInOpenGroup={false}
                                    isActive={isApplicationGroupActive(group.key)}
                                  />
                                  <AccordionContent className="min-w-0 overflow-visible pe-0 pb-1.5 pt-0.5">
                                    {isGroupOpen ? (
                                      <AnimatePresence mode="wait">
                                        <motion.div
                                          key={`group-${group.key}`}
                                          initial={{ opacity: 0 }}
                                          animate={{ opacity: 1 }}
                                          exit={{ opacity: 0 }}
                                          transition={{ duration: 0.2 }}
                                          className={cn(
                                            'mt-0.5 min-w-0 w-full max-w-full overflow-hidden',
                                            SIDEBAR_NAV_NESTED_LEVEL_2,
                                          )}
                                        >
                                          {group.schemas.map((schema, schemaIndex) =>
                                            renderSchemaLink(schema, schemaIndex),
                                          )}
                                        </motion.div>
                                      </AnimatePresence>
                                    ) : null}
                                  </AccordionContent>
                                </AccordionItem>
                              </motion.div>
                            );
                          })}
                        </Accordion>
                      );
                    })()}
                </motion.nav>
              )}
            </AnimatePresence>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      ) : (
        // Placeholder during SSR to maintain layout
        <div className="w-full">
          <div className="px-3 py-2 text-slate-600 dark:text-slate-300">
            <div className={cn(
              "flex items-center flex-1 min-h-[1.5em] min-w-0 overflow-hidden text-start",
              isCollapsed && !isMobile ? "justify-center" : "gap-2 justify-start"
            )}>
              <LayoutGrid className={SIDEBAR_NAV_ICON} />
              {(!isCollapsed || isMobile) && (
                <span className={SIDEBAR_ACCORDION_HEADER_LABEL}>{applicationsLabel}</span>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </TooltipProvider>
  );
};

SidebarNavigationDynamic.displayName = 'SidebarNavigationDynamic';

