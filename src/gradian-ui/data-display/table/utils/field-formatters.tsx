import React, { useState } from 'react';
import { Waypoints } from 'lucide-react';
import { formatCurrency, formatNumber } from '@/gradian-ui/shared/utils';
import {
  formatDisplayDateLikeTable,
  type DisplayDateFormatVariant,
} from '@/gradian-ui/data-display/table/utils/display-date-format';
import {
  BadgeViewer,
  getBadgeDisplayLabels,
} from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import type { BadgeItem } from '@/gradian-ui/form-builder/form-elements/utils/badge-viewer';
import { Badge } from '@/components/ui/badge';
import { Badge as FormBadge } from '@/gradian-ui/form-builder/form-elements/components/Badge';
import { IconRenderer, isValidLucideIcon } from '@/gradian-ui/shared/utils/icon-renderer';
import { getBadgeConfig } from '@/gradian-ui/form-builder/form-elements/utils/badge-utils';
import {
  ACTION_PRIORITY_BADGE,
  getActionPriorityLabel,
  isRiskActionPriorityField,
  normalizeActionPriority,
} from '@/gradian-ui/form-builder/form-elements/utils/action-priority-display.util';
import { getValidBadgeVariant } from '@/gradian-ui/data-display/utils/badge-variant-mapper';
import { resolveEntityTypeBadgeAppearance } from '@/gradian-ui/form-builder/form-elements/content-type-editor/entity-type-badge';
import { normalizeOptionArray } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { resolveCompanionFieldTranslations } from '@/gradian-ui/form-builder/form-elements/utils/role-field-display';
import {
  isTranslationArray,
  resolveFromTranslationsArray,
  resolveDisplayLabel,
  getT,
  getDefaultLanguage,
  resolveSchemaFieldLabel,
  resolveFieldOptionLabelById,
  resolveFieldTranslationLanguages,
  findSchemaFieldOption,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/constants';
import { describeScheduleFieldValue } from '@/gradian-ui/ai/platform/orchestration-bulk/utils/cron-schedule-i18n.util';
import { useLanguageStore } from '@/stores/language.store';
import {
  getDisplayStrings,
  getJoinedDisplayString,
  getPickerDisplayValue,
  renderRatingValue,
} from '../../utils/value-display';
import {
  getFieldsByRole,
  getValueByRole,
} from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';
import {
  isWhiteboardDisplayField,
  resolveWhiteboardDisplayId,
  WhiteboardFieldDisplay,
  WHITEBOARD_VIEWER_DETAIL_HEIGHT,
} from '@/gradian-ui/data-display/components/WhiteboardFieldDisplay';
import { resolveApiKeyDisplayValue } from '@/gradian-ui/shared/utils/api-key-utils';
import {
  isPasswordReversible,
  resolvePasswordDisplayValue,
} from '@/gradian-ui/shared/utils/password-utils';
import { Avatar } from '@/gradian-ui/form-builder/form-elements/components/Avatar';
import { ForceIcon } from '@/gradian-ui/form-builder/form-elements/components/ForceIcon';
import { TestDataIcon } from '@/gradian-ui/form-builder/form-elements/components/TestDataIcon';
import { getForceIconRowProps } from '@/gradian-ui/form-builder/form-elements/utils/force-group-badge.util';
import { Countdown } from '@/gradian-ui/form-builder/form-elements/components/Countdown';
import { AvatarUser } from '../../components/AvatarUser';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/gradian-ui/shared/utils';
import {
  FONT_SIZE_FOR_TEXTS,
  TABLE_CELL_VALUE_CLASSES,
  TABLE_CELL_VALUE_INLINE_CLASSES,
  TABLE_CELL_EMPTY_CLASSES,
  TABLE_CELL_EMPTY_INLINE_CLASSES,
  TABLE_CELL_MONO_CLASSES,
  TABLE_CELL_LINK_CLASSES,
  TABLE_CELL_LIST_CLASSES,
  TABLE_CELL_NOWRAP_VALUE_CLASSES,
  TABLE_CELL_MUTED_MONO_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';
import { EntityRecordCodeLink } from '@/gradian-ui/data-display/components/EntityRecordCodeLink';
import { resolveEntityRecordPageHref } from '@/gradian-ui/data-display/utils/entity-code-display.util';
import { UrlRoleFieldButton } from '@/gradian-ui/data-display/utils/url-role-button.util';
import { FormulaDisplay } from '@/gradian-ui/form-builder/form-elements/components/FormulaDisplay';
import { BarcodeScannerInput } from '@/gradian-ui/form-builder/form-elements/components/BarcodeScannerInput';
import {
  openBadgeEntityPage,
  resolveBadgeEntityPageUrl,
} from '@/gradian-ui/data-display/table/utils/badge-entity-navigation.util';
import { isMarkdownDisplayField } from '@/gradian-ui/data-display/utils/markdown-display-field.util';
import { FieldContentPreviewTrigger } from '@/gradian-ui/data-display/table/components/FieldContentPreviewDrawer';
import {
  isEvaluationSnapshotField,
  JsonFieldViewTrigger,
} from '@/gradian-ui/data-display/table/components/JsonFieldViewDialog';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { TranslationDialog } from '@/gradian-ui/form-builder/form-elements/components/TranslationDialog';
import { TranslationButton } from '@/gradian-ui/form-builder/form-elements/components/TranslationButton';
import { getDefaultLanguage as getDefLang } from '@/gradian-ui/shared/utils/translation-utils';
import { Button } from '@/components/ui/button';
import { KeyValueInputTableCell } from '@/gradian-ui/data-display/table/utils/key-value-input-table-cell';
import { LetterTemplateTableCell } from '@/gradian-ui/data-display/table/utils/letter-template-table-cell';
import { componentIsLetterTemplate } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import { ReportingCategoryTableCell } from '@/domains/eqms/components/ReportingCategoryTableCell';
import {
  isDataImageUrlString,
  isRenderableFieldImage,
  renderChecklistTableValueList,
  renderDataImageUrlThumbnail,
  renderTablePrimitiveValue,
} from '@/gradian-ui/data-display/table/utils/table-primitive-value-display';
import {
  isImageLikeFieldComponent,
  resolveFieldImageSrc,
} from '@/gradian-ui/shared/utils/field-image-src';
import { AiBuilderResponseViewer } from '@/gradian-ui/form-builder/form-elements/components/AiBuilderResponseViewer';
import { AiBuilderResponsePreviewTrigger } from '@/gradian-ui/form-builder/form-elements/components/AiBuilderResponsePreviewTrigger';
import dynamic from 'next/dynamic';
import { renderDueDateTableCell } from '@/gradian-ui/data-display/table/utils/due-date-table-display';
import {
  formatSliderValuePlainText,
  renderSliderValueProgress,
} from '@/gradian-ui/data-display/table/utils/slider-value-display';
import {
  formatFormulaValuePlainText,
  formatRatingValuePlainText,
} from '@/gradian-ui/data-display/table/utils/formula-value-plain-text';
import {
  findMatchingFieldThreshold,
  parseFieldValueAsNumber,
  readFieldThresholds,
  resolveThresholdCaption,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { resolveThresholdColor } from '@/gradian-ui/analytics/charts/gauge/utils/threshold-colors';
import {
  COMPACT_BARCODE_DISPLAY_OPTIONS,
  LIST_CARD_FIELD_DISPLAY_OPTIONS,
  DIALOG_CARD_FIELD_DISPLAY_OPTIONS,
  PRINT_FIELD_VALUE_OPTIONS,
  type FormatFieldValueOptions,
} from './field-formatter-options';

/** Lazy to avoid cycle: formatters → preview → SurveyResponseView → formatFieldValue. */
const SurveyResponsePreviewTrigger = dynamic(
  () =>
    import('@/gradian-ui/form-builder/form-elements/components/SurveyResponsePreviewTrigger').then(
      (m) => m.SurveyResponsePreviewTrigger,
    ),
  { ssr: false },
);

export type { FormatFieldValueOptions };
export {
  COMPACT_BARCODE_DISPLAY_OPTIONS,
  LIST_CARD_FIELD_DISPLAY_OPTIONS,
  DIALOG_CARD_FIELD_DISPLAY_OPTIONS,
  PRINT_FIELD_VALUE_OPTIONS,
};

/** Set during `formatFieldValue` so nested `wrapWithForceIcon` can resolve `{{formSchema.*}}` in thresholds. */
let formatFieldValueSchemaContext: any;

/** Lucide `Clock1` … `Clock12` matching the wall-clock hour (1–12) in local time. */
function getTwelveHourClockIconName(date: Date): string {
  const hour12 = (date.getHours() % 12) || 12;
  return `Clock${hour12}`;
}

const TABLE_DATE_CELL_ICON_CLASS =
  'h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400 print:h-2.5 print:w-2.5';

const ROLE_BADGE_CLASSES = 'inline-flex items-center gap-1';
const ROLE_BADGE_ICON_CLASSES = 'h-3 w-3 shrink-0';

/** ASME / manufacturing icon fallbacks when option rows omit `icon`. */
function resolveEntityRoleBadgeIcon(
  role: 'status' | 'entityType' | 'entityCategory',
  explicitIcon: string | undefined | null,
  label: string,
  id: string,
): string | undefined {
  const trimmed = typeof explicitIcon === 'string' ? explicitIcon.trim() : '';
  if (trimmed) return trimmed;
  const haystack = `${label} ${id}`.toLowerCase();

  if (role === 'entityType' || role === 'status') {
    if (/operation|عملیات/.test(haystack)) return 'Circle';
    if (/inspection|بازرسی/.test(haystack)) return 'Square';
    if (/transport|transportation|حمل/.test(haystack)) return 'ArrowRight';
    if (/delay|تأخیر|تاخیر/.test(haystack)) return 'Clock';
    if (/storage|انبارش|ذخیره/.test(haystack)) return 'Triangle';
    if (/split|انشعاب/.test(haystack)) return 'GitBranch';
    if (/join|پیوند|ادغام/.test(haystack)) return 'GitMerge';
  }

  if (role === 'entityCategory') {
    if (/production|تولید/.test(haystack)) return 'Factory';
    if (/readiness|آمادگی/.test(haystack)) return 'ClipboardCheck';
    if (/quality control|\bqc\b|کنترل کیفیت/.test(haystack)) return 'FlaskConical';
    if (/quality assurance|\bqa\b|تضمین کیفیت/.test(haystack)) return 'ShieldCheck';
    if (/warehouse|انبار/.test(haystack)) return 'Warehouse';
    if (/\bit\b|فناوری/.test(haystack)) return 'Monitor';
    if (/management|مدیریت/.test(haystack)) return 'Briefcase';
    if (/engineering|مهندسی/.test(haystack)) return 'Wrench';
    if (/maintenance|نگهداری/.test(haystack)) return 'Settings';
    if (/supply|زنجیره/.test(haystack)) return 'Truck';
  }

  return undefined;
}

/** Related hex when option rows omit `color` (aligned with OPC analysis palettes). */
function resolveEntityRoleBadgeColor(
  role: 'status' | 'entityType' | 'entityCategory',
  explicitColor: string | null | undefined,
  label: string,
  id: string,
): string | null {
  const trimmed = typeof explicitColor === 'string' ? explicitColor.trim() : '';
  if (trimmed) return trimmed;
  const haystack = `${label} ${id}`.toLowerCase();

  if (role === 'entityType') {
    if (/operation|عملیات/.test(haystack)) return '#6366f1';
    if (/inspection|بازرسی/.test(haystack)) return '#0ea5e9';
    if (/transport|transportation|حمل/.test(haystack)) return '#f59e0b';
    if (/delay|تأخیر|تاخیر/.test(haystack)) return '#f43f5e';
    if (/storage|انبارش|ذخیره/.test(haystack)) return '#10b981';
    if (/split|انشعاب/.test(haystack)) return '#c026d3';
    if (/join|پیوند|ادغام/.test(haystack)) return '#4338ca';
  }

  if (role === 'entityCategory') {
    if (/production|تولید/.test(haystack)) return '#6155db';
    if (/readiness|آمادگی/.test(haystack)) return '#b77a24';
    if (/quality control|\bqc\b|کنترل کیفیت/.test(haystack)) return '#3584bb';
    if (/quality assurance|\bqa\b|تضمین کیفیت/.test(haystack)) return '#7c6bb5';
    if (/warehouse|انبار/.test(haystack)) return '#0f8a5f';
    if (/\bit\b|فناوری/.test(haystack)) return '#0e8aaa';
    if (/management|مدیریت/.test(haystack)) return '#4f46a8';
    if (/engineering|مهندسی/.test(haystack)) return '#c45c26';
    if (/maintenance|نگهداری/.test(haystack)) return '#6b7280';
    if (/supply|زنجیره/.test(haystack)) return '#0d9488';
  }

  return null;
}

function renderColoredRoleBadge(params: {
  badgeColor: string | null;
  badgeIcon?: string;
  badgeLabel: string;
}) {
  const { badgeColor, badgeIcon, badgeLabel } = params;
  const appearance = resolveEntityTypeBadgeAppearance(badgeColor || undefined);
  const tokenVariant =
    badgeColor && !appearance.style ? getValidBadgeVariant(badgeColor) : undefined;

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="inline-flex w-auto max-w-full min-w-0 items-center justify-start whitespace-nowrap">
            {appearance.style ? (
              <span
                className={cn(
                  ROLE_BADGE_CLASSES,
                  'rounded-full border px-1.5 py-0.5 text-xs font-medium',
                  appearance.className,
                )}
                style={appearance.style}
              >
                {badgeIcon ? (
                  <IconRenderer iconName={badgeIcon} className={ROLE_BADGE_ICON_CLASSES} />
                ) : null}
                <span className={FONT_SIZE_FOR_TEXTS} dir="auto">
                  {badgeLabel}
                </span>
              </span>
            ) : (
              <Badge
                variant={tokenVariant || 'default'}
                className={cn(ROLE_BADGE_CLASSES, appearance.className)}
              >
                {badgeIcon ? (
                  <IconRenderer iconName={badgeIcon} className={ROLE_BADGE_ICON_CLASSES} />
                ) : null}
                <span className={FONT_SIZE_FOR_TEXTS} dir="auto">
                  {badgeLabel}
                </span>
              </Badge>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-sm">
          <span className="leading-relaxed" dir="auto">
            {badgeLabel}
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Badge click/href: prefer option `url`, otherwise entity/external_nodes page. */
function getBadgeViewerNavigationProps(
  field: { name?: string; targetSchema?: string; sourceUrl?: string; referenceEntityId?: string } | null | undefined,
  row: Record<string, unknown> | null | undefined,
) {
  const resolveHref = (item: BadgeItem) =>
    resolveBadgeEntityPageUrl({ field, row, item });
  return {
    onBadgeClick: (item: BadgeItem) => {
      openBadgeEntityPage({ field, row, item });
    },
    isItemClickable: (item: BadgeItem) => Boolean(resolveHref(item)),
  };
}

function resolveDisplayDateFormatVariant(schema?: { id?: string } | null): DisplayDateFormatVariant {
  return schema?.id === 'task-inbox' ? 'process-flow-admin' : 'table';
}

function buildTableDateCellRenderOptions(
  dateFormatVariant: DisplayDateFormatVariant,
  formatOptions?: FormatFieldValueOptions,
  extra?: { textTone?: 'duedate' },
) {
  return {
    dateFormatVariant,
    textTone: extra?.textTone,
    omitIcon: formatOptions?.renderBadgesAsPlainText === true,
    /** Print: start + due dates share bold weight. */
    emphasize: formatOptions?.omitDueDateDistance === true,
  };
}

/** Shared start/due date value typography (print emphasize → bold). */
function tableDateValueTextClass(emphasize?: boolean): string {
  return cn(
    'min-w-0 shrink whitespace-nowrap tabular-nums',
    emphasize
      ? 'text-xs font-bold leading-relaxed text-slate-900 dark:text-slate-100'
      : TABLE_CELL_VALUE_INLINE_CLASSES,
  );
}

/** Table date/datetime: `Calendar` for date-only; `Clock1`–`Clock12` when time is shown (12h). */
function renderTableDateCellWithIcon(
  date: Date,
  includeTime: boolean,
  lang: string | null | undefined,
  options?: {
    textTone?: 'duedate';
    dateFormatVariant?: DisplayDateFormatVariant;
    omitIcon?: boolean;
    emphasize?: boolean;
  },
): React.ReactNode {
  const formatted = formatDisplayDateLikeTable(
    date,
    includeTime,
    lang,
    options?.dateFormatVariant ?? 'table',
  );
  const valueClass = tableDateValueTextClass(options?.emphasize);
  const textClassName = cn(
    'inline-flex w-full min-w-0 whitespace-nowrap',
    valueClass,
    options?.textTone === 'duedate' && !options?.emphasize && 'text-slate-700 dark:text-slate-300',
    options?.omitIcon ? 'min-w-0' : 'items-center gap-1.5',
    options?.emphasize && 'print-date-field-value',
  );

  if (options?.omitIcon) {
    return (
      <span className={textClassName} dir="auto">
        {formatted}
      </span>
    );
  }

  const iconName = includeTime ? getTwelveHourClockIconName(date) : 'Calendar';
  // Text then icon: icon at inline-end (right in LTR, left in RTL).
  return (
    <span
      className={cn(textClassName, 'flex-nowrap')}
      dir={isRTL(lang || getDefaultLanguage()) ? 'rtl' : 'ltr'}
    >
      <span className={valueClass} dir="ltr">
        {formatted}
      </span>
      <IconRenderer iconName={iconName} className={cn(TABLE_DATE_CELL_ICON_CLASS, 'shrink-0')} />
    </span>
  );
}

/** Schema field shape for resolving label by language. */
type FieldForLabel = {
  label?: string | Array<Record<string, string>>;
  translations?: Array<Record<string, string>>;
};

/** Renders resolved translation text + a button to open TranslationDialog in view mode. */
function TranslationViewCell({
  displayText,
  rawValue,
  fieldLabel,
  field,
  isTextarea,
  copyText,
}: {
  displayText: string;
  rawValue: Array<Record<string, string>>;
  fieldLabel?: string;
  /** When provided, dialog title is resolved from field.translations/label by current language. */
  field?: FieldForLabel | null;
  isTextarea?: boolean;
  /** When set, render a minimal copy control after the translation button (title cells). */
  copyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const defaultLang = getDefLang();
  const language = useLanguageStore((s) => s.language);
  const resolvedTitle =
    field ? resolveSchemaFieldLabel(field, language, defaultLang) : fieldLabel;
  const title = resolvedTitle || fieldLabel || '';
  const uiDir = isRTL(language ?? defaultLang) ? 'rtl' : 'ltr';
  return (
    // Shrink-wrap: text → translation → copy attached (not pushed to the cell edge).
    <span
      className="inline-flex max-w-full min-h-6 min-w-0 items-center gap-0.5 leading-relaxed"
      dir={uiDir}
    >
      <span
        className={cn('min-w-0 truncate', TABLE_CELL_VALUE_INLINE_CLASSES)}
        dir="auto"
        title={displayText}
      >
        {displayText}
      </span>
      <TranslationButton
        onClick={() => setOpen(true)}
        mode="view"
        variant="minimal"
      />
      {copyText ? <CopyContent content={copyText} variant="minimal" className="shrink-0" /> : null}
      <TranslationDialog
        open={open}
        onOpenChange={setOpen}
        value={rawValue}
        isTextarea={isTextarea}
        title={title}
        defaultLanguage={defaultLang}
        viewMode
      />
    </span>
  );
}

/** Get raw value from row without resolving translation arrays (for detecting + showing translation button). */
function getRawFieldValue(field: any, row: any): any {
  if (!field || !row) return undefined;
  if (field.source) {
    const { safeGetByPath } = require('@/gradian-ui/shared/utils/security-utils');
    return safeGetByPath(row, field.source) ?? undefined;
  }
  if (field.compute && typeof field.compute === 'function') {
    return field.compute(row);
  }
  return row[field.name];
}

function isKeyValueFieldComponent(field: any): boolean {
  const key = (field?.component || '').toString().toLowerCase();
  return (
    key === 'key-value' ||
    key === 'key-value-input' ||
    key === 'keyvalue' ||
    key === 'keyvalueinput'
  );
}

function isApiKeyField(field: any): boolean {
  return (field?.component || '').toString().toLowerCase() === 'apikey';
}

function isReversiblePasswordField(field: any): boolean {
  return (field?.component || '').toString().toLowerCase() === 'password' && isPasswordReversible(field);
}

function isSwitchOrCheckboxField(field: any): boolean {
  const componentType = (field?.component || '').toString().toLowerCase();
  return componentType === 'switch' || componentType === 'checkbox';
}

export const getFieldValue = (field: any, row: any): any => {
  if (!field || !row) return null;
  if (isApiKeyField(field)) {
    return resolveApiKeyDisplayValue(field.name, row, getRawFieldValue(field, row));
  }
  if (isReversiblePasswordField(field)) {
    return resolvePasswordDisplayValue(field.name, row, getRawFieldValue(field, row));
  }
  const uiLang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const appDefault = getDefaultLanguage();
  const { lang, defaultLang } = resolveFieldTranslationLanguages(field, uiLang, appDefault);
  const companionTranslated = resolveCompanionFieldTranslations(field.name, row, lang, defaultLang);
  if (companionTranslated) {
    return companionTranslated;
  }
  const raw = getRawFieldValue(field, row);
  if (raw != null && isTranslationArray(raw)) {
    return resolveFromTranslationsArray(raw, lang, defaultLang);
  }
  return raw ?? null;
};

export const formatRelationType = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const cleaned = value.replace(/_/g, ' ').toLowerCase();
  return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
};

// Helper to check if record is inactive
const isRecordInactive = (row?: any): boolean => {
  if (!row) return false;
  
  // Check inactive field
  if (row.inactive === true) return true;
  
  // Check status field for inactive status
  const status = row.status;
  if (status) {
    if (Array.isArray(status) && status.length > 0) {
      const statusItem = status[0];
      const statusLabel = statusItem?.label || statusItem?.id || '';
      if (typeof statusLabel === 'string' && statusLabel.toLowerCase() === 'inactive') {
        return true;
      }
    } else if (typeof status === 'string' && status.toLowerCase() === 'inactive') {
      return true;
    }
  }
  
  return false;
};

/** Value used to pick `validation.thresholds` band (cell value, then row field, then compute). */
function resolveValueForThresholdMatch(field: any, value: unknown, row?: any): unknown {
  if (value !== null && value !== undefined && value !== '') return value;
  if (row && field?.name != null) {
    const fromRow = row[field.name];
    if (fromRow !== null && fromRow !== undefined && fromRow !== '') return fromRow;
  }
  if (field?.compute && typeof field.compute === 'function' && row) {
    return field.compute(row);
  }
  return value;
}

/** Colored threshold caption under table/card cell content (mirrors FormElementFactory). */
function withFieldThresholdCaption(
  content: React.ReactNode,
  field: any,
  row: any,
  schema: any,
  valueForMatch: unknown,
): React.ReactNode {
  // Slider cells already show the threshold caption in the progress chrome.
  if (field?.component === 'formula' || field?.component === 'slider') return content;

  const thresholds = readFieldThresholds(field?.validation as Record<string, unknown> | undefined);
  if (!thresholds.length) return content;

  const context = {
    formData: row as Record<string, unknown> | undefined,
    formSchema: schema,
  };
  const matchValue = resolveValueForThresholdMatch(field, valueForMatch, row);
  if (parseFieldValueAsNumber(matchValue) === null) return content;

  const match = findMatchingFieldThreshold(matchValue, thresholds, context);
  if (!match) return content;

  const caption = resolveThresholdCaption(match, context);
  if (!caption) return content;

  return (
    <span className="inline-flex max-w-full min-w-0 flex-col items-start gap-0.5">
      <span className="min-w-0 max-w-full">{content}</span>
      <span
        className={cn(FONT_SIZE_FOR_TEXTS, 'leading-snug font-normal')}
        style={{ color: resolveThresholdColor(match.color) }}
        dir="auto"
      >
        {caption}
      </span>
    </span>
  );
}

// Helper to wrap content with ForceIcon if isForce is true and field is title role
// Also applies strike-through if record is inactive, bold styling for title, and copy button for title content
const wrapWithForceIcon = (
  content: React.ReactNode,
  isForce: boolean,
  field?: any,
  row?: any,
  valueForThreshold?: unknown,
  schema?: any,
  omitThresholdCaption = false,
  /** When true, copy is already rendered inside `content` (e.g. TranslationViewCell). */
  skipTitleCopy = false,
): React.ReactNode => {
  const isInactive = isRecordInactive(row);
  const isTitle = field?.role === 'title';

  let wrappedContent = isTitle ? (
    <span className={cn('font-semibold break-words', TABLE_CELL_VALUE_CLASSES)}>{content}</span>
  ) : (
    content
  );

  // Apply strike-through to title if inactive
  wrappedContent =
    isInactive && isTitle ? <span className="line-through">{wrappedContent}</span> : wrappedContent;

  // Get title from row data for copy content (only for title role)
  const titleValue = isTitle && row
    ? (() => {
        const ctxSchema = formatFieldValueSchemaContext;
        if (ctxSchema && getFieldsByRole(ctxSchema, 'title').length > 1) {
          const merged = getValueByRole(ctxSchema, row, 'title');
          if (merged.trim()) return merged.trim();
        }
        const raw = getFieldValue(field, row);
        return raw != null && String(raw).trim() !== '' ? String(raw).trim() : undefined;
      })()
    : undefined;
  const title = titleValue;

  // Title → copy attached after text (not cell-end). Skipped when copy already
  // sits after the translation button inside TranslationViewCell.
  const contentWithCopy =
    isTitle && title && !skipTitleCopy ? (
      <span
        className="inline-flex max-w-full min-w-0 items-start justify-start gap-0.5 text-start"
        dir={isRTL(useLanguageStore.getState?.()?.language || getDefaultLanguage()) ? 'rtl' : 'ltr'}
      >
        <span className="min-w-0 break-words text-start whitespace-normal" dir="auto">
          {wrappedContent}
        </span>
        <CopyContent content={title} variant="minimal" className="shrink-0" />
      </span>
    ) : (
      wrappedContent
    );

  const isTestData = row?.isTestData === true;
  // Only show Force / Test Data icons for title role fields
  const withForce =
    (!isForce && !isTestData) || !isTitle ? (
      contentWithCopy
    ) : (
      <span className="inline-flex w-full max-w-full min-w-0 items-start gap-1">
        <ForceIcon isForce={isForce} size="md" title={title} {...getForceIconRowProps(row)} />
        <TestDataIcon isTestData={isTestData} size="md" />
        <span className="min-w-0 flex-1">{contentWithCopy}</span>
      </span>
    );

  if (!field || omitThresholdCaption) return withForce;

  const effectiveSchema = schema ?? formatFieldValueSchemaContext;

  return withFieldThresholdCaption(
    withForce,
    field,
    row,
    effectiveSchema,
    resolveValueForThresholdMatch(field, valueForThreshold, row),
  );
};

/** Avoid `String(object)` → "[object Object]" for translation arrays / localized records. */
function toSafeCellDisplayString(value: unknown, lang?: string, defaultLang?: string): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return resolveDisplayLabel(value, lang, defaultLang);
}

/** Picker stub arrays like `[{ id: "…" }]` also match `isTranslationArray` ("id" key); keep them as IDs. */
function isIdOnlyObjectArray(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        !Array.isArray(item) &&
        Object.keys(item).length === 1 &&
        Object.prototype.hasOwnProperty.call(item, 'id'),
    )
  );
}

/** True when value is a real i18n translation array (not picker `{id}` stubs). */
function isLocaleTranslationArray(value: unknown): value is Array<Record<string, string>> {
  return isTranslationArray(value) && !isIdOnlyObjectArray(value);
}

/** Table cell: show inline image for data URLs instead of raw base64 text. */
function wrapCellOrDataImage(
  resolvedValue: unknown,
  isForce: boolean,
  field: any,
  row: any,
  spanClassName: string = TABLE_CELL_VALUE_CLASSES
): React.ReactNode {
  if (isDataImageUrlString(resolvedValue)) {
    return wrapWithForceIcon(
      renderDataImageUrlThumbnail(resolvedValue, { className: 'max-w-full' }),
      isForce,
      field,
      row
    );
  }
  return wrapWithForceIcon(
    <span className={spanClassName || undefined} dir="auto">
      {toSafeCellDisplayString(resolvedValue)}
    </span>,
    isForce,
    field,
    row
  );
}

function renderBadgesAsPlainTextIfEnabled(
  field: any,
  value: any,
  options: FormatFieldValueOptions | undefined,
  row: any,
  showForceIcon: boolean,
  lang?: string,
  defaultLang?: string,
): React.ReactNode | null {
  if (!options?.renderBadgesAsPlainText) return null;

  const labels = getBadgeDisplayLabels(field, value, lang, defaultLang);
  if (labels.length === 0) {
    return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
  }

  const isForce = showForceIcon && row?.isForce === true && field?.role === 'title';
  return wrapWithForceIcon(
    <span className={cn(FONT_SIZE_FOR_TEXTS, 'leading-relaxed')} dir="auto">
      {labels.join(', ')}
    </span>,
    isForce,
    field,
    row
  );
}

function renderPlainTextLabelIfEnabled(
  label: string,
  options: FormatFieldValueOptions | undefined,
  field: any,
  row: any,
  showForceIcon: boolean,
  className?: string
): React.ReactNode | null {
  if (!options?.renderBadgesAsPlainText) return null;
  const isForce = showForceIcon && row?.isForce === true && field?.role === 'title';
  return wrapWithForceIcon(
    <span className={cn(FONT_SIZE_FOR_TEXTS, 'leading-relaxed', className)} dir="auto">
      {label}
    </span>,
    isForce,
    field,
    row
  );
}

const STATIC_OPTION_FIELD_COMPONENTS = new Set([
  'select',
  'radio',
  'radio-group',
  'radiogroup',
  'checkbox-list',
  'checkboxlist',
  'checkbox_list',
  'toggle-group',
  'togglegroup',
  'checkbox',
]);

/** Map stored option ids to schema option objects (with translated labels) for static option fields. */
function resolveStaticOptionFieldValue(field: any, value: unknown): unknown {
  if (!Array.isArray(field?.options) || field.options.length === 0) return value;
  if (field?.targetSchema) return value;

  const componentKey = (field?.component || '').toString().toLowerCase().replace(/_/g, '-');
  if (!STATIC_OPTION_FIELD_COMPONENTS.has(componentKey)) return value;

  const toOptionObject = (id: string) => {
    const opt = findSchemaFieldOption(field, id);
    return opt ? { ...opt } : value;
  };

  if (typeof value === 'string' || typeof value === 'number') {
    const id = String(value).trim();
    if (!id) return value;
    return findSchemaFieldOption(field, id) ? toOptionObject(id) : value;
  }

  if (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (value as { id?: unknown }).id != null &&
    !(value as { label?: unknown }).label
  ) {
    const id = String((value as { id: unknown }).id);
    const opt = findSchemaFieldOption(field, id);
    return opt ? { ...opt, ...(value as object) } : value;
  }

  return value;
}

export const formatFieldValue = (
  field: any,
  value: any,
  row?: any,
  showForceIcon: boolean = true,
  highlightQuery?: string,
  /** Schema for the row (e.g. table entity); required for formula dialog notation labels outside form context. */
  schema?: any,
  options?: FormatFieldValueOptions,
): React.ReactNode => {
  formatFieldValueSchemaContext = schema;
  try {
  // Use raw value from row when available so we can detect translation arrays even when accessor returns resolved string
  const rawValueFromRow = row ? getRawFieldValue(field, row) : value;
  // Users (and similar) merge multiple title-role fields into one column. Do not treat
  // only the primary field's translation array as the cell value / TranslationView source.
  const isMultiTitleRole =
    field?.role === 'title' &&
    schema != null &&
    getFieldsByRole(schema, 'title').length > 1;
  const isTranslatable =
    !isMultiTitleRole &&
    rawValueFromRow != null &&
    isLocaleTranslationArray(rawValueFromRow) &&
    (field?.showTranslationView === true || rawValueFromRow.length > 1);

  const uiLang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const appDefault = getDefaultLanguage();
  const { lang: translationLang, defaultLang: translationFallback } = resolveFieldTranslationLanguages(
    field,
    uiLang,
    appDefault,
  );
  const lang = uiLang;
  const defaultLang = appDefault;
  const dateFormatVariant = resolveDisplayDateFormatVariant(schema);

  // Resolve translation-array values to display string (field display language, UI language, or first non-empty)
  let resolvedValue = value;
  const companionTranslated = row
    ? resolveCompanionFieldTranslations(field?.name, row, translationLang, translationFallback)
    : '';
  if (isMultiTitleRole && row) {
    const mergedTitle = getValueByRole(schema, row, 'title').trim();
    if (mergedTitle) {
      resolvedValue = mergedTitle;
    }
  } else if (companionTranslated) {
    resolvedValue = companionTranslated;
  } else if (isTranslatable) {
    resolvedValue = resolveFromTranslationsArray(rawValueFromRow, translationLang, translationFallback);
  } else if (value != null && isLocaleTranslationArray(value)) {
    resolvedValue = resolveFromTranslationsArray(value, translationLang, translationFallback);
  } else if (rawValueFromRow != null && isLocaleTranslationArray(rawValueFromRow)) {
    resolvedValue = resolveFromTranslationsArray(rawValueFromRow, translationLang, translationFallback);
  }

  resolvedValue = resolveStaticOptionFieldValue(field, resolvedValue);

  // Check if row has isForce flag - only show for title role fields
  const isForce = showForceIcon && row?.isForce === true && field?.role === 'title';
  const isInactive = isRecordInactive(row);
  const isTitle = field?.role === 'title';
  
  // Handle formula fields - show calculated result with view button
  if (field?.component === 'formula' && field?.formula) {
    const formulaValue = value ?? resolvedValue ?? rawValueFromRow;
    if (options?.preferPlainMetricValues) {
      const plain = formatFormulaValuePlainText(field, formulaValue, { row, schema });
      return wrapWithForceIcon(
        <span className={cn(FONT_SIZE_FOR_TEXTS, 'leading-relaxed tabular-nums')} dir="auto">
          {plain ?? '—'}
        </span>,
        isForce,
        field,
        row,
        formulaValue,
        schema,
      );
    }
    return wrapWithForceIcon(
      <span className="flex w-full max-w-full min-w-0 flex-col items-end">
        <FormulaDisplay
          field={field}
          data={row}
          schema={schema}
          align="end"
          showFormulaTrigger={!options?.hideFormulaCalculator}
        />
      </span>,
      isForce,
      field,
      row,
      formulaValue,
      schema,
    );
  }
  
  // API key: show masked preview from GET (`apiKeyPreview`) when `apiKey` is stripped
  if (isApiKeyField(field)) {
    const display = resolveApiKeyDisplayValue(
      field.name,
      row,
      rawValueFromRow ?? resolvedValue,
    );
    if (!display) {
      const emptyContent = (
        <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && 'font-semibold')} dir="ltr">
          —
        </span>
      );
      return wrapWithForceIcon(emptyContent, isForce, field, row);
    }
    return wrapWithForceIcon(
      <span
        className={TABLE_CELL_MONO_CLASSES}
        dir="ltr"
      >
        {display}
      </span>,
      isForce,
      field,
      row,
    );
  }

  // Graph field: ULID + read-only viewer loaded by id
  if (field?.component === 'graph') {
    const gid = resolveGraphFieldId(rawValueFromRow ?? resolvedValue);
    if (!gid) {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>,
        isForce,
        field,
        row,
      );
    }
    const viewLabel = getT(TRANSLATION_KEYS.BUTTON_VIEW, lang, defaultLang);
    const graphLabel = 'Graph';
    const graphDesignerUrl = `/builder/graph-designer?graphId=${encodeURIComponent(gid)}`;
    return wrapWithForceIcon(
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 gap-1 rounded-md px-2 font-medium shadow-none"
        onClick={(e) => {
          e.stopPropagation();
          if (typeof window !== 'undefined') {
            window.open(graphDesignerUrl, '_blank', 'noopener,noreferrer');
          }
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Waypoints className="h-3 w-3 shrink-0" aria-hidden />
        {`${viewLabel} ${graphLabel}`}
      </Button>,
      isForce,
      field,
      row,
    );
  }

  // Whiteboard / whiteboard-scene: button → dialog, or inline viewer (detail/print)
  if (isWhiteboardDisplayField(field)) {
    const wid = resolveWhiteboardDisplayId(field, rawValueFromRow ?? resolvedValue, row);
    const inline = options?.whiteboardInlineViewer === true;
    return wrapWithForceIcon(
      <WhiteboardFieldDisplay
        whiteboardId={wid}
        mode={inline ? 'inline' : 'button'}
        height={WHITEBOARD_VIEWER_DETAIL_HEIGHT}
      />,
      isForce,
      field,
      row,
    );
  }

  const barcodeComponentKey = (field?.component || '')
    .toString()
    .toLowerCase()
    .replace(/_/g, '-');
  if (barcodeComponentKey === 'barcode-scanner' || barcodeComponentKey === 'barcodescanner') {
    const rawBarcode = row ? getRawFieldValue(field, row) : value;
    const barcodeItems = Array.isArray(rawBarcode)
      ? rawBarcode
      : rawBarcode != null && rawBarcode !== ''
        ? [rawBarcode]
        : [];
    if (barcodeItems.length === 0) {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_CLASSES} dir="auto">
          —
        </span>,
        isForce,
        field,
        row,
      );
    }
    return wrapWithForceIcon(
      <div
        className="w-full min-w-0 max-w-full block"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <BarcodeScannerInput
          config={{
            ...field,
            initialCollapsed:
              options?.barcodeInitialCollapsed ??
              COMPACT_BARCODE_DISPLAY_OPTIONS.barcodeInitialCollapsed ??
              true,
            openResultsInDialog:
              options?.barcodeOpenInDialog ??
              COMPACT_BARCODE_DISPLAY_OPTIONS.barcodeOpenInDialog ??
              false,
          }}
          value={barcodeItems}
          readOnly
          openInDialogOnClick={
            options?.barcodeOpenInDialog ??
            COMPACT_BARCODE_DISPLAY_OPTIONS.barcodeOpenInDialog ??
            false
          }
          className="w-full"
        />
      </div>,
      isForce,
      field,
      row,
    );
  }

  // AI response: compact surfaces use dialog trigger; detail views render inline
  if (field?.component === 'ai-response') {
    const responseText = resolvedValue ?? rawValueFromRow ?? value;
    const extraProps = (field?.extraProps ?? {}) as Record<string, string | undefined>;
    const aiResponseCompact = options?.aiResponseCompact !== false;
    const viewerProps = {
      response: responseText,
      formData: row as Record<string, unknown> | undefined,
      outputFormatTemplate: extraProps.outputFormat,
      agentIdTemplate: extraProps.agentId,
      tokenUsageTemplate: extraProps.tokenUsage,
      durationTemplate: extraProps.duration,
      costTemplate: extraProps.cost,
    };

    return wrapWithForceIcon(
      <div className="w-full min-w-0 max-w-full" onClick={(e) => e.stopPropagation()}>
        {aiResponseCompact ? (
          <AiBuilderResponsePreviewTrigger {...viewerProps} title="Agent Response" />
        ) : (
          <AiBuilderResponseViewer {...viewerProps} />
        )}
      </div>,
      isForce,
      field,
      row,
    );
  }

  // Survey response: compact icon opens review dialog (same body as print page)
  if (field?.component === 'survey-response') {
    const responseValue = resolvedValue ?? rawValueFromRow ?? value;
    return wrapWithForceIcon(
      <div className="min-w-0 max-w-full">
        <SurveyResponsePreviewTrigger
          value={responseValue}
          row={(row as Record<string, unknown> | undefined) ?? null}
          iconOnly
        />
      </div>,
      isForce,
      field,
      row,
    );
  }

  // Reporting category on change assessments — colored classification badge
  if (
    String(field?.name ?? '') === 'reportingCategory' &&
    (field?.targetSchema === 'guideline-reporting-categories' ||
      String(field?.id ?? '') === 'reporting-category')
  ) {
    return wrapWithForceIcon(
      <ReportingCategoryTableCell value={value} row={row} />,
      isForce,
      field,
      row,
    );
  }

  // Risk Action Priority (AIAG–VDA High/Medium/Low) — always a colored badge
  if (isRiskActionPriorityField(field)) {
    const priority = normalizeActionPriority(
      resolvedValue ?? value ?? rawValueFromRow,
    );
    if (!priority) {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_CLASSES}>—</span>,
        isForce,
        field,
        row,
      );
    }

    const badge = ACTION_PRIORITY_BADGE[priority];
    const label = getActionPriorityLabel(priority, lang, defaultLang);
    const plainPriority = renderPlainTextLabelIfEnabled(
      label,
      options,
      field,
      row,
      showForceIcon,
    );
    if (plainPriority) return plainPriority;

    return wrapWithForceIcon(
      <FormBadge color={badge.color} variant={badge.variant} size="sm" showDot>
        {label}
      </FormBadge>,
      isForce,
      field,
      row,
    );
  }

  // Handle JSON fields — view-only responsive dialog (icon trigger for evaluationSnapshot)
  if (field?.component === 'json') {
    const fieldLabel = field?.label || field?.name || 'JSON';
    const isSnapshot = isEvaluationSnapshotField(field);
    const fallbackEvaluatedBy = (() => {
      if (!isSnapshot || !row || typeof row !== 'object') return undefined;
      const r = row as Record<string, unknown>;
      const pickId = (raw: unknown): string | undefined => {
        if (typeof raw === 'string' && raw.trim()) return raw.trim();
        if (Array.isArray(raw) && raw[0] != null) {
          const first = raw[0];
          if (typeof first === 'string' && first.trim()) return first.trim();
          if (first && typeof first === 'object') {
            const id = String((first as { id?: unknown }).id ?? '').trim();
            return id || undefined;
          }
        }
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          const id = String((raw as { id?: unknown }).id ?? '').trim();
          return id || undefined;
        }
        return undefined;
      };
      return pickId(r.updatedBy) ?? pickId(r.createdBy) ?? pickId(r.answeredBy);
    })();
    return wrapWithForceIcon(
      <JsonFieldViewTrigger
        value={value}
        title={fieldLabel}
        variant={isSnapshot ? 'icon' : 'preview'}
        showEvaluationSummary={isSnapshot}
        fallbackEvaluatedBy={fallbackEvaluatedBy}
      />,
      isForce,
      field,
      row,
    );
  }
  
  if (resolvedValue === null || resolvedValue === undefined || resolvedValue === '') {
    if (isSwitchOrCheckboxField(field)) {
      return wrapWithForceIcon(
        renderTablePrimitiveValue('switch', false, {
          lang,
          defaultLang,
          className: 'inline-flex items-center',
        }),
        isForce,
        field,
        row,
      );
    }
    // Still show Force / Test Data icons even if value is empty (only for title role)
    if ((isForce || row?.isTestData === true) && isTitle) {
      const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
      const inactiveContent = isInactive ? <span className="line-through">{emptyContent}</span> : emptyContent;
      return (
        <span className="inline-flex items-start gap-1">
          <ForceIcon isForce={isForce} size="md" {...getForceIconRowProps(row)} />
          <TestDataIcon isTestData={row?.isTestData === true} size="md" />
          {inactiveContent}
        </span>
      );
    }
    const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
    return isInactive && isTitle ? <span className="line-through">{emptyContent}</span> : emptyContent;
  }

  // Translation-array field: show resolved text + button to open dialog in view mode (use raw from row so table/card both get button)
  if (isTranslatable && rawValueFromRow) {
    const isTitleField = field?.role === 'title';
    const titleCopyText = isTitleField
      ? (() => {
          const ctxSchema = formatFieldValueSchemaContext;
          if (ctxSchema && getFieldsByRole(ctxSchema, 'title').length > 1) {
            const merged = getValueByRole(ctxSchema, row, 'title');
            if (merged.trim()) return merged.trim();
          }
          const text =
            typeof resolvedValue === 'string' ? resolvedValue.trim() : String(resolvedValue ?? '').trim();
          return text || undefined;
        })()
      : undefined;
    return wrapWithForceIcon(
      <TranslationViewCell
        displayText={resolvedValue as string}
        rawValue={rawValueFromRow}
        fieldLabel={field?.label}
        field={field}
        isTextarea={
          field?.component === 'textarea' ||
          field?.component === 'markdown' ||
          field?.component === 'markdown-input'
        }
        copyText={titleCopyText}
      />,
      isForce,
      field,
      row,
      undefined,
      undefined,
      false,
      Boolean(titleCopyText),
    );
  }

  // If value is an array of IDs (strings) and field has options, resolve labels from options first
  // This applies to checkbox-list, picker fields, select fields, and any field that stores IDs but needs to display labels.
  // Keep already-resolved translation / companion strings (e.g. single-locale [{ fa: "…" }]) — do not overwrite with raw value.
  const keepResolvedTranslationString =
    typeof resolvedValue === 'string' &&
    (Boolean(companionTranslated) ||
      isLocaleTranslationArray(value) ||
      isLocaleTranslationArray(rawValueFromRow));
  if (!keepResolvedTranslationString) {
    resolvedValue = value;
  }
  const isCheckboxList = field?.component === 'checkbox-list' || field?.component === 'checkboxlist' || field?.component === 'checkbox_list';
  const isSelect = field?.component === 'select';
  const isRadio = field?.component === 'radio' || field?.component === 'radio-group' || field?.component === 'radiogroup';
  const isToggleGroup = field?.component === 'toggle-group' || field?.component === 'togglegroup';
  
  // Handle arrays that might contain IDs or objects with just {id}
  if (Array.isArray(value) && value.length > 0) {
    // Check if items are objects with just {id} (like [{id: "..."}])
    const valueIsIdObjects = value.every((item: any) => 
      typeof item === 'object' && item !== null && item.id && Object.keys(item).length === 1
    );
    
    // Check if all items are likely IDs (strings without spaces, length > 10 for ULID format)
    const valueIsStringIds = value.every((item: any) => 
      typeof item === 'string' && !item.includes(' ') && item.length > 10
    );
    
    // Extract IDs if items are {id} objects
    if (valueIsIdObjects) {
      const extractedIds = value.map((item: any) => item.id);
      // Try to resolve from field options if available
      if (field?.options && Array.isArray(field.options) && field.options.length > 0) {
        resolvedValue = extractedIds.map((id: string) => {
          const option = field.options.find((opt: any) => 
            String(opt.id || opt.value) === String(id)
          );
          if (option) {
            return { ...option };
          }
          return { id, label: id };
        });
      } else {
        // No options to resolve from, keep as IDs
        resolvedValue = extractedIds;
      }
    } else if (valueIsStringIds && field?.options && Array.isArray(field.options) && field.options.length > 0) {
      // Items are string IDs, try to resolve from field options
      const shouldResolve = valueIsStringIds || isCheckboxList || isSelect || isRadio || isToggleGroup;
      
      if (shouldResolve) {
        // Map IDs to option objects with labels, icons, colors
        resolvedValue = value.map((id: string) => {
          const option = field.options.find((opt: any) => 
            String(opt.id || opt.value) === String(id)
          );
          // Return the full option object if found (has label, icon, color), otherwise create fallback
          if (option) {
            // Return a copy of the option object to ensure all properties are preserved
            return { ...option };
          }
          return { id, label: id }; // Fallback to ID if option not found
        });
      }
    }
  }
  
  const normalizedOptions = normalizeOptionArray(resolvedValue);
  const displayStrings = getDisplayStrings(resolvedValue);
  const hasStructuredOptions =
    displayStrings.length > 0 &&
    (Array.isArray(resolvedValue) || (typeof resolvedValue === 'object' && resolvedValue !== null));

  // Handle checkbox-list component - render as badges with labels, icons, colors
  // Checkbox-list always stores values as arrays of IDs, so we need to ensure they're resolved
  if (field?.component === 'checkbox-list' || field?.component === 'checkboxlist' || field?.component === 'checkbox_list') {
    if (!resolvedValue || (Array.isArray(resolvedValue) && resolvedValue.length === 0)) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    
    // Ensure resolvedValue is an array
    const checkboxItems = Array.isArray(resolvedValue) ? resolvedValue : [resolvedValue];
    
    // Check if resolvedValue contains option objects with labels (from ID resolution)
    // If not, the ID resolution didn't work, so BadgeViewer will handle it
    // BadgeViewer's convertValueToBadgeItems will:
    // 1. Use normalizeOptionArray to extract labels from resolved option objects
    // 2. Use findBadgeOption to look up options if values are still IDs
    // So we pass resolvedValue (which may be resolved option objects or original IDs)
    const valueToPass = resolvedValue;

    const plainCheckboxBadges = renderBadgesAsPlainTextIfEnabled(
      field,
      valueToPass,
      options,
      row,
      showForceIcon,
      lang,
      defaultLang,
    );
    if (plainCheckboxBadges) return plainCheckboxBadges;
    
    // Use BadgeViewer to display checkbox list items with proper formatting
    const badgeNav = getBadgeViewerNavigationProps(field, row);

    return wrapWithForceIcon(
      <BadgeViewer
        field={field}
        value={valueToPass}
        badgeVariant={field.roleColor || "default"}
        enforceVariant={false}
        animate={true}
        onBadgeClick={badgeNav.onBadgeClick}
        isItemClickable={badgeNav.isItemClickable}
      />,
      isForce,
      field,
      row
    );
  }

  // Handle select component - render similar to picker fields with badges
  // Select fields can have targetSchema (like picker) or static options
  if (field?.component === 'select') {
    if (!resolvedValue || (Array.isArray(resolvedValue) && resolvedValue.length === 0)) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    
    // For select fields, value might be a single item or array
    // If it's an array with one item, use that item; if it's a single object, use it directly
    const selectValue = Array.isArray(resolvedValue) 
      ? (resolvedValue.length === 1 ? resolvedValue[0] : resolvedValue)
      : resolvedValue;
    
    // Check if value looks like a picker/select value (object with id/label or array of such objects)
    const looksLikeSelectValue = (val: any): boolean => {
      if (Array.isArray(val) && val.length > 0) {
        return val.some(item => 
          (typeof item === 'object' && item !== null && (item.id || item.label || item.name || item.title))
        );
      }
      if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
        return !!(val.id || val.label || val.name || val.title || val.value);
      }
      return false;
    };
    
    // If it looks like a select value (has targetSchema or looks like picker value), use BadgeViewer
    if (field?.targetSchema || looksLikeSelectValue(selectValue)) {
      // Normalize to array for BadgeViewer (it handles both single and array values)
      const valueToPass = Array.isArray(selectValue) ? selectValue : [selectValue];
      const badgeNav = getBadgeViewerNavigationProps(field, row);

      const plainSelectBadges = renderBadgesAsPlainTextIfEnabled(
        field,
        valueToPass,
        options,
        row,
        showForceIcon,
        lang,
        defaultLang,
      );
      if (plainSelectBadges) return plainSelectBadges;

      return wrapWithForceIcon(
        <BadgeViewer
          field={field}
          value={valueToPass}
          badgeVariant={field.roleColor || "default"}
          enforceVariant={false}
          animate={true}
          onBadgeClick={badgeNav.onBadgeClick}
          isItemClickable={badgeNav.isItemClickable}
        />,
        isForce,
        field,
        row
      );
    }
    
    // Fallback: try to get display value (resolve translation arrays)
    const displayValue = typeof selectValue === 'object' && selectValue !== null
      ? (resolveDisplayLabel(selectValue.label, lang, defaultLang) || resolveDisplayLabel(selectValue.name, lang, defaultLang) || resolveDisplayLabel(selectValue.title, lang, defaultLang) || (selectValue.value != null ? String(selectValue.value) : '') || (selectValue.id != null ? String(selectValue.id) : '') || [resolveDisplayLabel(selectValue.firstName, lang, defaultLang), resolveDisplayLabel(selectValue.lastName, lang, defaultLang)].filter(Boolean).join(' ').trim())
      : resolveFieldOptionLabelById(field, selectValue, lang, defaultLang) || String(selectValue);
    const displayStr = typeof displayValue === 'string' ? displayValue.trim() : '';
    if (displayStr) {
      return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{displayStr}</span>, isForce, field, row);
    }
  }

  // Handle checklist component - render as list with checkbox icon and check when done
  if (field?.component === 'checklist') {
    if (!value || (Array.isArray(value) && value.length === 0)) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    const listItems = Array.isArray(value) ? value : [value];
    return wrapWithForceIcon(
      renderChecklistTableValueList(listItems, { lang, defaultLang, iconSize: 'md' }),
      isForce,
      field,
      row
    );
  }

  // Handle list-like components - render as bullet list; support array of objects (content/text/label)
  if (
    field?.component === 'list' ||
    field?.component === 'list-input' ||
    field?.component === 'listinput'
  ) {
    if (!value || (Array.isArray(value) && value.length === 0)) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    return wrapWithForceIcon(
      renderTablePrimitiveValue('list', value, {
        lang,
        defaultLang,
        className: TABLE_CELL_LIST_CLASSES,
      }),
      isForce,
      field,
      row
    );
  }

  // Letter-template fields store `{ templateId, keyValues }` and carry a targetSchema, so they
  // would otherwise fall into the picker branch (id badge linking to the template). Show only
  // the template label as plain text: no content, no navigation.
  if (componentIsLetterTemplate(field?.component)) {
    return wrapWithForceIcon(
      <LetterTemplateTableCell
        value={rawValueFromRow ?? value}
        language={lang}
        className={TABLE_CELL_VALUE_INLINE_CLASSES}
        emptyClassName={TABLE_CELL_EMPTY_INLINE_CLASSES}
      />,
      isForce,
      field,
      row,
    );
  }

  // Key-value fields must run before picker handling (they often have targetSchema + array values with ids).
  if (isKeyValueFieldComponent(field)) {
    const rawKv = row ? getRawFieldValue(field, row) : value;
    const keyValueRtl = isRTL(lang);
    return wrapWithForceIcon(
      <div
        className="w-full min-w-0 max-w-full"
        dir={keyValueRtl ? 'rtl' : 'ltr'}
      >
        <KeyValueInputTableCell
          field={field}
          row={row ?? {}}
          rawFieldValue={rawKv}
          schema={schema}
          formatFieldValueOptions={options}
          viewMode={options?.keyValueViewMode === true}
          className="w-full max-w-full"
        />
      </div>,
      isForce,
      field,
      row,
    );
  }

  // Handle picker fields - check for component type or if value is an object/array that looks like a picker value
  const isPickerComponent = field?.component === 'picker' || 
                            field?.component === 'popup-picker' ||
                            field?.component === 'popuppicker' ||
                            field?.component === 'popup-picker-input' ||
                            field?.component === 'pickerinput';
  
  // Check if value looks like a picker value (object/array with id/label structure)
  const looksLikePickerValue = (val: any): boolean => {
    if (Array.isArray(val) && val.length > 0) {
      return val.some(item => 
        (typeof item === 'object' && item !== null && (item.id || item.label || item.name || item.title))
      );
    }
    if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      return !!(val.id || val.label || val.name || val.title || val.value);
    }
    return false;
  };
  
  const isPickerField =
    !isKeyValueFieldComponent(field) &&
    (isPickerComponent ||
      (field?.targetSchema &&
        (typeof resolvedValue === 'object' || Array.isArray(resolvedValue))) ||
      (looksLikePickerValue(resolvedValue) &&
        (typeof resolvedValue === 'object' || Array.isArray(resolvedValue))));
  
  if (isPickerField) {
    // Check if value is an array (even single-item arrays should use BadgeViewer for consistency)
    const isArrayValue = Array.isArray(resolvedValue) && resolvedValue.length > 0;
    
    const isNormalizedArray = isArrayValue && normalizedOptions.length > 0;
    
    // For array values (multi-select or single-item arrays with normalized format),
    // use BadgeViewer to show all items with proper formatting
    // Check if array items look like picker objects (have id, label, name, title, icon, or color)
    const arrayItemsLookLikePicker = isArrayValue && resolvedValue.some((item: any) => 
      typeof item === 'object' && item !== null && 
      (item.id || item.label || item.name || item.title || item.icon || item.color)
    );
    
    if (isNormalizedArray || arrayItemsLookLikePicker) {
      const plainPickerBadges = renderBadgesAsPlainTextIfEnabled(
        field,
        resolvedValue,
        options,
        row,
        showForceIcon,
        lang,
        defaultLang,
      );
      if (plainPickerBadges) return plainPickerBadges;

      const badgeNav = getBadgeViewerNavigationProps(field, row);

      return wrapWithForceIcon(
        <BadgeViewer
          field={field}
          value={resolvedValue}
          badgeVariant={field.roleColor || "default"}
          enforceVariant={false}
          animate={true}
          onBadgeClick={badgeNav.onBadgeClick}
          isItemClickable={badgeNav.isItemClickable}
        />,
        isForce,
        field,
        row
      );
    }
    
    // For single non-array values (including objects), try to get display value
    if (typeof resolvedValue === 'object' && resolvedValue !== null && !Array.isArray(resolvedValue)) {
      const badgeNav = getBadgeViewerNavigationProps(field, row);

      const plainSinglePickerBadges = renderBadgesAsPlainTextIfEnabled(
        field,
        value,
        options,
        row,
        showForceIcon,
        lang,
        defaultLang,
      );
      if (plainSinglePickerBadges) return plainSinglePickerBadges;

      return wrapWithForceIcon(
        <BadgeViewer
          field={field}
          value={value}
          badgeVariant={field.roleColor || "default"}
          enforceVariant={false}
          animate={true}
          onBadgeClick={badgeNav.onBadgeClick}
          isItemClickable={badgeNav.isItemClickable}
        />,
        isForce,
        field,
        row
      );
    }
    
    // For single non-array values (including objects), try to get display value
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      // Try to get display value from the object
      const pickerDisplay = getPickerDisplayValue(field, value, { row });
      if (pickerDisplay) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{pickerDisplay}</span>, isForce, field, row);
      }
      
      // Fallback: try to extract label/name/title/id (resolve translation arrays and firstName/lastName)
      const fallbackDisplay =
        resolveDisplayLabel(value.label, lang, defaultLang) ||
        resolveDisplayLabel(value.name, lang, defaultLang) ||
        resolveDisplayLabel(value.title, lang, defaultLang) ||
        (value.value != null ? String(value.value) : '') ||
        (value.id != null ? String(value.id) : '');
      const fallbackStr = typeof fallbackDisplay === 'string' ? fallbackDisplay.trim() : '';
      if (fallbackStr) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{fallbackStr}</span>, isForce, field, row);
      }
      // Person-style: firstName + lastName
      const first = resolveDisplayLabel(value.firstName, lang, defaultLang).trim();
      const last = resolveDisplayLabel(value.lastName, lang, defaultLang).trim();
      const personDisplay = [first, last].filter(Boolean).join(' ');
      if (personDisplay) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{personDisplay}</span>, isForce, field, row);
      }
      
      // If still no display value, show empty instead of [object Object]
      const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
      const inactiveContent = isInactive && isTitle ? <span className="line-through">{emptyContent}</span> : emptyContent;
      return isForce && isTitle ? (
        <span className="inline-flex items-start gap-1">
          <ForceIcon isForce={isForce} size="md" {...getForceIconRowProps(row)} />
          {inactiveContent}
        </span>
      ) : inactiveContent;
    } else if (Array.isArray(value) && value.length === 0) {
      // Empty array
      const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
      return isInactive && isTitle ? <span className="line-through">{emptyContent}</span> : emptyContent;
    } else {
      // For non-object values, use getPickerDisplayValue
      const pickerDisplay = getPickerDisplayValue(field, value, { row });
      if (pickerDisplay) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{pickerDisplay}</span>, isForce, field, row);
      }
    }
    
    const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
    const inactiveContent = isInactive && isTitle ? <span className="line-through">{emptyContent}</span> : emptyContent;
    return isForce && isTitle ? (
      <span className="inline-flex items-start gap-1">
        <ForceIcon isForce={isForce} size="md" {...getForceIconRowProps(row)} />
        {inactiveContent}
      </span>
    ) : inactiveContent;
  }

  const displayType =
    field?.role === 'url' ? 'url' : field?.component || 'text';
  const componentType = (field?.component || '').toString().toLowerCase();
  const imageImgClassName = options?.imageImgClassName ?? 'max-h-12';

  // File / image / signature-pad: thumbnail + click opens gallery lightbox (never dump base64).
  // Skip dedicated URL/role-url fields (they keep the Open URL button).
  const skipImageThumbForUrlField =
    field?.role === 'url' || componentType === 'url';
  if (
    !skipImageThumbForUrlField &&
    (isImageLikeFieldComponent(field?.component) ||
      field?.role === 'image' ||
      isRenderableFieldImage(resolvedValue) ||
      isRenderableFieldImage(value) ||
      isRenderableFieldImage(rawValueFromRow))
  ) {
    const imageSrc =
      resolveFieldImageSrc(resolvedValue) ||
      resolveFieldImageSrc(value) ||
      resolveFieldImageSrc(rawValueFromRow);
    if (imageSrc) {
      // Avatar role keeps circular Avatar for http(s) photos; data URLs still use the lightbox thumb.
      const isAvatarRole = field?.role === 'avatar' || componentType === 'avatar';
      const isHttpAvatar =
        isAvatarRole &&
        (imageSrc.startsWith('http://') ||
          imageSrc.startsWith('https://') ||
          imageSrc.startsWith('//') ||
          (imageSrc.startsWith('/') && !imageSrc.startsWith('data:')));
      if (!isHttpAvatar) {
        return wrapWithForceIcon(
          renderDataImageUrlThumbnail(imageSrc, {
            className: 'max-w-full',
            imgClassName: imageImgClassName,
          }),
          isForce,
          field,
          row,
        );
      }
    } else if (isImageLikeFieldComponent(field?.component) || field?.role === 'image') {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>,
        isForce,
        field,
        row,
      );
    }
  }

  if (componentType === 'schedule' || componentType === 'cron-schedule' || componentType === 'cron') {
    const scheduleText = describeScheduleFieldValue(value ?? resolvedValue, lang, defaultLang);
    if (!scheduleText) {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>,
        isForce,
        field,
        row,
      );
    }
    return wrapWithForceIcon(
      <span className={TABLE_CELL_VALUE_CLASSES} dir="auto">
        {scheduleText}
      </span>,
      isForce,
      field,
      row,
    );
  }

  if (componentType === 'slider') {
    if (resolvedValue === null || resolvedValue === undefined || resolvedValue === '') {
      return wrapWithForceIcon(
        <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>,
        isForce,
        field,
        row,
      );
    }
    if (options?.preferPlainMetricValues) {
      const plain = formatSliderValuePlainText(field, value ?? resolvedValue, { row, schema });
      return wrapWithForceIcon(
        <span className={cn(FONT_SIZE_FOR_TEXTS, 'leading-relaxed')} dir="auto">
          {plain ?? '—'}
        </span>,
        isForce,
        field,
        row,
        value ?? resolvedValue,
        schema,
      );
    }
    return wrapWithForceIcon(
      <div className="w-full min-w-32 max-w-full">
        {renderSliderValueProgress(field, value ?? resolvedValue, {
          density: options?.sliderDensity ?? 'table',
          row,
          schema,
        })}
      </div>,
      isForce,
      field,
      row,
      value ?? resolvedValue,
      schema,
    );
  }

  if (field && isMarkdownDisplayField(field)) {
    const markdownValue = toSafeCellDisplayString(resolvedValue, lang, defaultLang);
    if (!markdownValue) {
      const emptyContent = (
        <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && 'font-semibold')} dir="auto">
          —
        </span>
      );
      return wrapWithForceIcon(emptyContent, isForce, field, row);
    }
    if (options?.expandLongTextInCell) {
      return wrapWithForceIcon(
        <div
          className={cn(FONT_SIZE_FOR_TEXTS, 'whitespace-pre-wrap break-words leading-relaxed')}
          dir="auto"
        >
          {markdownValue}
        </div>,
        isForce,
        field,
        row,
      );
    }
    const markdownFieldLabel = field?.label || field?.name || 'Markdown';
    const markdownPreview = markdownValue.length > 80
      ? markdownValue.substring(0, 80).trimEnd() + '…'
      : markdownValue;
    return wrapWithForceIcon(
      <FieldContentPreviewTrigger
        preview={markdownPreview}
        content={markdownValue}
        title={markdownFieldLabel}
        mode="markdown"
        titleAttr={markdownValue}
      />,
      isForce,
      field,
      row,
    );
  }

  // Long plain text (textarea): truncate in cell, open full content in drawer (Textarea-like preview).
  if (
    field?.component === 'textarea' ||
    field?.component === 'text-area' ||
    field?.component === 'long-text'
  ) {
    const textValue = toSafeCellDisplayString(resolvedValue, lang, defaultLang);
    if (!textValue) {
      const emptyContent = (
        <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && 'font-semibold')} dir="auto">
          —
        </span>
      );
      return wrapWithForceIcon(emptyContent, isForce, field, row);
    }
    if (options?.expandLongTextInCell) {
      return wrapWithForceIcon(
        <div
          className={cn(FONT_SIZE_FOR_TEXTS, 'whitespace-pre-wrap break-words leading-relaxed')}
          dir="auto"
        >
          {textValue}
        </div>,
        isForce,
        field,
        row,
      );
    }
    const truncateAtRaw = Number(
      field?.truncateLength ??
        field?.metadata?.truncateLength ??
        field?.validation?.truncateLength ??
        120,
    );
    const truncateAt =
      Number.isFinite(truncateAtRaw) && truncateAtRaw > 0 ? Math.floor(truncateAtRaw) : 120;
    const preview =
      textValue.length > truncateAt ? `${textValue.slice(0, truncateAt).trimEnd()}…` : textValue;
    const clampLinesRaw = Number(
      field?.clampLines ?? field?.metadata?.clampLines ?? field?.validation?.clampLines ?? 3,
    );
    const clampLines =
      clampLinesRaw === 1 ||
      clampLinesRaw === 2 ||
      clampLinesRaw === 3 ||
      clampLinesRaw === 4 ||
      clampLinesRaw === 5 ||
      clampLinesRaw === 6
        ? (clampLinesRaw as 1 | 2 | 3 | 4 | 5 | 6)
        : 3;
    const textareaTitle =
      resolveSchemaFieldLabel(field, lang, defaultLang) || field?.label || field?.name || 'Text';
    return wrapWithForceIcon(
      <FieldContentPreviewTrigger
        preview={preview}
        content={textValue}
        title={typeof textareaTitle === 'string' ? textareaTitle : String(textareaTitle)}
        mode="plain"
        titleAttr={textValue}
        clampLines={clampLines}
      />,
      isForce,
      field,
      row,
    );
  }

  // Handle checkbox and switch fields - show as checked/unchecked icon
  if (displayType === 'checkbox' || displayType === 'switch' || componentType === 'checkbox' || componentType === 'switch') {
    return wrapWithForceIcon(
      renderTablePrimitiveValue('switch', value, { lang, defaultLang, className: 'inline-flex items-center' }),
      isForce,
      field,
      row
    );
  }

  // Reversible password: masked preview from GET (`passwordPreview`)
  if (isReversiblePasswordField(field)) {
    const display = resolvePasswordDisplayValue(
      field.name,
      row,
      rawValueFromRow ?? resolvedValue,
    );
    if (!display) {
      return (
        <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && 'font-semibold')} dir="ltr">
          —
        </span>
      );
    }
    return (
      <span className={TABLE_CELL_MUTED_MONO_CLASSES} dir="ltr">
        {display}
      </span>
    );
  }

  // Handle password fields - show masked value
  if (displayType === 'password' || componentType === 'password') {
    const passwordLength = String(value).length;
    const maskedValue = '•'.repeat(Math.max(8, Math.min(passwordLength, 20)));
    return (
      <span className={TABLE_CELL_MUTED_MONO_CLASSES} dir="auto">
        {maskedValue}
      </span>
    );
  }

  // Handle color fields - show colored circle with color name on hover, copy on click
  if (displayType === 'color-picker' || componentType === 'color-picker' || componentType === 'color') {
    const colorValue = String(value).trim();
    
    // Tailwind color name to hex mapping (using Tailwind 500 shade)
    const tailwindColorMap: Record<string, string> = {
      slate: '#64748b',
      gray: '#6b7280',
      zinc: '#71717a',
      neutral: '#737373',
      stone: '#78716c',
      red: '#ef4444',
      orange: '#f97316',
      amber: '#f59e0b',
      yellow: '#eab308',
      lime: '#84cc16',
      green: '#22c55e',
      emerald: '#10b981',
      teal: '#14b8a6',
      cyan: '#06b6d4',
      sky: '#0ea5e9',
      blue: '#3b82f6',
      indigo: '#6366f1',
      violet: '#8b5cf6',
      purple: '#a855f7',
      fuchsia: '#d946ef',
      pink: '#ec4899',
      rose: '#f43f5e',
    };
    
    // Check if it's a hex color
    const isValidHex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(colorValue);
    // Check if it's a Tailwind color name
    const isTailwindColor = tailwindColorMap[colorValue.toLowerCase()];
    
    // Determine display color and label
    let displayColor: string;
    let displayLabel: string;
    
    if (isValidHex) {
      // Hex color format
      displayColor = colorValue;
      displayLabel = colorValue;
    } else if (isTailwindColor) {
      // Tailwind color name
      displayColor = isTailwindColor;
      displayLabel = colorValue.charAt(0).toUpperCase() + colorValue.slice(1);
    } else {
      // Invalid or unknown - use gray default
      displayColor = '#808080';
      displayLabel = colorValue || 'Unknown';
    }
    
    const handleCopyColor = async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(colorValue);
        toast.success(`Color "${displayLabel}" copied to clipboard`);
      } catch (err) {
        toast.error('Failed to copy color');
      }
    };
    
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 shadow-sm cursor-pointer hover:scale-110 transition-transform duration-200"
              style={{ backgroundColor: displayColor }}
              onClick={handleCopyColor}
              title={`Click to copy ${displayLabel}`}
            />
          </TooltipTrigger>
          <TooltipContent>
            <p className={cn('font-mono', FONT_SIZE_FOR_TEXTS)}>{displayLabel}</p>
            <p className={cn(FONT_SIZE_FOR_TEXTS, 'text-slate-500 mt-1')}>Click to copy</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Handle icon fields - show icon using IconRenderer
  if (displayType === 'icon' || componentType === 'icon' || field?.role === 'icon') {
    const iconName = String(value).trim();
    if (!iconName) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    
    if (!isValidLucideIcon(iconName)) {
      return <span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{iconName}</span>;
    }
    
    return (
      <div className="inline-flex items-center">
        <IconRenderer iconName={iconName} className="h-4 w-4 text-slate-600 dark:text-slate-400" />
      </div>
    );
  }

  // Handle avatar fields - show avatar image from URL
  if (displayType === 'avatar' || componentType === 'avatar' || field?.role === 'avatar') {
    const avatarUrl = resolveFieldImageSrc(value) || String(value ?? '').trim();
    // Check if it's a valid URL (including data:image for rare avatar data URLs)
    const isValidUrl = avatarUrl && (
      avatarUrl.startsWith('http://') || 
      avatarUrl.startsWith('https://') || 
      avatarUrl.startsWith('//') ||
      avatarUrl.startsWith('/') ||
      avatarUrl.startsWith('data:image/')
    );
    
    // Get fallback text from title field or field name
    const getInitials = (text: string): string => {
      if (!text) return '?';
      
      const words = text.trim().split(/\s+/).filter(word => word.length > 0);
      
      if (words.length === 0) return '?';
      
      if (words.length === 1) {
        // Single word: take first two characters
        return words[0].substring(0, 2).toUpperCase();
      }
      
      if (words.length === 2) {
        // Two words: take first letter of each
        return (words[0][0] + words[1][0]).toUpperCase();
      }
      
      // More than 2 words: first letter of first two words + first letter of last word
      return (words[0][0] + words[1][0] + words[words.length - 1][0]).toUpperCase();
    };
    
    const titleField = row
      ? resolveDisplayLabel(row.name, lang, defaultLang) ||
        resolveDisplayLabel(row.title, lang, defaultLang) ||
        resolveDisplayLabel(row.label, lang, defaultLang)
      : '';
    const fallbackText = getInitials(titleField);
    
    if (isValidUrl) {
      const normalizedUrl = avatarUrl.startsWith('//') ? `https:${avatarUrl}` : avatarUrl;
      return (
        <Avatar
          src={normalizedUrl}
          alt={titleField || 'Avatar'}
          fallback={fallbackText}
          size="md"
          variant="default"
          className="border border-slate-200 dark:border-slate-700"
        >
          {fallbackText}
        </Avatar>
      );
    }
    
    // If not a valid URL, show fallback avatar
    return (
      <Avatar
        alt={titleField || 'Avatar'}
        fallback={fallbackText}
        size="md"
        variant="default"
        className="border border-slate-200 dark:border-slate-700"
      >
        {fallbackText}
      </Avatar>
    );
  }

  // Handle status field - check by role OR by name (status field in system section might not have role set)
  if (field?.role === 'status' || field?.name === 'status') {
    const statusOptions = field.options || [];
    const primaryOption = normalizedOptions[0];
    
    // Extract raw value item for direct property access (color, icon, etc.)
    // Handle both array format [{}] and single object format {}
    // IMPORTANT: Extract BEFORE normalization to preserve all properties
    let rawValueItem: any = null;
    if (Array.isArray(value) && value.length > 0) {
      // Get the first item from the array - this should contain the full status object with color
      rawValueItem = typeof value[0] === 'object' && value[0] !== null ? value[0] : null;
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      rawValueItem = value;
    }
    
    const statusValue = primaryOption?.id ?? String(
      Array.isArray(value) ? (value[0]?.id || value[0]) : value
    );
    const badgeConfig = getBadgeConfig(statusValue, statusOptions);
    
    // Find matching option from statusOptions by ID to get color/icon
    let matchedOption: any = null;
    if (statusValue && statusOptions.length > 0) {
      matchedOption = statusOptions.find((opt: any) => 
        String(opt?.id || opt?.value) === String(statusValue)
      );
    }
    
    // Get color from multiple sources with priority: raw value item > normalized option > matched option > field config > badge config
    // CRITICAL: rawValueItem should have the color if the value is an object/array with color property
    // primaryOption should also have color since normalizeOptionArray preserves all properties via spread
    const badgeColor = (rawValueItem?.color && typeof rawValueItem.color === 'string' ? rawValueItem.color.trim() : null) ||
                       (primaryOption?.color && typeof primaryOption.color === 'string' ? primaryOption.color.trim() : null) ||
                       (matchedOption?.color && typeof matchedOption.color === 'string' ? matchedOption.color.trim() : null) ||
                       (field.roleColor && typeof field.roleColor === 'string' ? field.roleColor.trim() : null) ||
                       (badgeConfig?.color && typeof badgeConfig.color === 'string' ? badgeConfig.color.trim() : null) ||
                       null;
    
    // Get icon from multiple sources with priority: raw value item > normalized option > matched option > badge config
    const badgeIcon = rawValueItem?.icon || 
                   primaryOption?.icon || 
                   matchedOption?.icon ||
                   badgeConfig?.icon;
    
    // Get label from multiple sources (resolve translations — entityTypeGroup / API may use [{ en }, { fa }] on options or row)
    const badgeLabel =
      resolveDisplayLabel(
        primaryOption?.label ??
          rawValueItem?.label ??
          matchedOption?.label ??
          badgeConfig?.label ??
          'Unknown',
        lang,
        defaultLang
      ).trim() || 'Unknown';

    const plainStatus = renderPlainTextLabelIfEnabled(
      badgeLabel,
      options,
      field,
      row,
      showForceIcon
    );
    if (plainStatus) return plainStatus;

    const statusId = String(rawValueItem?.id ?? primaryOption?.id ?? matchedOption?.id ?? '');
    const statusIcon = resolveEntityRoleBadgeIcon('status', badgeIcon, badgeLabel, statusId);
    const statusColor = resolveEntityRoleBadgeColor('status', badgeColor, badgeLabel, statusId);

    return wrapWithForceIcon(
      renderColoredRoleBadge({
        badgeColor: statusColor,
        badgeIcon: statusIcon,
        badgeLabel,
      }),
      isForce,
      field,
      row
    );
  }

  if (field?.role === 'entityType' || field?.role === 'entityCategory') {
    const entityTypeOptions = field.options || [];
    const primaryOption = normalizedOptions[0];
    
    // Extract raw value item for direct property access (color, icon, etc.)
    // Handle both array format [{}] and single object format {}
    let rawValueItem: any = null;
    if (Array.isArray(value) && value.length > 0) {
      rawValueItem = typeof value[0] === 'object' && value[0] !== null ? value[0] : null;
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      rawValueItem = value;
    }
    
    const entityTypeValue = primaryOption?.id ?? String(
      Array.isArray(value) ? (value[0]?.id || value[0]) : value
    );
    const badgeConfig = getBadgeConfig(entityTypeValue, entityTypeOptions);
    
    // Find matching option from entityTypeOptions by ID to get color/icon
    let matchedOption: any = null;
    if (entityTypeValue && entityTypeOptions.length > 0) {
      matchedOption = entityTypeOptions.find((opt: any) => 
        String(opt?.id || opt?.value) === String(entityTypeValue)
      );
    }
    
    // Get color from multiple sources with priority: raw value item > normalized option > matched option > field config > badge config
    // Ensure we get the actual color string value
    const badgeColor = (rawValueItem?.color && typeof rawValueItem.color === 'string' ? rawValueItem.color.trim() : null) ||
                       (primaryOption?.color && typeof primaryOption.color === 'string' ? primaryOption.color.trim() : null) ||
                       (matchedOption?.color && typeof matchedOption.color === 'string' ? matchedOption.color.trim() : null) ||
                       (field.roleColor && typeof field.roleColor === 'string' ? field.roleColor.trim() : null) ||
                       (badgeConfig?.color && typeof badgeConfig.color === 'string' ? badgeConfig.color.trim() : null) ||
                       null;
    
    // Get icon from multiple sources with priority: raw value item > normalized option > matched option > badge config
    const badgeIcon = rawValueItem?.icon || 
                   primaryOption?.icon || 
                   matchedOption?.icon ||
                   badgeConfig?.icon;
    
    // Get label from multiple sources (entityTypeGroup options often store translated labels; raw row may mirror that shape)
    const badgeLabel =
      resolveDisplayLabel(
        primaryOption?.label ??
          rawValueItem?.label ??
          matchedOption?.label ??
          badgeConfig?.label ??
          'Unknown',
        lang,
        defaultLang
      ).trim() || 'Unknown';

    const plainEntityType = renderPlainTextLabelIfEnabled(
      badgeLabel,
      options,
      field,
      row,
      showForceIcon
    );
    if (plainEntityType) return plainEntityType;

    const entityRole = field.role === 'entityCategory' ? 'entityCategory' : 'entityType';
    const entityId = String(entityTypeValue ?? '');
    const entityIcon = resolveEntityRoleBadgeIcon(entityRole, badgeIcon, badgeLabel, entityId);
    const entityColor = resolveEntityRoleBadgeColor(entityRole, badgeColor, badgeLabel, entityId);

    return wrapWithForceIcon(
      renderColoredRoleBadge({
        badgeColor: entityColor,
        badgeIcon: entityIcon,
        badgeLabel,
      }),
      isForce,
      field,
      row
    );
  }

  // View rating: by role or by component (e.g. project-proposal, lean-management rating fields) – view-only, cursor default
  if (field?.role === 'rating' || field?.component === 'rating') {
    if (options?.preferPlainMetricValues) {
      const plain = formatRatingValuePlainText(field, value ?? resolvedValue, { row, schema });
      return wrapWithForceIcon(
        <span className={cn(FONT_SIZE_FOR_TEXTS, 'leading-relaxed tabular-nums')} dir="auto">
          {plain || '—'}
        </span>,
        isForce,
        field,
        row,
        value ?? resolvedValue,
        schema,
        true,
      );
    }
    return wrapWithForceIcon(
      <div className="inline-flex items-center cursor-default">
        {renderRatingValue(value, { size: 'sm', showValue: true, readOnly: true })}
      </div>,
      isForce,
      field,
      row
    );
  }

  // Handle code role - show as linked entity code
  if (field?.role === 'code') {
    if (!value && value !== 0) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    const plainCode = renderPlainTextLabelIfEnabled(
      String(value),
      options,
      field,
      row,
      showForceIcon,
      'font-mono'
    );
    if (plainCode) return plainCode;
    const href = row
      ? resolveEntityRecordPageHref(row as Record<string, unknown>, schema)
      : undefined;
    return wrapWithForceIcon(
      <EntityRecordCodeLink
        code={value}
        href={href}
        highlightQuery={highlightQuery}
        stopPropagation
        nowrap
        actionsPlacement="inline"
      />,
      isForce,
      field,
      row
    );
  }

  // Handle duedate role — tiered badge by days remaining, or countdown when due soon
  if (field?.role === 'duedate' || field?.name === 'dueDate') {
    if (!value || value === '' || value === null || value === undefined) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }

    let dateValue: string | Date | null = null;
    if (value instanceof Date) {
      dateValue = value;
    } else if (typeof value === 'string' && value.trim() !== '') {
      const parsedDate = new Date(value);
      if (!isNaN(parsedDate.getTime())) {
        dateValue = parsedDate;
      }
    }

    if (!dateValue) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }

    const isDateOnly = field?.component === 'date';
    const d = dateValue instanceof Date ? dateValue : new Date(dateValue);
    const fieldLabel = resolveSchemaFieldLabel(field, lang, defaultLang);

    return wrapWithForceIcon(
      renderDueDateTableCell(d, {
        includeTime: !isDateOnly,
        lang,
        dateFormatVariant,
        fieldLabel,
        omitDueDateDistance: options?.omitDueDateDistance,
        omitDateIcon: options?.renderBadgesAsPlainText,
      }),
      isForce,
      field,
      row,
    );
  }

  // Handle person role - show avatar and label
  if (field?.role === 'person') {
    if (!value || (Array.isArray(value) && value.length === 0)) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    
    // Normalize value to array format
    const normalizedValue = Array.isArray(value) ? value : [value];
    if (normalizedValue.length === 0) {
      return <span className={TABLE_CELL_EMPTY_INLINE_CLASSES}>—</span>;
    }
    
    // Get first person (assignedTo is typically single-select)
    const person = normalizedValue[0];
    const normalizedPerson = normalizeOptionArray(person)[0];
    
    // Get person details (resolve translation arrays for label/name and firstName/lastName)
    const resolvedLabel =
      normalizedPerson?.label ||
      (person?.label != null ? resolveDisplayLabel(person.label, lang, defaultLang) : '');
    const resolvedName =
      person?.name != null ? resolveDisplayLabel(person.name, lang, defaultLang) : '';
    const firstLast = [resolveDisplayLabel(person?.firstName, lang, defaultLang), resolveDisplayLabel(person?.lastName, lang, defaultLang)]
      .filter(Boolean)
      .join(' ')
      .trim();
    const personId = normalizedPerson?.id || normalizedPerson?.normalized?.id || person?.id || null;
    const personLabel =
      (resolvedLabel && resolvedLabel !== personId ? resolvedLabel : '') ||
      (resolvedName && resolvedName !== personId ? resolvedName : '') ||
      firstLast ||
      person?.email ||
      'Unknown';
    const personAvatar = normalizedPerson?.avatar || normalizedPerson?.normalized?.avatar || person?.avatar || person?.image || person?.avatarUrl || null;
    
    // Convert person data to AvatarUser format
    const userData = {
      ...person,
      ...normalizedPerson,
      id: personId,
      label: personLabel,
      name: personLabel,
      email: person?.email || normalizedPerson?.email || normalizedPerson?.normalized?.email || null,
      avatarUrl: personAvatar,
      firstName: person?.firstName || normalizedPerson?.firstName || normalizedPerson?.normalized?.firstName || null,
      lastName: person?.lastName || normalizedPerson?.lastName || normalizedPerson?.normalized?.lastName || null,
      username: person?.username || normalizedPerson?.username || normalizedPerson?.normalized?.username || null,
      postTitle: person?.postTitle || normalizedPerson?.postTitle || normalizedPerson?.normalized?.postTitle || null,
      company: person?.company || normalizedPerson?.company || normalizedPerson?.normalized?.company || null,
    };
    
    return wrapWithForceIcon(
      <div className="inline-flex items-center gap-2">
        <AvatarUser
          user={userData}
          avatarType="user"
          size="sm"
          showDialog={true}
        />
        <span className={cn(TABLE_CELL_VALUE_INLINE_CLASSES, 'min-w-0 flex-1')} dir="auto">{personLabel}</span>
      </div>,
      isForce,
      field,
      row
    );
  }

  const candidateComponents = new Set([
    'select',
    'checkbox',
    'radio',
    'popup-picker',
    'popuppicker',
    'popup-picker-input',
    'picker',
    'pickerinput',
    'combo',
    'multiselect',
    'multi-select',
  ]);
  const componentKey = (field?.component || '').toString().toLowerCase();
  const hasFieldOptions = Array.isArray(field?.options) && field.options.length > 0;
  // Exclude list-input and checklist from badge rendering (handled separately above)
  const shouldRenderAsBadges =
    (field?.role === 'badge' || candidateComponents.has(componentKey)) &&
    componentKey !== 'list-input' &&
    componentKey !== 'listinput' &&
    componentKey !== 'checklist' &&
    (hasStructuredOptions || hasFieldOptions || Array.isArray(value));

  if (shouldRenderAsBadges) {
    const plainStructuredBadges = renderBadgesAsPlainTextIfEnabled(
      field,
      value,
      options,
      row,
      showForceIcon,
      lang,
      defaultLang,
    );
    if (plainStructuredBadges) return plainStructuredBadges;

    const badgeNav = getBadgeViewerNavigationProps(field, row);

    return wrapWithForceIcon(
      <BadgeViewer
        field={field}
        value={value}
        badgeVariant={field.roleColor || "default"}
        enforceVariant={false}
        animate={true}
        onBadgeClick={badgeNav.onBadgeClick}
        isItemClickable={badgeNav.isItemClickable}
      />,
      isForce,
      field,
      row
    );
  }

  // Handle datetime fields early (before switch) to ensure they're caught
  // Check both displayType and componentType to catch all variations
  if (displayType === 'datetime' || displayType === 'datetime-local' || 
      componentType === 'datetime' || componentType === 'datetime-local') {
    try {
      const dateValue = typeof value === 'string' ? new Date(value) : value;
      if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
        return wrapWithForceIcon(
          renderTableDateCellWithIcon(
            dateValue,
            true,
            lang,
            buildTableDateCellRenderOptions(dateFormatVariant, options)
          ),
          isForce,
          field,
          row
        );
      }
      // If date parsing fails, fall through to default handling
    } catch {
      // If date parsing fails, fall through to default handling
    }
  }

  switch (displayType) {
    case 'currency':
      return wrapWithForceIcon(
        <span className={TABLE_CELL_NOWRAP_VALUE_CLASSES} dir="auto">
          {formatCurrency(typeof value === 'number' ? value : parseFloat(value) || 0)}
        </span>,
        isForce,
        field,
        row
      );
    case 'percentage': {
      const numValue = typeof value === 'number' ? value : parseFloat(value) || 0;
      return wrapWithForceIcon(
        <span className={TABLE_CELL_NOWRAP_VALUE_CLASSES} dir="auto">{numValue.toFixed(2)}%</span>,
        isForce,
        field,
        row
      );
    }
    case 'number':
      return wrapWithForceIcon(
        renderTablePrimitiveValue('number', typeof value === 'number' ? value : parseFloat(String(value)) || 0, {
          lang,
          defaultLang,
          className: TABLE_CELL_NOWRAP_VALUE_CLASSES,
        }),
        isForce,
        field,
        row,
        value ?? resolvedValue,
        schema,
      );
    case 'date':
      try {
        const dateValue = typeof value === 'string' ? new Date(value) : value;
        if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
          return wrapWithForceIcon(
            renderTableDateCellWithIcon(
              dateValue,
              false,
              lang,
              buildTableDateCellRenderOptions(dateFormatVariant, options)
            ),
            isForce,
            field,
            row
          );
        }
        return wrapCellOrDataImage(resolvedValue, isForce, field, row, '');
      } catch {
        return wrapCellOrDataImage(resolvedValue, isForce, field, row, '');
      }
    case 'datetime':
    case 'datetime-local':
      try {
        const dateValue = typeof value === 'string' ? new Date(value) : value;
        if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
          return wrapWithForceIcon(
            renderTableDateCellWithIcon(
              dateValue,
              true,
              lang,
              buildTableDateCellRenderOptions(dateFormatVariant, options)
            ),
            isForce,
            field,
            row
          );
        }
        return wrapCellOrDataImage(resolvedValue, isForce, field, row);
      } catch {
        return wrapCellOrDataImage(resolvedValue, isForce, field, row);
      }
    case 'url': {
      const stringValue = toSafeCellDisplayString(resolvedValue, lang, defaultLang);
      if (isDataImageUrlString(stringValue)) {
        return wrapWithForceIcon(
          renderDataImageUrlThumbnail(stringValue, { className: 'max-w-full' }),
          isForce,
          field,
          row
        );
      }
      return wrapWithForceIcon(
        <UrlRoleFieldButton
          field={field}
          value={resolvedValue}
          language={lang}
          defaultLang={defaultLang}
          size="xs"
          variant="outline"
        />,
        isForce,
        field,
        row
      );
    }
    case 'array':
    case 'checkbox':
      if (displayStrings.length > 0) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{displayStrings.join(', ')}</span>, isForce, field, row);
      }
      if (Array.isArray(value) && !isTranslationArray(value)) {
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{value.join(', ')}</span>, isForce, field, row);
      }
      return wrapCellOrDataImage(resolvedValue, isForce, field, row);
    default:
      if (hasStructuredOptions) {
        const joined = getJoinedDisplayString(resolvedValue);
        if (joined) {
          return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{joined}</span>, isForce, field, row);
        }
      }
      if (normalizedOptions.length > 0 && !(Array.isArray(value) || typeof value === 'object')) {
        const label = normalizedOptions[0].label ?? normalizedOptions[0].id;
        return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{String(label)}</span>, isForce, field, row);
      }
      
      // Handle object values that weren't caught by picker field check
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // Try to extract a display value (resolve translation arrays and firstName/lastName)
        const objectDisplay =
          resolveDisplayLabel(value.label, lang, defaultLang) ||
          resolveDisplayLabel(value.name, lang, defaultLang) ||
          resolveDisplayLabel(value.title, lang, defaultLang) ||
          (value.value != null ? String(value.value) : '') ||
          (value.id != null ? String(value.id) : '');
        const objectStr = typeof objectDisplay === 'string' ? objectDisplay.trim() : '';
        if (objectStr) {
          if (isDataImageUrlString(objectStr)) {
            return wrapWithForceIcon(
              renderDataImageUrlThumbnail(objectStr, { className: 'max-w-full' }),
              isForce,
              field,
              row
            );
          }
          return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{objectStr}</span>, isForce, field, row);
        }
        const first = resolveDisplayLabel(value.firstName, lang, defaultLang).trim();
        const last = resolveDisplayLabel(value.lastName, lang, defaultLang).trim();
        const personStr = [first, last].filter(Boolean).join(' ');
        if (personStr) {
          return wrapWithForceIcon(<span className={TABLE_CELL_VALUE_CLASSES} dir="auto">{personStr}</span>, isForce, field, row);
        }
        // If no display value found, show empty instead of [object Object]
        const emptyContent = <span className={cn(TABLE_CELL_EMPTY_CLASSES, isTitle && "font-semibold")} dir="auto">—</span>;
        return isInactive && isTitle ? <span className="line-through">{emptyContent}</span> : emptyContent;
      }

      // Localized record / translation array that survived earlier resolution (e.g. [{ fa: "…" }])
      if (
        (Array.isArray(resolvedValue) && isLocaleTranslationArray(resolvedValue)) ||
        (typeof resolvedValue === 'object' &&
          resolvedValue !== null &&
          !Array.isArray(resolvedValue) &&
          resolveDisplayLabel(resolvedValue, lang, defaultLang))
      ) {
        const localized = toSafeCellDisplayString(resolvedValue, lang, defaultLang);
        if (localized) {
          return wrapWithForceIcon(
            <span className={TABLE_CELL_VALUE_CLASSES} dir="auto">
              {localized}
            </span>,
            isForce,
            field,
            row,
          );
        }
      }
      
      // Check if it's a URL even if not explicitly typed as url / role
      const stringValue = toSafeCellDisplayString(resolvedValue, lang, defaultLang);
      const isUrl = stringValue.startsWith('http://') || stringValue.startsWith('https://') || stringValue.startsWith('//');
      if (isUrl && (field?.component === 'url' || field?.role === 'url')) {
        return wrapWithForceIcon(
          <UrlRoleFieldButton
            field={field}
            value={resolvedValue}
            language={lang}
            defaultLang={defaultLang}
            size="xs"
            variant="outline"
          />,
          isForce,
          field,
          row
        );
      }
      
      // Check if it's an ISO datetime string (e.g., "2025-12-28T14:30" or "2025-12-28T14:30:00")
      // This handles cases where datetime values aren't explicitly typed as datetime component
      const isoDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d{3})?(Z|[+-]\d{2}:\d{2})?$/;
      if (isoDateTimePattern.test(stringValue.trim())) {
        try {
          const dateValue = new Date(stringValue);
          if (!isNaN(dateValue.getTime())) {
            // Check if field component is 'date' (not 'datetime' or 'datetime-local')
            const isDateOnly = field?.component === 'date';
            
            return wrapWithForceIcon(
              renderTableDateCellWithIcon(
                dateValue,
                !isDateOnly,
                lang,
                buildTableDateCellRenderOptions(dateFormatVariant, options)
              ),
              isForce,
              field,
              row
            );
          }
        } catch {
          // Fall through to default string display
        }
      }
      
      if (isDataImageUrlString(stringValue)) {
        return wrapWithForceIcon(
          renderDataImageUrlThumbnail(stringValue, { className: 'max-w-full' }),
          isForce,
          field,
          row
        );
      }
      return wrapWithForceIcon(
        <span className={TABLE_CELL_VALUE_CLASSES} dir="auto">
          {stringValue}
        </span>,
        isForce,
        field,
        row,
        value ?? resolvedValue,
        schema,
      );
  } // switch (displayType)
  } finally {
    formatFieldValueSchemaContext = undefined;
  }
};


