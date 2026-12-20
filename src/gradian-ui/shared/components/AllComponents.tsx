'use client';

import React, { memo, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { FileText, Info, Layers, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/gradian-ui/shared/utils';
import { UI_PARAMS } from '@/gradian-ui/shared/configs/ui-config';
import {
  ALL_COMPONENTS,
  ComponentMeta,
  getComponentConfigSchema,
} from '@/gradian-ui/shared/components/component-registry';
import type { ComponentConfigField } from '@/gradian-ui/shared/components/component-registry';
import { IconBox, resolveIconBoxColor, Button } from '@/gradian-ui/form-builder/form-elements';
import { SearchInput } from '@/gradian-ui/form-builder/form-elements/components/SearchInput';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { Badge } from '@/gradian-ui/form-builder/form-elements/components/Badge';
import { Select } from '@/gradian-ui/form-builder/form-elements/components/Select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button as UIButton } from '@/components/ui/button';
import { HierarchyExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { safeRouterReplace } from '@/gradian-ui/shared/utils/safe-router-refresh';

const CATALOG_TRAY =
  'overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/90 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.22)] dark:border-slate-700/70 dark:bg-slate-900/80';

const COMPONENT_CARD_SHELL =
  'group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-gradient-to-br from-slate-50/80 via-white to-violet-50/30 shadow-[0_14px_36px_-24px_rgba(15,23,42,0.28)] transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_22px_48px_-26px_rgba(15,23,42,0.35)] dark:border-slate-700/70 dark:from-slate-950/60 dark:via-slate-900 dark:to-violet-950/20';

const CATEGORY_ACCORDION_ITEM =
  'rounded-2xl border border-slate-200/80 bg-white/60 shadow-sm overflow-hidden dark:border-slate-700/80 dark:bg-slate-900/40 data-[state=open]:border-violet-200/60 dark:data-[state=open]:border-violet-500/20';

type ComponentCatalogCardProps = {
  comp: ComponentMeta;
  index: number;
  catalogQuery: string;
  onOpenDetails: (comp: ComponentMeta) => void;
};

const ComponentCatalogCard = memo(function ComponentCatalogCard({
  comp,
  index,
  catalogQuery,
  onOpenDetails,
}: ComponentCatalogCardProps) {
  const animationDelay = Math.min(
    index * UI_PARAMS.CARD_INDEX_DELAY.STEP,
    UI_PARAMS.CARD_INDEX_DELAY.MAX,
  );
  const iconColor = resolveIconBoxColor(comp.color || 'violet');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: animationDelay, ease: 'easeOut' }}
      className="relative h-full rounded-2xl"
    >
      <Card className={COMPONENT_CARD_SHELL}>
        <CardHeader className="relative z-10 flex-1 space-y-2 bg-transparent px-4 pb-2 pt-4">
          <div className="flex items-start gap-2.5">
            {comp.icon ? (
              <IconBox
                name={comp.icon}
                variant="filled"
                size="md"
                color={iconColor}
                className={!comp.color ? 'rounded-xl bg-violet-50 dark:bg-violet-500/10' : undefined}
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                <Layers className="h-5 w-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="truncate text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                  {renderHighlightedText(comp.label, catalogQuery)}
                </CardTitle>
                <Badge
                  variant="outline"
                  size="sm"
                  className="shrink-0 rounded-full border-0 bg-slate-100 px-2 py-0 text-[10px] font-mono text-slate-600 dark:bg-white/10 dark:text-slate-200"
                >
                  {renderHighlightedText(comp.id, catalogQuery)}
                </Badge>
              </div>
              {comp.description ? (
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {renderHighlightedText(comp.description, catalogQuery)}
                </p>
              ) : null}
              {comp.usecase ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Use case:</span>{' '}
                  {renderHighlightedText(comp.usecase, catalogQuery)}
                </p>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative z-10 flex flex-wrap items-center gap-2 bg-transparent px-4 pb-4 pt-0">
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => onOpenDetails(comp)}>
            <Info className="h-3.5 w-3.5" />
            Details
          </Button>
          {comp.demoUrl ? (
            <Button
              variant="primary"
              size="sm"
              className="gap-1.5 rounded-xl"
              onClick={() => window.open(comp.demoUrl, '_blank', 'noopener,noreferrer')}
            >
              <FileText className="h-3.5 w-3.5" />
              Demo
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </motion.div>
  );
});

export interface AllComponentsProps {
  /** Pass from server to avoid hydration mismatch (registry loads only on server). */
  initialComponents?: ComponentMeta[];
}

export const AllComponents: React.FC<AllComponentsProps> = ({ initialComponents }) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchFromUrl = searchParams.get('search') ?? '';
  const fallbackComponents = initialComponents ?? ALL_COMPONENTS;
  const demoUrlById = useMemo(() => {
    const map = new Map<string, string>();
    fallbackComponents.forEach((component) => {
      if (component.demoUrl) {
        map.set(component.id, component.demoUrl);
      }
    });
    return map;
  }, [fallbackComponents]);
  const withDemoUrlFallback = (items: ComponentMeta[]): ComponentMeta[] =>
    items.map((item) => ({
      ...item,
      demoUrl: item.demoUrl ?? demoUrlById.get(item.id),
    }));

  const [components, setComponents] = useState<ComponentMeta[]>(() =>
    withDemoUrlFallback(fallbackComponents)
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [catalogQuery, setCatalogQuery] = useState(searchFromUrl);
  const [hasDemoOnly, setHasDemoOnly] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const categories = useMemo(() => {
    const set = new Set<string>();
    components.forEach((c) => set.add(c.category));
    return ['all', ...Array.from(set)];
  }, [components]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    setCatalogQuery(searchFromUrl);
  }, [searchFromUrl]);

  useEffect(() => {
    const currentSearch = searchParams.get('search') ?? '';
    if (catalogQuery === currentSearch) return;

    const params = new URLSearchParams(searchParams.toString());
    if (catalogQuery) {
      params.set('search', catalogQuery);
    } else {
      params.delete('search');
    }

    const nextQuery = params.toString();
    safeRouterReplace(router, nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
  }, [catalogQuery, pathname, router, searchParams]);

  const filteredComponents = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    let base =
      selectedCategory === 'all' ? components : components.filter((c) => c.category === selectedCategory);
    if (hasDemoOnly) base = base.filter((c) => !!c.demoUrl);
    if (!q) return base;
    return base.filter((c) => {
      return (
        c.id.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        (c.category && c.category.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (c.usecase && c.usecase.toLowerCase().includes(q)) ||
        (c.directory && c.directory.toLowerCase().includes(q))
      );
    });
  }, [catalogQuery, selectedCategory, hasDemoOnly, components]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, ComponentMeta[]>();
    filteredComponents.forEach((c) => {
      if (!map.has(c.category)) map.set(c.category, []);
      map.get(c.category)!.push(c);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredComponents]);
  const categoryValues = useMemo(() => groupedByCategory.map(([cat]) => cat), [groupedByCategory]);
  const [expandedCategories, setExpandedCategories] = useState<string[]>(categoryValues);

  const categoryOptions = useMemo(
    () => categories.map((cat) => ({ id: cat, label: cat.replace(/-/g, ' ').toUpperCase() })),
    [categories]
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogComponent, setDialogComponent] = useState<ComponentMeta | null>(null);
  const openDetailsDialog = (comp: ComponentMeta) => {
    setDialogComponent(comp);
    setDialogOpen(true);
  };

  const dialogTypeConfigSchema = useMemo(
    () => (dialogComponent ? getComponentConfigSchema(dialogComponent.id) : undefined),
    [dialogComponent]
  );

  useEffect(() => {
    setComponents(withDemoUrlFallback(fallbackComponents));
  }, [fallbackComponents, demoUrlById]);

  useEffect(() => {
    setExpandedCategories((prev) => prev.filter((value) => categoryValues.includes(value)));
  }, [categoryValues]);

  const handleRefreshComponents = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/ui/components', {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch components (${response.status})`);
      }

      const payload = (await response.json()) as {
        success?: boolean;
        data?: ComponentMeta[];
      };

      if (!payload?.success || !Array.isArray(payload.data)) {
        throw new Error('Invalid components API response.');
      }

      setComponents(withDemoUrlFallback(payload.data));
    } catch (error) {
      console.error('Failed to refresh components catalog:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <section className={CATALOG_TRAY}>
      <div className="space-y-4 border-b border-slate-200/80 px-4 py-4 sm:px-5 dark:border-slate-700/80">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">Catalog</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Exported components in{' '}
              <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">@gradian-ui</code>
            </p>
          </div>
          <p className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            {filteredComponents.length} result{filteredComponents.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="min-w-0 flex-1">
            <SearchInput
              config={{
                name: 'components-search',
                placeholder: 'Search components, categories, and descriptions...',
              } as any}
              value={catalogQuery}
              onChange={setCatalogQuery}
              onClear={() => setCatalogQuery('')}
            />
          </div>
          <div className="w-full shrink-0 sm:w-48">
            <Select
              config={{ name: 'component-category', label: '', allowMultiselect: false } as any}
              options={categoryOptions}
              value={selectedCategory}
              onValueChange={(val) => setSelectedCategory(String(val))}
              placeholder="Select category"
            />
          </div>
          {mounted && (
            <div className="flex shrink-0 items-center gap-2">
              <Switch id="has-demo" checked={hasDemoOnly} onCheckedChange={setHasDemoOnly} />
              <Label
                htmlFor="has-demo"
                className="cursor-pointer whitespace-nowrap text-sm text-slate-700 dark:text-slate-300"
              >
                Live demos only
              </Label>
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2">
            <HierarchyExpandCollapseControls
              onExpandAll={() => setExpandedCategories(categoryValues)}
              onCollapseAll={() => setExpandedCategories([])}
              expandDisabled={
                categoryValues.length === 0 || expandedCategories.length === categoryValues.length
              }
              collapseDisabled={expandedCategories.length === 0}
              size="icon"
              variant="outline"
            />
            <UIButton
              type="button"
              variant="square"
              size="sm"
              onClick={handleRefreshComponents}
              disabled={isRefreshing}
              aria-label="Refresh components catalog"
              title="Refresh"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} />
            </UIButton>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5 sm:py-5">
        <Accordion
          type="multiple"
          className="space-y-4"
          value={expandedCategories}
          onValueChange={(value) => setExpandedCategories(value)}
        >
          {groupedByCategory.map(([category, comps]) => (
            <AccordionItem key={category} value={category} className={CATEGORY_ACCORDION_ITEM}>
              <AccordionTrigger className="px-4 py-3 hover:no-underline data-[state=open]:border-b data-[state=open]:border-slate-200/80 dark:data-[state=open]:border-slate-700/80">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {renderHighlightedText(category.replace(/-/g, ' '), catalogQuery)}
                  </span>
                  <Badge
                    variant="outline"
                    size="sm"
                    className="rounded-full border-0 bg-slate-100 px-2 py-0 text-[10px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-200"
                  >
                    {comps.length}
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="grid auto-rows-[minmax(11rem,auto)] grid-cols-1 gap-4 pt-3 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {comps.map((comp, compIndex) => (
                    <ComponentCatalogCard
                      key={comp.id}
                      comp={comp}
                      index={compIndex}
                      catalogQuery={catalogQuery}
                      onOpenDetails={openDetailsDialog}
                    />
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          {dialogComponent ? (
            <>
              <DialogHeader>
                <div className="flex items-start gap-3 h-full">
                  {dialogComponent.icon ? (
                    <IconBox
                      name={dialogComponent.icon}
                      variant="filled"
                      size="lg"
                      color={resolveIconBoxColor(dialogComponent.color || 'gray')}
                      className={!dialogComponent.color ? 'bg-slate-100 dark:bg-slate-700' : undefined}
                    />
                  ) : null}
                  <div className="min-w-0">
                    <DialogTitle>{dialogComponent.label}</DialogTitle>
                    <DialogDescription>
                      <span className="uppercase text-slate-500 dark:text-slate-400">{dialogComponent.category}</span>
                      <span className="mx-2">·</span>
                      <code className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        {dialogComponent.id}
                      </code>
                      {dialogComponent.demoUrl ? (
                        <>
                          <span className="mx-2">·</span>
                          <a
                            href={dialogComponent.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-violet-600 dark:text-violet-400 hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Demo
                          </a>
                        </>
                      ) : null}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="overflow-y-auto flex-1 space-y-4 pr-2 -me-2">
                {dialogComponent.description ? (
                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Description
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{dialogComponent.description}</p>
                  </section>
                ) : null}
                {dialogComponent.usecase ? (
                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Use case
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{dialogComponent.usecase}</p>
                  </section>
                ) : null}
                {/* Source directory intentionally hidden to reduce noise */}
                {dialogTypeConfigSchema?.fields?.length ? (
                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                      Config schema
                    </h4>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/80 text-left">
                            <th className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">Field</th>
                            <th className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">Type</th>
                            <th className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">Description</th>
                            <th className="px-3 py-2 font-medium text-slate-700 dark:text-slate-200">Default</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(dialogTypeConfigSchema.fields as ComponentConfigField[]).map((field, idx) => (
                            <tr
                              key={field.name}
                              className={cn(
                                'border-t border-slate-200 dark:border-slate-700',
                                idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-800/30'
                              )}
                            >
                              <td className="px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200">
                                {field.name}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{field.type}</td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400 max-w-[200px]">
                                {field.description ?? '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                                {field.options?.length
                                  ? `One of: ${field.options.map((o) => String(o.value)).join(', ')}`
                                  : field.defaultValue !== undefined
                                    ? String(field.defaultValue)
                                    : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Number, min, max, step and select options are available in the schema.
                    </p>
                  </section>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
};

AllComponents.displayName = 'AllComponents';
