'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FormAlert } from '@/components/ui/form-alert';
import { Skeleton } from '@/components/ui/skeleton';
import { X } from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  resolveInheritedElevatedStack,
  useDialogElevatedHost,
  useDialogStackSize,
} from '@/components/ui/dialog';
import { getPageTitle } from '@/gradian-ui/data-display/components/detail-page-title.util';
import { DrawerDialog } from '@/gradian-ui/data-display/components/DrawerDialog';
import { EntityRecordCodeLink } from '@/gradian-ui/data-display/components/EntityRecordCodeLink';
import { EntityRowActionsCell } from '@/gradian-ui/data-display/components/EntityRowActionsCell';
import {
  hasEntityGraphAnalysisMenuItem,
  useEntityGraphAnalysisMenuProps,
} from '@/gradian-ui/data-display/graph-navigator';
import {
  resolveEntityCodeDisplayValue,
  resolveEntityRecordPageHref,
} from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { buildEntityRowMenuProps } from '@/gradian-ui/data-display/utils/build-entity-row-menu-props';
import { useMediaQuery } from '@/gradian-ui/shared/hooks/use-media-query';
import { useSharedSchemaRecordMutationAccess } from '@/gradian-ui/shared/hooks/use-shared-schema-record-mutation-access';
import { cn } from '@/gradian-ui/shared/utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import type { FormSchema, FormWizard } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import {
  getSchemaTranslatedSingularName,
  getSectionTranslatedTitle,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import {
  getDefaultLanguage,
  getT,
  resolveFromTranslationsArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import {
  getPrintSections,
  type PrintSectionItem,
} from '@/gradian-ui/printout/printout-schema/utils/get-print-sections';
import { SchemaPrintFieldValueOptionsProvider } from '@/gradian-ui/printout/printout-schema/context/SchemaPrintFieldValueOptionsContext';
import { SchemaPrintSection } from '@/gradian-ui/printout/printout-schema/components/SchemaPrintSection';
import { SchemaPrintSystemSection } from '@/gradian-ui/printout/printout-schema/components/SchemaPrintSystemSection';
import { useSchemaPrintData } from '@/gradian-ui/printout/printout-schema/hooks/useSchemaPrintData';

export interface DynamicCardSheetProps {
  isOpen: boolean;
  onClose: () => void;
  schemaId: string;
  entityId: string;
  /** Optional seed schema — fetched via client cache when omitted. */
  initialSchema?: FormSchema | null;
  title?: string;
  className?: string;
  overlayClassName?: string;
}

type WizardPrintGroup = {
  wizardId: string;
  title: string;
  items: PrintSectionItem[];
};

/** Transparent overlay — dimming/blur off; still catches outside click to dismiss. */
const SHEET_OVERLAY_CLASS = 'bg-transparent';

/**
 * Dark surfaces use the app charcoal stack (`DARK_BG_RAISED` / recessed / elevated) —
 * achromatic, no purple cast. Hex literals kept for Tailwind JIT.
 */
const SHEET_SURFACE_CLASS = cn(
  'bg-background text-foreground',
  'dark:border-white/[0.08] dark:!bg-[#111113] dark:text-slate-100',
);

/** Print shells default to bg-white — force charcoal recessed cards inside the sheet. */
const SHEET_PRINT_DARK_OVERRIDES = cn(
  'dark:[&_.schema-print-table-shell]:border-white/[0.08]',
  'dark:[&_.schema-print-table-shell]:!bg-[#161618]',
  'dark:[&_.print-system-section_.rounded-2xl]:border-white/[0.08]',
  'dark:[&_.print-system-section_.rounded-2xl]:!bg-[#161618]',
  'dark:[&_.print-field-label]:!text-slate-400',
  'dark:[&_.print-field-value-start]:!text-slate-100',
  'dark:[&_h2]:!text-slate-100',
);

function SheetHeaderCloseButton({ closeLabel }: { closeLabel: string }) {
  return (
    <div className="pointer-events-none absolute end-3 top-3 z-20">
      <SheetClose
        type="button"
        aria-label={closeLabel}
        className={cn(
          'pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full',
          'border border-slate-200/90 bg-white text-slate-600 shadow-sm',
          'transition-colors hover:bg-slate-50 hover:text-slate-900',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/50',
          'dark:border-white/10 dark:bg-[#1a1a1d] dark:text-slate-200',
          'dark:hover:bg-[#222226] dark:hover:text-white',
        )}
      >
        <X className="h-4 w-4" strokeWidth={2.25} aria-hidden />
      </SheetClose>
    </div>
  );
}

function getEffectiveWizards(schema: FormSchema): FormWizard[] {
  if (schema.wizards && schema.wizards.length > 0) {
    return [...schema.wizards].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return [{ id: '__default__', title: [{ en: 'Form' }], order: 0 }];
}

function groupPrintSectionsByWizard(
  schema: FormSchema,
  language: string,
  defaultLang: string,
): WizardPrintGroup[] {
  const sections = getPrintSections(schema);
  const wizards = getEffectiveWizards(schema);
  const firstWizardId = wizards[0]?.id ?? '__default__';
  const byWizard = new Map<string, PrintSectionItem[]>();

  for (const item of sections) {
    const wizardId =
      item.section.wizardId && wizards.some((w) => w.id === item.section.wizardId)
        ? item.section.wizardId
        : firstWizardId;
    const list = byWizard.get(wizardId) ?? [];
    list.push(item);
    byWizard.set(wizardId, list);
  }

  return wizards
    .map((wizard) => {
      const items = byWizard.get(wizard.id) ?? [];
      if (items.length === 0) return null;
      const title =
        resolveFromTranslationsArray(wizard.title, language, defaultLang) ||
        getSectionTranslatedTitle(
          { title: wizard.title as never },
          language,
          wizard.id,
        ) ||
        wizard.id;
      return { wizardId: wizard.id, title, items };
    })
    .filter((group): group is WizardPrintGroup => group != null);
}

function DynamicCardSheetSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('min-w-0 space-y-5', className)}
      data-test-id="dynamic-card-sheet-loading"
      aria-busy
      aria-live="polite"
    >
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className="h-7 w-28 rounded-full" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3 w-28 rounded-full" />
          <Skeleton className="h-7 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200/80 p-4 dark:border-white/10">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200/80 p-4 dark:border-white/10">
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-9 w-full rounded-xl" />
        <Skeleton className="h-9 w-4/5 rounded-xl" />
        <Skeleton className="h-9 w-3/5 rounded-xl" />
      </div>
    </div>
  );
}

