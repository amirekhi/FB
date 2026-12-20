// Dynamic Info Card Component
// Renders key-value information cards for detail pages

'use client';

import { motion } from 'framer-motion';
import React from 'react';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL, getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import {
  entitySystemFieldKindFromName,
  resolveEntitySystemFieldLabel,
} from '@/gradian-ui/shared/utils/entity-system-field-label';
import { getSectionTranslatedTitle, getSectionTranslatedDescription } from '@/gradian-ui/schema-manager/utils/schema-utils';
import {
  resolveSchemaFieldLabel,
  resolveDisplayLabel,
  isTranslationArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { resolveFieldById } from '../../form-builder/form-elements/utils/field-resolver';
import { CardContent, CardHeader, CardTitle, CardWrapper } from '../card/components/CardWrapper';
import { DetailPageSection, FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '../../shared/utils';
import { isBadgeSection, getBadgeFields } from '../../schema-manager/utils/badge-utils';
import { BadgeViewer } from '../../form-builder/form-elements/utils/badge-viewer';
import { CopyContent } from '../../form-builder/form-elements/components/CopyContent';
import { ForceIcon } from '../../form-builder/form-elements/components/ForceIcon';
import { TestDataIcon } from '../../form-builder/form-elements/components/TestDataIcon';
import { getForceIconRowProps } from '../../form-builder/form-elements/utils/force-group-badge.util';
import { formatFieldValue } from '../table/utils/field-formatters';
import { FormulaDisplay } from '@/gradian-ui/form-builder/form-elements/components/FormulaDisplay';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { MarkdownViewer } from '@/gradian-ui/data-display/markdown/components/MarkdownViewer';
import {
  isEvaluationSnapshotField,
  JsonFieldViewTrigger,
} from '@/gradian-ui/data-display/table/components/JsonFieldViewDialog';
import { GraphViewer } from '@/domains/graph-designer/components/GraphViewer';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { graphSidebarSchemaFromFieldConfig } from '@/gradian-ui/form-builder/form-elements/components/GraphInput';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';
import {
  isWhiteboardDisplayField,
  resolveWhiteboardDisplayId,
  WHITEBOARD_VIEWER_DETAIL_HEIGHT,
} from '@/gradian-ui/data-display/components/WhiteboardFieldDisplay';
import { WhiteboardViewer } from '@/domains/whiteboard/components/WhiteboardViewer';
import { resolveApiKeyDisplayValue } from '@/gradian-ui/shared/utils/api-key-utils';
import {
  DETAIL_PAGE_CARD_CLASS,
  DETAIL_PAGE_CARD_HEADER_CLASS,
} from './DetailPageHeroBanner';
import { isMarkdownDisplayField } from '@/gradian-ui/data-display/utils/markdown-display-field.util';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

/** Taller preview on detail cards (table/compact viewers use 280px). */
const GRAPH_VIEWER_DETAIL_HEIGHT = 'min(65vh, 640px)';

const GRID_COLUMNS = 4;

/** Components that span all grid columns on md+ breakpoints. */
const FULL_WIDTH_COMPONENTS = [
  'description',
  'textarea',
  'graph',
  'whiteboard',
  'whiteboard-scene',
  'key-value',
  'key-value-input',
  'keyvalue',
  'keyvalueinput',
] as const;

/** Components that span half the grid (2 of 4 columns) on md+ breakpoints. */
const HALF_WIDTH_COMPONENTS = ['list'] as const;

function normalizeInfoCardComponentType(component?: string): string {
  const id = (component || '').trim().toLowerCase().replace(/_/g, '-');
  if (id === 'list-input') return 'list';
  return id;
}

function isKeyValueFieldComponent(component?: string): boolean {
  const key = normalizeInfoCardComponentType(component);
  return (
    key === 'key-value' ||
    key === 'key-value-input' ||
    key === 'keyvalue' ||
    key === 'keyvalueinput'
  );
}

/** Display options for detail/info card field values. */
const INFO_CARD_FIELD_DISPLAY_OPTIONS = {
  barcodeInitialCollapsed: false,
  keyValueCompact: false,
  keyValueDensity: 'table' as const,
  keyValueTableVariant: 'minimal' as const,
  hideKeyValueEditor: true,
  sliderDensity: 'card' as const,
  whiteboardInlineViewer: true,
  /** Larger thumbnails on detail pages; click still opens gallery lightbox. */
  imageImgClassName: 'max-h-40 max-w-full',
};

const SYSTEM_ROLE_LABEL_KEYS: Record<string, string> = {
  duedate: TRANSLATION_KEYS.LABEL_DUE_DATE,
  startdate: TRANSLATION_KEYS.LABEL_START_DATE,
};

const SYSTEM_FIELD_NAME_LABEL_KEYS: Record<string, string> = {
  startDate: TRANSLATION_KEYS.LABEL_START_DATE,
  dueDate: TRANSLATION_KEYS.LABEL_DUE_DATE,
};

function resolveInfoCardFieldLabel(
  field: {
    name?: string;
    label?: unknown;
    role?: string;
    translations?: unknown;
  },
  schema: { singular_name?: string; singular_name_translations?: Array<Record<string, string>> } | null | undefined,
  language: string,
  defaultLang: string,
): string {
  const kind =
    entitySystemFieldKindFromName(field.name) ??
    entitySystemFieldKindFromName(field.role);
  if (kind) {
    return resolveEntitySystemFieldLabel(kind, schema, language, defaultLang);
  }

  const roleKey = field.role
    ? SYSTEM_ROLE_LABEL_KEYS[String(field.role).toLowerCase()]
    : undefined;
  if (roleKey) {
    return getT(roleKey, language, defaultLang);
  }

  const nameKey = field.name ? SYSTEM_FIELD_NAME_LABEL_KEYS[field.name] : undefined;
  if (nameKey) {
    return getT(nameKey, language, defaultLang);
  }

  return (
    resolveSchemaFieldLabel(
      {
        label: field.label as string | Array<Record<string, string>> | undefined,
        translations: field.translations as Array<Record<string, string>> | undefined,
      },
      language,
      defaultLang,
    ) ||
    (typeof field.label === 'string' ? field.label : field.name ?? '')
  );
}

function getFieldColSpan(field: { component?: string; role?: string; colSpan?: number; name?: string; type?: string }): 1 | 2 | 4 {
  const componentId = normalizeInfoCardComponentType(field.component);
  if (
    isMarkdownDisplayField(field) ||
    isWhiteboardDisplayField(field) ||
    (FULL_WIDTH_COMPONENTS as readonly string[]).includes(componentId) ||
    field.role === 'description'
  ) {
    return GRID_COLUMNS;
  }
  if ((HALF_WIDTH_COMPONENTS as readonly string[]).includes(componentId)) {
    return 2;
  }
  if (typeof field.colSpan === 'number') {
    if (field.colSpan >= GRID_COLUMNS) return GRID_COLUMNS;
    if (field.colSpan >= 2) return 2;
  }
  return 1;
}

function getFieldColSpanClass(field: { component?: string; role?: string; colSpan?: number }): string {
  const span = getFieldColSpan(field);
  switch (span) {
    case 4:
      return 'col-span-1 @md:col-span-4';
    case 2:
      return 'col-span-1 @md:col-span-2';
    default:
      return 'col-span-1';
  }
}

function toMarkdownViewerContent(
  value: unknown,
  language: string,
  defaultLang: string,
): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (isTranslationArray(value) || (Array.isArray(value) && value.length > 0)) {
    const resolved = resolveDisplayLabel(value, language, defaultLang);
    if (resolved) return resolved;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** Smooth modern hover: gentle lift + soft highlight, RTL-aware inline direction. */
const FIELD_HOVER_CLASS =
  'rounded-lg -mx-1 px-1 py-0.5 transform-gpu transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:translate-x-[0.5px] rtl:hover:-translate-x-[0.5px] hover:bg-slate-50/85 dark:hover:bg-slate-700/28';

export interface DynamicInfoCardSyntheticField {
  id: string;
  name: string;
  label: string;
  component: string;
  value: unknown;
  includeTime?: boolean;
  icon?: string;
  canCopy?: boolean;
}

export interface DynamicInfoCardProps {
  section: DetailPageSection;
  schema: FormSchema;
  data: any;
  index?: number;
  disableAnimation?: boolean;
  className?: string;
  /**
   * When set, renders these fields instead of resolving `section.fieldIds` from the schema.
   * Used for detail-page metadata keys that exist on entity data but not on the schema.
   */
  syntheticFields?: DynamicInfoCardSyntheticField[];
  /** Optional content-type field overlay map; hidden fields are skipped. */
  contentTypeFieldUi?: Record<string, { hidden?: boolean }> | undefined;
}


/**
 * Get field value from data, handling nested paths
 */
const getFieldValue = (field: any, data: any): any => {
  if (!field || !data) return null;

  // Handle source path if specified
  if (field.source) {
    // SECURITY: Use safe path access from security utility to prevent prototype pollution
    const { safeGetByPath } = require('@/gradian-ui/shared/utils/security-utils');
    const value = safeGetByPath(data, field.source);
    return value ?? null;
  }

  // Handle compute function if specified
  if (field.compute && typeof field.compute === 'function') {
    return field.compute(data);
  }

  // API key fields: masked preview from GET when apiKey is stripped
  if ((field.component || '').toString().toLowerCase() === 'apikey') {
    return resolveApiKeyDisplayValue(field.name, data, data[field.name]) ?? null;
  }

  // Default: use field name
  return data[field.name];
};

export const DynamicInfoCard: React.FC<DynamicInfoCardProps> = ({
  section,
  schema,
  data,
  index = 0,
  disableAnimation = false,
  className,
  syntheticFields,
  contentTypeFieldUi,
}) => {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const isRtl = isRTL(language);
  const sectionTitle = getSectionTranslatedTitle(
    section,
    language ?? defaultLang,
    typeof section.title === 'string' ? section.title : section.id
  );
  const sectionDescription = getSectionTranslatedDescription(
    section,
    language ?? defaultLang,
    typeof section.description === 'string' ? (section.description ?? '') : ''
  );

  const gap = 4 as 2 | 3 | 4 | 6;

  // Define cardClasses early so it can be used in early returns
  // Note: colSpan is now handled at the parent grid container level in DynamicDetailPageRenderer
  const cardClasses = cn(className);

  // Resolve fields by IDs; translate labels from field.translations or field.label
  const fields = syntheticFields?.length
    ? syntheticFields.map((field) => ({
        ...field,
        value: field.value ?? data?.[field.name],
        label: resolveInfoCardFieldLabel(field, schema, language ?? defaultLang, defaultLang),
      }))
    : (section.fieldIds || [])
        .map((fieldId) => {
          const field = resolveFieldById(schema, fieldId);
          if (!field || (field as { inactive?: boolean }).inactive === true) return null;
          const fieldName = typeof field.name === 'string' ? field.name : String(fieldId);
          if (contentTypeFieldUi?.[fieldName]?.hidden === true) return null;

          const value = getFieldValue(field, data);
          const resolvedLabel = resolveInfoCardFieldLabel(field, schema, language ?? defaultLang, defaultLang);
          return {
            ...field,
            value,
            label: resolvedLabel,
            icon: field.icon,
          };
        })
        .filter(Boolean);

  // Handle badge sections using BadgeViewer for maintainability
  if (!syntheticFields?.length && isBadgeSection(section, schema)) {
    // Collect badge fields and their values
    const badgeFieldData: Array<{ field: any; value: any }> = [];
    
    if (section.fieldIds && section.fieldIds.length > 0) {
      // Get fields from section fieldIds
      section.fieldIds.forEach(fieldId => {
        const field = resolveFieldById(schema, fieldId);
        if (field && field.role === 'badge') {
          const value = getFieldValue(field, data);
          if (value !== null && value !== undefined && value !== '' && 
              (Array.isArray(value) ? value.length > 0 : true)) {
            badgeFieldData.push({ field, value });
          }
        }
      });
    } else {
      // Get all badge fields from schema
      const allBadgeFields = getBadgeFields(schema);
      allBadgeFields.forEach(field => {
        const value = getFieldValue(field, data);
        if (value !== null && value !== undefined && value !== '' && 
            (Array.isArray(value) ? value.length > 0 : true)) {
          badgeFieldData.push({ field, value });
        }
      });
    }
    
    if (badgeFieldData.length > 0) {
      // Combine all badge values into a single array
      const allBadgeValues: any[] = [];
      const allOptions = new Map<string, any>(); // Track all options from all fields
      
      badgeFieldData.forEach(({ field, value }) => {
        const values = Array.isArray(value) ? value : [value];
        allBadgeValues.push(...values);
        
        // Collect options from all fields for label/icon/color resolution
        if (field.options && Array.isArray(field.options)) {
          field.options.forEach((opt: any) => {
            if (!allOptions.has(opt.value)) {
              allOptions.set(opt.value, opt);
            }
          });
        }
      });
      
      // Create a virtual combined field with all options
      const combinedField: any = {
        id: 'combined-badges',
        name: 'badges',
        role: 'badge',
        options: Array.from(allOptions.values()),
        type: 'checkbox'
      };
      
      return (
        <motion.div
          initial={disableAnimation ? false : { opacity: 0, y: 20 }}
          animate={disableAnimation ? false : { opacity: 1, y: 0 }}
          transition={disableAnimation ? {} : {
            duration: 0.3,
            delay: index * 0.1
          }}
          className={cardClasses}
          dir={isRtl ? 'rtl' : undefined}
        >
          <CardWrapper
            config={{
              id: section.id,
              name: sectionTitle,
              styling: {
                variant: 'default',
                size: 'md'
              }
            }}
            className={DETAIL_PAGE_CARD_CLASS}
          >
            <CardHeader className={DETAIL_PAGE_CARD_HEADER_CLASS}>
              <div className="flex items-center gap-2" dir="auto">
                <CardTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-100 leading-normal py-0.5">{sectionTitle}</CardTitle>
                <ForceIcon
                  isForce={data?.isForce === true}
                  size="sm"
                  {...getForceIconRowProps(data as Record<string, unknown>)}
                />
                <TestDataIcon isTestData={data?.isTestData === true} size="sm" />
              </div>
              {sectionDescription && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5" dir="auto">{sectionDescription}</p>
              )}
            </CardHeader>
            <CardContent>
              <BadgeViewer
                field={combinedField}
                value={allBadgeValues}
                maxBadges={0}
                badgeVariant={section.badgeVariant ?? 'outline'}
                enforceVariant={Boolean(section?.badgeVariant)}
                animate={!disableAnimation}
                isItemClickable={
                  section.badgeClickable
                    ? (item) => Boolean(item.normalized?.id ?? item.id)
                    : () => false
                }
              />
            </CardContent>
          </CardWrapper>
        </motion.div>
      );
    }
    return null;
  }

  if (fields.length === 0) {
    return null;
  }

  const gridClasses = cn(
    'grid grid-cols-1 @md:grid-cols-2 @lg:grid-cols-4',
    gap === 2 && 'gap-2',
    gap === 3 && 'gap-3',
    gap === 4 && 'gap-4',
    gap === 6 && 'gap-6'
  );

  return (
    <motion.div
      initial={disableAnimation ? false : { opacity: 0, y: 20 }}
      animate={disableAnimation ? false : { opacity: 1, y: 0 }}
      transition={disableAnimation ? {} : {
        duration: 0.3,
        delay: index * 0.1
      }}
      className={cardClasses}
      dir={isRtl ? 'rtl' : undefined}
    >
      <CardWrapper
        config={{
          id: section.id,
          name: sectionTitle,
          styling: {
            variant: 'default',
            size: 'md'
          }
        }}
        className={DETAIL_PAGE_CARD_CLASS}
      >
        <CardHeader className={DETAIL_PAGE_CARD_HEADER_CLASS}>
          <div className="flex items-center gap-2" dir="auto">
            <CardTitle className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-100 leading-normal py-0.5">{sectionTitle}</CardTitle>
            <ForceIcon
              isForce={data?.isForce === true}
              size="sm"
              {...getForceIconRowProps(data as Record<string, unknown>)}
            />
            <TestDataIcon isTestData={data?.isTestData === true} size="sm" />
          </div>
          {sectionDescription && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5" dir="auto">{sectionDescription}</p>
          )}
        </CardHeader>
        <CardContent>
          {/* @container must wrap the grid — container-query variants cannot target the same element */}
          <div className="@container">
            <div className={gridClasses}>
            {fields.map((field: any) => {
              const componentId = normalizeInfoCardComponentType(field.component);
              const isKeyValue = isKeyValueFieldComponent(field.component);
              const isJson = field.component === 'json';
              const isList = componentId === 'list';
              const isGraph = field.component === 'graph';
              const isWhiteboard = isWhiteboardDisplayField(field);
              const isRating = field.component === 'rating' || field.role === 'rating';
              const isPicker = field.component === 'picker' || 
                               field.component === 'popup-picker' ||
                               field.component === 'popuppicker' ||
                               field.component === 'popup-picker-input' ||
                               field.component === 'pickerinput';
              const isMarkdownDisplay = isMarkdownDisplayField(field);
              const fieldClasses = cn(
                'space-y-1',
                getFieldColSpanClass(field),
                (isList || isPicker || isGraph || isWhiteboard || isMarkdownDisplay) && 'min-w-0 w-full'
              );
              
              // Graph: full-width tall viewer + link to designer in a new tab
              if (isGraph) {
                const gid = resolveGraphFieldId(field.value);
                const sidebarSchema = graphSidebarSchemaFromFieldConfig(field);
                const designerParams = new URLSearchParams();
                designerParams.set('viewMode', 'embedded');
                if (sidebarSchema) designerParams.set('schema', sidebarSchema);
                if (gid) designerParams.set('graphId', gid);
                const designerHref = gid
                  ? `/builder/graph-designer?${designerParams.toString()}`
                  : null;

                return (
                  <div
                    key={field.id}
                    className={fieldClasses}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label
                        dir="auto"
                        className="flex min-w-0 flex-1 text-sm font-medium text-slate-500 dark:text-slate-400 items-center gap-2"
                      >
                        {field.icon && (
                          <IconRenderer iconName={field.icon} className="h-4 w-4" />
                        )}
                        {field.label}
                      </label>
                      {designerHref && (
                        <Button variant="default" size="sm" className="shrink-0 shadow-sm" asChild>
                          <Link
                            href={designerHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            prefetch={false}
                          >
                            <ExternalLink className="h-3.5 w-3.5 me-1.5" aria-hidden />
                            Graph designer
                          </Link>
                        </Button>
                      )}
                    </div>
                    {!gid ? (
                      <div
                        className="text-sm text-slate-400 dark:text-slate-500 italic"
                        dir="auto"
                      >
                        —
                      </div>
                    ) : (
                      <div className="w-full min-w-0 max-w-full space-y-2">
                        <span className="block font-mono text-[11px] text-muted-foreground break-all">
                          {gid}
                        </span>
                        <GraphViewer
                          graphId={gid}
                          height={GRAPH_VIEWER_DETAIL_HEIGHT}
                          allowSelection={false}
                        />
                      </div>
                    )}
                  </div>
                );
              }

              // Whiteboard / whiteboard-scene: full-width viewer + open designer
              if (isWhiteboard) {
                const wid = resolveWhiteboardDisplayId(field, field.value, data);
                const designerHref = wid
                  ? `/builder/whiteboard-designer?whiteboardId=${encodeURIComponent(wid)}`
                  : null;
                const openDesignerLabel = getT(
                  TRANSLATION_KEYS.WHITEBOARD_OPEN_DESIGNER,
                  language,
                  defaultLang,
                );

                return (
                  <div key={field.id} className={fieldClasses}>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label
                        dir="auto"
                        className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400"
                      >
                        {field.icon && (
                          <IconRenderer iconName={field.icon} className="h-4 w-4" />
                        )}
                        {field.label}
                      </label>
                      {designerHref && (
                        <Button variant="default" size="sm" className="shrink-0 shadow-sm" asChild>
                          <Link
                            href={designerHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            prefetch={false}
                          >
                            <ExternalLink className="me-1.5 h-3.5 w-3.5" aria-hidden />
                            {openDesignerLabel}
                          </Link>
                        </Button>
                      )}
                    </div>
                    {!wid ? (
                      <div
                        className="text-sm italic text-slate-400 dark:text-slate-500"
                        dir="auto"
                      >
                        —
                      </div>
                    ) : (
                      <div className="w-full min-w-0 max-w-full">
                        <WhiteboardViewer
                          whiteboardId={wid}
                          height={WHITEBOARD_VIEWER_DETAIL_HEIGHT}
                        />
                      </div>
                    )}
                  </div>
                );
              }

              // Key-value: full-width table (headers once) or stacked pairs in card density
              if (isKeyValue) {
                return (
                  <div
                    key={field.id}
                    className={cn('col-span-1 @md:col-span-4 w-full min-w-0 space-y-2')}
                  >
                    <label
                      dir="auto"
                      className="w-full text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2"
                    >
                      {field.icon && (
                        <IconRenderer iconName={field.icon} className="h-4 w-4" />
                      )}
                      {field.label}
                    </label>
                    <div className="w-full min-w-0">
                      {formatFieldValue(field, field.value, data, false, undefined, schema, INFO_CARD_FIELD_DISPLAY_OPTIONS)}
                    </div>
                  </div>
                );
              }

              // JSON: evaluationSnapshot opens view-only dialog; other JSON stays inline
              if (isJson) {
                const isSnapshot = isEvaluationSnapshotField(field);
                let jsonValue = field.value;
                if (jsonValue !== null && jsonValue !== undefined && typeof jsonValue !== 'string') {
                  try {
                    jsonValue = JSON.stringify(jsonValue, null, 2);
                  } catch {
                    jsonValue = String(jsonValue);
                  }
                } else if (jsonValue === null || jsonValue === undefined) {
                  jsonValue = '';
                }

                return (
                  <div
                    key={field.id}
                    className={fieldClasses}
                  >
                    <label dir="auto" className="w-full text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2 mb-2">
                      {field.icon && (
                        <IconRenderer iconName={field.icon} className="h-4 w-4" />
                      )}
                      {field.label}
                    </label>
                    {isSnapshot ? (
                      <div className="mt-1">
                        <JsonFieldViewTrigger
                          value={field.value}
                          title={field.label || 'Evaluation Snapshot'}
                          variant="icon"
                          showEvaluationSummary
                          fallbackEvaluatedBy={(() => {
                            const pickId = (raw: unknown): string | undefined => {
                              if (typeof raw === 'string' && raw.trim()) return raw.trim();
                              if (Array.isArray(raw) && raw[0] && typeof raw[0] === 'object') {
                                const id = String((raw[0] as { id?: unknown }).id ?? '').trim();
                                return id || undefined;
                              }
                              return undefined;
                            };
                            return (
                              pickId(data?.updatedBy) ??
                              pickId(data?.createdBy) ??
                              pickId(data?.answeredBy)
                            );
                          })()}
                        />
                      </div>
                    ) : jsonValue ? (
                      <CodeViewer
                        code={jsonValue}
                        programmingLanguage="json"
                        title={field.label}
                        initialLineNumbers={10}
                        className="mt-2"
                      />
                    ) : (
                      <div className="text-sm text-slate-400 dark:text-slate-500 italic" dir="auto">No data</div>
                    )}
                  </div>
                );
              }
              
              // Rating: label and stars on one row with justify-between (inherit dir so RTL flips row)
              if (isRating) {
                return (
                  <div
                    key={field.id}
                    className={cn(fieldClasses, FIELD_HOVER_CLASS)}
                  >
                    <div className="flex items-center justify-between gap-4 w-full">
                      <label dir="auto" className="text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
                        {field.icon && (
                          <IconRenderer iconName={field.icon} className="h-4 w-4" />
                        )}
                        {field.label}
                      </label>
                      <div className="shrink-0" dir="auto">
                        {formatFieldValue(field, field.value, data, false, undefined, schema, INFO_CARD_FIELD_DISPLAY_OPTIONS)}
                      </div>
                    </div>
                  </div>
                );
              }

              // Long text / markdown: render with MarkdownViewer (description, textarea, markdown)
              if (isMarkdownDisplay) {
                const markdownContent = toMarkdownViewerContent(field.value, language, defaultLang);
                return (
                  <div
                    key={field.id}
                    className={fieldClasses}
                  >
                    <label dir="auto" className="w-full text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      {field.icon && (
                        <IconRenderer iconName={field.icon} className="h-4 w-4" />
                      )}
                      {field.label}
                    </label>
                    <div className="flex flex-col items-stretch gap-2 w-full min-w-0 bg-transparent">
                      {markdownContent ? (
                        <div
                          dir="auto"
                          className="w-full min-w-0 bg-transparent prose prose-sm dark:prose-invert max-w-none text-sm text-slate-900 dark:text-slate-200 [&_.space-y-4]:bg-transparent [&_article]:bg-transparent"
                        >
                          <MarkdownViewer
                            content={markdownContent}
                            showToggle={false}
                            isEditable={false}
                            showEndLine={false}
                          />
                        </div>
                      ) : (
                        <div className="text-sm text-slate-400 dark:text-slate-500 italic" dir="auto">
                          —
                        </div>
                      )}
                      {field.canCopy && markdownContent && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <CopyContent content={markdownContent} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={field.id}
                  className={cn(fieldClasses, FIELD_HOVER_CLASS)}
                >
                  <label dir="auto" className="w-full text-sm font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    {field.icon && (
                      <IconRenderer iconName={field.icon} className="h-4 w-4" />
                    )}
                    {field.label}
                  </label>
                  <div className={cn(
                    "flex items-center gap-2",
                    (isList || isPicker) && "flex-col items-stretch w-full"
                  )}>
                    <div
                      className={cn(
                      "text-sm text-slate-900 dark:text-slate-200 overflow-wrap-anywhere wrap-break-word",
                      (isList || isPicker) ? "w-full min-w-0" : "flex-1 min-w-0",
                    )}>
                      {field.component === 'formula' && field.formula ? (
                        <FormulaDisplay field={field} data={data} schema={schema} />
                      ) : (
                        formatFieldValue(field, field.value, data, false, undefined, schema, {
                          ...INFO_CARD_FIELD_DISPLAY_OPTIONS,
                          aiResponseCompact: false,
                        })
                      )}
                    </div>
                    {field.canCopy && field.value && field.value !== '' && field.component !== 'formula' && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <CopyContent content={typeof field.value === 'string' || typeof field.value === 'number' ? field.value : JSON.stringify(field.value)} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </CardContent>
      </CardWrapper>
    </motion.div>
  );
};

DynamicInfoCard.displayName = 'DynamicInfoCard';