function DynamicCardSheetBody({
  isOpen,
  onClose,
  schemaId,
  entityId,
  initialSchema,
  title,
  className,
  overlayClassName,
}: DynamicCardSheetProps & { initialSchema: FormSchema }) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const isMobile = useMediaQuery('(max-width: 639px)', false);
  const sheetSide = isRTL(language) ? 'left' : 'right';
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang) || 'Close';
  const dialogStackSize = useDialogStackSize();
  const elevatedHost = useDialogElevatedHost();
  // Sit above FormModal / nested dialogs when opened from an elevated host.
  const sheetElevation = resolveInheritedElevatedStack({
    elevated: true,
    host: elevatedHost ?? (dialogStackSize > 0 ? { elevated: true, elevatedStack: 1 } : null),
  });
  const { schema, entity, isSchemaLoading, isEntityLoading, error } = useSchemaPrintData(
    initialSchema,
    schemaId,
    entityId,
  );
  const {
    currentUserId: sharedSchemaCurrentUserId,
    bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
  } = useSharedSchemaRecordMutationAccess();
  const entityRecord = entity as Record<string, unknown> | null | undefined;
  const recordId = entity?.id != null ? String(entity.id).trim() : entityId;
  const graphAnalysisMenuProps = useEntityGraphAnalysisMenuProps(
    schema?.id ?? schemaId,
    recordId,
  );
  const hasGraphAnalysisMenu = hasEntityGraphAnalysisMenuItem(graphAnalysisMenuProps);

  const groups = useMemo(
    () => (schema ? groupPrintSectionsByWizard(schema, language ?? defaultLang, defaultLang) : []),
    [schema, language, defaultLang],
  );

  const headerSchema = schema ?? initialSchema;
  const schemaIconName =
    typeof headerSchema?.icon === 'string' && headerSchema.icon.trim()
      ? headerSchema.icon.trim()
      : null;
  const schemaSingularLabel = useMemo(() => {
    if (!headerSchema) return null;
    return getSchemaTranslatedSingularName(
      headerSchema,
      language ?? defaultLang,
      headerSchema.singular_name || headerSchema.name || 'Entity',
    );
  }, [headerSchema, language, defaultLang]);

  const displayTitle = useMemo(() => {
    if (title?.trim()) return title.trim();
    if (schema && entity) return getPageTitle(schema, entity, entityId);
    return getT(TRANSLATION_KEYS.LABEL_DETAILS, language, defaultLang) || 'Details';
  }, [title, schema, entity, entityId, language, defaultLang]);

  const recordCode =
    schema && entity
      ? resolveEntityCodeDisplayValue(schema, entity as Record<string, unknown>)
      : '';
  const showRecordId = Boolean(recordId) && recordId !== recordCode;
  const recordPageHref =
    schema && entity
      ? resolveEntityRecordPageHref(entity as Record<string, unknown>, schema)
      : undefined;

  const uiDir = isRTL(language) ? 'rtl' : 'ltr';

  const headerTitle = (
    <span className="inline-flex min-w-0 items-start gap-2.5 text-start">
      {schemaIconName ? (
        <span
          className={cn(
            'mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
            'border border-slate-200/90 bg-slate-50 text-slate-700',
            'dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-100',
          )}
          aria-hidden={!schemaSingularLabel}
          title={schemaSingularLabel ?? undefined}
        >
          <IconRenderer iconName={schemaIconName} className="h-4 w-4" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 space-y-0.5 text-start">
        {schemaSingularLabel ? (
          <span className="block text-start text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            {schemaSingularLabel}
          </span>
        ) : null}
        <span
          className={cn(
            'line-clamp-3 block min-w-0 select-text wrap-break-word text-start text-sm font-semibold leading-snug tracking-tight sm:line-clamp-2 sm:text-base',
            'text-slate-900 dark:text-slate-100',
          )}
          dir="auto"
          title={displayTitle}
        >
          {displayTitle}
        </span>
      </span>
    </span>
  );

  const headerDescription =
    recordCode || showRecordId ? (
      <span
        className="inline-flex max-w-full min-w-0 flex-wrap items-center justify-start gap-x-2 gap-y-1 text-start"
        data-test-id="dynamic-card-sheet-record-ids"
      >
        {recordCode ? (
          <EntityRecordCodeLink
            code={recordCode}
            href={recordPageHref}
            size="sm"
            stopPropagation
          />
        ) : null}
        {showRecordId ? (
          <EntityRecordCodeLink
            code={recordId}
            href={recordPageHref}
            size="sm"
            tone="muted"
            stopPropagation
          />
        ) : null}
      </span>
    ) : undefined;

  const actionsSchema = schema ?? initialSchema;
  const headerActions =
    actionsSchema && (recordId || hasGraphAnalysisMenu) ? (
      <div
        className="flex max-w-full flex-wrap items-center justify-end gap-1"
        data-test-id="dynamic-card-sheet-actions"
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <EntityRowActionsCell
          schema={actionsSchema}
          data={(entityRecord ?? { id: recordId }) as Record<string, unknown>}
          inlineActionIconDensity="compact"
          menuProps={{
            ...buildEntityRowMenuProps(actionsSchema, entityRecord ?? { id: recordId }, {
              minimalButtons: true,
              currentUserId: sharedSchemaCurrentUserId,
              bypassCreatorOwnership: sharedSchemaBypassCreatorOwnership,
              graphAnalysis: graphAnalysisMenuProps,
              viewHref: recordPageHref,
            }),
          }}
        />
      </div>
    ) : null;

  const loading = isSchemaLoading || isEntityLoading || !schema || !entity;
  const body = (
    <div
      data-test-id="dynamic-card-sheet"
      className="min-w-0 select-text space-y-5 text-start text-sm"
      dir={uiDir}
    >
      {error ? <FormAlert type="error" message={error} /> : null}
      {loading && !error ? <DynamicCardSheetSkeleton /> : null}
      {!loading && schema && entity ? (
        <SchemaPrintFieldValueOptionsProvider>
          <div
            key={language}
            className="min-w-0 space-y-6 text-start"
            data-test-id="dynamic-card-sheet-content"
          >
            <SchemaPrintSystemSection schema={schema} entity={entity} />
            {groups.map((group) => (
              <div key={group.wizardId} className="min-w-0 space-y-4 text-start">
                {groups.length > 1 || group.wizardId !== '__default__' ? (
                  <h2
                    className={cn(
                      'border-b border-slate-200/80 pb-2 text-start text-xs font-semibold uppercase tracking-[0.14em] text-slate-500',
                      'dark:border-white/10 dark:text-slate-400',
                    )}
                  >
                    {group.title}
                  </h2>
                ) : null}
                {group.items.map((item, index) => (
                  <SchemaPrintSection
                    key={item.section.id}
                    schema={schema}
                    entity={entity}
                    item={item}
                    index={index}
                  />
                ))}
              </div>
            ))}
          </div>
        </SchemaPrintFieldValueOptionsProvider>
      ) : null}
    </div>
  );

  if (isMobile) {
    return (
      <DrawerDialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={headerTitle}
        description={headerDescription}
        headerActions={headerActions}
        stackHeader
        alwaysDrawer
        drawerDirection="bottom"
        handlerPosition="top"
        drawerHeight="90dvh"
        overlayClassName={cn(SHEET_OVERLAY_CLASS, overlayClassName)}
        drawerClassName={cn(
          '!mx-auto !w-[min(100%,42rem)] !max-w-2xl',
          SHEET_SURFACE_CLASS,
          SHEET_PRINT_DARK_OVERRIDES,
          className,
        )}
        bodyClassName={cn(
          'select-text px-4 pb-5 pt-2 text-start text-sm sm:px-5',
          SHEET_SURFACE_CLASS,
          SHEET_PRINT_DARK_OVERRIDES,
        )}
        bodyDir={uiDir}
        bodyScrollable
        noDragOnContent
        showCloseButton={false}
        elevated={sheetElevation.elevated}
        elevatedStack={sheetElevation.elevatedStack}
      >
        {body}
      </DrawerDialog>
    );
  }

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        elevated={sheetElevation.elevated}
        side={sheetSide}
        overlayClassName={cn(SHEET_OVERLAY_CLASS, overlayClassName)}
        className={cn(
          // Keep `fixed` from sheetVariants — do not add `relative` (twMerge would drop fixed).
          'flex !h-[calc(100%-1rem)] w-full flex-col gap-0 p-0 text-start sm:!max-w-lg lg:!max-w-xl',
          '[&>button]:hidden',
          SHEET_SURFACE_CLASS,
          SHEET_PRINT_DARK_OVERRIDES,
          className,
        )}
        dir={uiDir}
      >
        <SheetHeaderCloseButton closeLabel={closeLabel} />
        <SheetHeader
          className={cn(
            'sticky top-0 z-10 shrink-0 space-y-2 border-b border-slate-200/80 px-5 pb-4 pe-14 pt-5 !text-start',
            SHEET_SURFACE_CLASS,
            'dark:border-white/10',
          )}
          dir={uiDir}
        >
          <div className="flex items-start justify-between gap-2">
            <SheetTitle className="min-w-0 flex-1 !text-start text-slate-900 dark:text-slate-100">
              {headerTitle}
            </SheetTitle>
            {headerActions}
          </div>
          {headerDescription ? (
            <SheetDescription asChild>
              <div className="!text-start text-sm text-slate-600 dark:text-slate-400">
                {headerDescription}
              </div>
            </SheetDescription>
          ) : (
            <SheetDescription className="sr-only">{displayTitle}</SheetDescription>
          )}
        </SheetHeader>
        <div
          className={cn(
            'modern-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 text-start',
            SHEET_SURFACE_CLASS,
            SHEET_PRINT_DARK_OVERRIDES,
          )}
          dir={uiDir}
        >
          {body}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Desktop: radix Sheet (full-height side panel).
 * Mobile: bottom DrawerDialog with top drag handle.
 */
export const DynamicCardSheet: React.FC<DynamicCardSheetProps> = (props) => {
  const { isOpen, schemaId, initialSchema = null, onClose } = props;
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const isMobile = useMediaQuery('(max-width: 639px)', false);
  const sheetSide = isRTL(language) ? 'left' : 'right';
  const dialogStackSize = useDialogStackSize();
  const elevatedHost = useDialogElevatedHost();
  const sheetElevation = resolveInheritedElevatedStack({
    elevated: true,
    host: elevatedHost ?? (dialogStackSize > 0 ? { elevated: true, elevatedStack: 1 } : null),
  });
  const [seedSchema, setSeedSchema] = useState<FormSchema | null>(initialSchema ?? null);

  useEffect(() => {
    if (initialSchema) setSeedSchema(initialSchema);
  }, [initialSchema]);

  useEffect(() => {
    if (!isOpen || !schemaId || initialSchema) return;
    let cancelled = false;
    void getSchemaWithClientCache(schemaId)
      .then((cached) => {
        if (!cancelled && cached) setSeedSchema(cached as FormSchema);
      })
      .catch(() => {
        /* keep prior seed */
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, schemaId, initialSchema]);

  if (!isOpen) return null;

  if (!seedSchema) {
    const fallbackTitle = getT(TRANSLATION_KEYS.LABEL_DETAILS, language) || 'Details';
    if (isMobile) {
      return (
        <DrawerDialog
          open={isOpen}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
          title={fallbackTitle}
          alwaysDrawer
          drawerDirection="bottom"
          handlerPosition="top"
          drawerHeight="90dvh"
          drawerClassName={cn(
            '!mx-auto !w-[min(100%,42rem)] !max-w-2xl',
            SHEET_SURFACE_CLASS,
          )}
          bodyClassName={cn('px-4 pb-5 pt-2', SHEET_SURFACE_CLASS)}
          bodyScrollable
          noDragOnContent
          showCloseButton={false}
          elevated={sheetElevation.elevated}
          elevatedStack={sheetElevation.elevatedStack}
        >
          <DynamicCardSheetSkeleton />
        </DrawerDialog>
      );
    }

    const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language) || 'Close';
    return (
      <Sheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent
          elevated={sheetElevation.elevated}
          side={sheetSide}
          overlayClassName={SHEET_OVERLAY_CLASS}
          className={cn(
            'flex !h-[calc(100%-1rem)] w-full flex-col gap-0 p-0 sm:!max-w-lg lg:!max-w-xl [&>button]:hidden',
            SHEET_SURFACE_CLASS,
          )}
        >
          <SheetHeaderCloseButton closeLabel={closeLabel} />
          <SheetHeader
            className={cn(
              'shrink-0 border-b border-slate-200/80 px-5 pb-4 pe-14 pt-5 !text-start',
              SHEET_SURFACE_CLASS,
              'dark:border-white/10',
            )}
            dir="auto"
          >
            <SheetTitle className="!text-start text-slate-900 dark:text-slate-100" dir="auto">
              {fallbackTitle}
            </SheetTitle>
            <SheetDescription className="sr-only" dir="auto">
              {fallbackTitle}
            </SheetDescription>
          </SheetHeader>
          <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-4', SHEET_SURFACE_CLASS)}>
            <DynamicCardSheetSkeleton />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return <DynamicCardSheetBody {...props} initialSchema={seedSchema} />;
};

DynamicCardSheet.displayName = 'DynamicCardSheet';
