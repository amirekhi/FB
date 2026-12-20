'use client';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  resolveSchemaAvatarFallbackIcon,
  USERS_AVATAR_FALLBACK_ICON,
} from '@/gradian-ui/data-display/utils/avatar-utils';
import { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { cn } from '@/gradian-ui/shared/utils';
import { UI_PARAMS, FORM_CONTAINER_ALT_BG_CLASSES } from '@/gradian-ui/shared/configs/ui-config';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckSquare, ChevronDown, ChevronLeft, ChevronRight, Inbox, Info, List, Loader2, Plus, RefreshCw, SearchX, Square, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLatestRef } from '@/gradian-ui/shared/hooks/use-latest-ref';
import { useQueryClient } from '@tanstack/react-query';
import {
  getArrayValuesByRole,
  getFieldsByRole,
  getSingleValueByRole,
  getValueByRole,
  getConcatenatedValueByRole,
} from '../utils/field-resolver';
import { formatFieldValueTextForRoleDisplay } from '../utils/role-field-display';
import { resolveEntityFieldRawValue } from '@/gradian-ui/shared/utils/json-utils';
import {
  getAvatarUrlFromUsername,
  toSameSiteAvatarSrc,
} from '@/gradian-ui/shared/utils/avatar-url';
import {
  pickerEntityHasDisplayLabel,
  resolvePickerItemRawTitleChain,
} from '../utils/picker-item-title';
import {
  buildSourceColumnRolesFromColumnMap,
  buildSourceColumnRolesFromSchema,
  getValueByRoleFromSourceColumns,
  LOOKUPS_SOURCE_COLUMN_ROLES,
  resolveSourcePickerFlatDisplay,
  resolvePickerItemCode,
  shouldPreferSourceDrivenPickerDisplay,
  splitPickerChipLabel,
  type SourceColumnRole,
  type SourcePickerFlatDisplay,
} from '../utils/picker-source-display.util';
import { Avatar } from './Avatar';
import { CodeBadge } from './CodeBadge';
import { SearchInput } from './SearchInput';
import { normalizeOptionArray, normalizeOptionEntry, NormalizedOption } from '../utils/option-normalizer';
import { BadgeOption, getBadgeMetadata } from '../utils/badge-utils';
import { renderHighlightedText } from '@/gradian-ui/shared/utils/highlighter';
import { formatFieldValue, getFieldValue } from '@/gradian-ui/data-display/table/utils/field-formatters';
import { getBadgeConfig } from '@/gradian-ui/data-display/utils';
import { resolveSystemGroupBadgeMetadata } from '@/gradian-ui/data-display/utils/resolve-system-group-badge.util';
import {
  openOptionItemUrl,
  resolveOptionItemUrl,
} from '@/gradian-ui/data-display/table/utils/badge-entity-navigation.util';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cacheSchemaClientSide } from '@/gradian-ui/schema-manager/utils/schema-client-cache';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { IconBox, resolveIconBoxColor } from './IconBox';
import { AddButtonFull } from './AddButtonFull';
import { PopupViewSwitcher, type PopupViewMode } from './PopupViewSwitcher';
import { EndLine } from '@/gradian-ui/layout';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { ColumnMapConfig, extractItemsFromPayload, extractMetaFromPayload, mapRequestParams } from '@/gradian-ui/shared/utils/column-mapper';
import {
  countNewUniquePickerItems,
  resolvePickerPageMetaAfterFetch,
} from '@/gradian-ui/form-builder/form-elements/utils/popup-picker-page-meta.util';
import { useCompanyStore } from '@/stores/company.store';
import { useUserStore } from '@/stores/user.store';
import { checkSchemaAccess } from '@/gradian-ui/shared/utils/access-control';
import { schemaPermissionsInclude } from '@/gradian-ui/shared/utils/schema-permissions';
import { sortOptions, SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { buildHierarchyTree, getAncestorIds, getParentIdFromEntity, HierarchyNode } from '@/gradian-ui/schema-manager/utils/hierarchy-utils';
import { useLazyHierarchy } from '@/gradian-ui/data-display/hierarchy/useLazyHierarchy';
import { HierarchyExpandButtons } from '@/gradian-ui/data-display/hierarchy/HierarchyExpandButtons';
import { FormModal } from '@/gradian-ui/form-builder/components/FormModal';
import { ExpandCollapseControls } from '@/gradian-ui/data-display/components/HierarchyExpandCollapseControls';
import {
  fetchOptionsFromSchemaOrUrl,
  isOptionsFetchError,
} from '../utils/fetch-options-utils';
import { CompanySelector } from '@/components/layout/CompanySelector';
import { getT, getDefaultLanguage, isRTL, resolveFromTranslationsArray, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { resolveLocalizedField } from '@/gradian-ui/shared/utils/localization';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { API_ENDPOINTS } from '@/gradian-ui/shared/constants';
import { segmentedFieldChipClasses } from '../utils/field-styles';
import { useLanguageStore } from '@/stores/language.store';
import {
  getSchemaTranslatedPluralName,
  getSchemaTranslatedSingularName,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { FormAlert, type FormAlertMessage } from '@/components/ui/form-alert';
import {
  collectLocalizedSearchStrings,
  entityMatchesSearch,
} from '@/gradian-ui/shared/domain/utils/entity-role-search.util';
import { omitBlankQueryParamValues } from '@/gradian-ui/form-builder/utils/query-params-template.util';
import {
  applyPassSearchKeywordToQueryParams,
  parseLookupIdFromOptionsUrl,
} from '@/gradian-ui/form-builder/utils/lookup-context-query-params.util';
import {
  ensureLookupParametersLoaded,
  getCachedLookupParameters,
} from '@/gradian-ui/form-builder/form-elements/hooks/useLookupContextQueryParams';

function mergeStaticQueryParamsInto(
  target: Record<string, string>,
  params?: Record<string, string | number | boolean | null | undefined>,
): void {
  const filtered = omitBlankQueryParamValues(params as Record<string, unknown> | undefined);
  if (!filtered) return;
  for (const [key, value] of Object.entries(filtered)) {
    target[key] = String(value);
  }
}

function isPickerFetchAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

const cardVariants = {
  hidden: { opacity: 0, y: 4 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: 'easeOut' as const,
      delay: Math.min(index * UI_PARAMS.CARD_INDEX_DELAY.STEP * 0.4, UI_PARAMS.CARD_INDEX_DELAY.MAX * 0.5),
    },
  }),
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: 0.2,
      ease: 'easeOut' as const,
    },
  },
};

const PICKER_SKELETON_TITLE_WIDTHS = ['w-36', 'w-44', 'w-32', 'w-40', 'w-28', 'w-48'] as const;
const PICKER_SKELETON_SUBTITLE_WIDTHS = ['w-24', 'w-32', 'w-20', 'w-28'] as const;

/** Dense single-line title/meta — scan many picker rows without tall cards. */
const PICKER_TITLE_TEXT_CLASSES =
  'text-xs font-semibold truncate leading-snug py-px transition-colors';
const PICKER_META_TEXT_CLASSES =
  'text-[11px] text-slate-500 dark:text-slate-400 truncate leading-snug';
const PICKER_META_TRUNCATE_TEXT_CLASSES = PICKER_META_TEXT_CLASSES;
/** Compact badge layout — soft tint applied separately. */
const PICKER_ITEM_BADGE_LAYOUT =
  'inline-flex h-5 max-w-[8.5rem] min-w-0 flex-nowrap items-center gap-0.5 rounded-full border px-1.5 py-0 text-[10px] font-medium leading-none whitespace-nowrap';
const PICKER_ITEM_BADGE_ICON_ONLY_LAYOUT =
  'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border p-0';
const PICKER_ITEM_BADGE_ICON_CLASSES = 'h-2.5 w-2.5 shrink-0';
const PICKER_ITEM_BADGE_LABEL_CLASSES =
  'min-w-0 truncate text-start leading-none';

/** Soft pastel badge tones — colorful but quiet (no solid fills). */
const PICKER_SOFT_BADGE_TONES: Record<string, string> = {
  violet:
    'border-violet-200/55 bg-violet-50/75 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-200',
  purple:
    'border-purple-200/55 bg-purple-50/75 text-purple-700 dark:border-purple-400/25 dark:bg-purple-500/15 dark:text-purple-200',
  fuchsia:
    'border-fuchsia-200/55 bg-fuchsia-50/75 text-fuchsia-700 dark:border-fuchsia-400/25 dark:bg-fuchsia-500/15 dark:text-fuchsia-200',
  pink:
    'border-pink-200/55 bg-pink-50/75 text-pink-700 dark:border-pink-400/25 dark:bg-pink-500/15 dark:text-pink-200',
  rose:
    'border-rose-200/55 bg-rose-50/75 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200',
  red:
    'border-rose-200/55 bg-rose-50/70 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200',
  orange:
    'border-orange-200/55 bg-orange-50/75 text-orange-700 dark:border-orange-400/25 dark:bg-orange-500/15 dark:text-orange-200',
  amber:
    'border-amber-200/55 bg-amber-50/75 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-200',
  yellow:
    'border-amber-200/55 bg-amber-50/70 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-200',
  lime:
    'border-lime-200/55 bg-lime-50/75 text-lime-800 dark:border-lime-400/25 dark:bg-lime-500/15 dark:text-lime-200',
  green:
    'border-emerald-200/55 bg-emerald-50/75 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200',
  emerald:
    'border-emerald-200/55 bg-emerald-50/75 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200',
  teal:
    'border-teal-200/55 bg-teal-50/75 text-teal-700 dark:border-teal-400/25 dark:bg-teal-500/15 dark:text-teal-200',
  cyan:
    'border-cyan-200/55 bg-cyan-50/75 text-cyan-700 dark:border-cyan-400/25 dark:bg-cyan-500/15 dark:text-cyan-200',
  sky:
    'border-sky-200/55 bg-sky-50/75 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-200',
  blue:
    'border-sky-200/55 bg-sky-50/70 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/12 dark:text-sky-200',
  indigo:
    'border-indigo-200/55 bg-indigo-50/75 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-200',
  slate:
    'border-slate-200/70 bg-slate-50/90 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300',
  gray:
    'border-slate-200/70 bg-slate-50/90 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300',
  zinc:
    'border-zinc-200/70 bg-zinc-50/90 text-zinc-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300',
  neutral:
    'border-neutral-200/70 bg-neutral-50/90 text-neutral-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-300',
  stone:
    'border-stone-200/70 bg-stone-50/90 text-stone-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-300',
  success:
    'border-emerald-200/55 bg-emerald-50/75 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200',
  warning:
    'border-amber-200/55 bg-amber-50/75 text-amber-800 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-200',
  danger:
    'border-rose-200/55 bg-rose-50/70 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200',
  destructive:
    'border-rose-200/55 bg-rose-50/70 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200',
  info:
    'border-sky-200/55 bg-sky-50/75 text-sky-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-200',
  primary:
    'border-violet-200/55 bg-violet-50/75 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-200',
  default:
    'border-violet-200/55 bg-violet-50/75 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-200',
  muted:
    'border-slate-200/70 bg-slate-50/90 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300',
  secondary:
    'border-slate-200/70 bg-slate-50/90 text-slate-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300',
};

/** Soft cycle when an item has no meaningful color — keeps selected tray lively but calm. */
const PICKER_SOFT_COLOR_CYCLE = [
  'violet',
  'teal',
  'amber',
  'rose',
  'sky',
  'emerald',
  'orange',
  'indigo',
] as const;

const PICKER_SOFT_NEUTRAL_KEYS = new Set([
  'slate',
  'gray',
  'grey',
  'zinc',
  'neutral',
  'stone',
  'muted',
  'secondary',
]);

const hashPickerSoftTone = (key: string): (typeof PICKER_SOFT_COLOR_CYCLE)[number] => {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PICKER_SOFT_COLOR_CYCLE[hash % PICKER_SOFT_COLOR_CYCLE.length];
};

const resolvePickerSoftBadgeTone = (
  color?: string | null,
  fallbackKey?: string,
): { className: string; style?: React.CSSProperties } => {
  const raw = typeof color === 'string' ? color.trim() : '';
  if (raw.startsWith('#')) {
    return {
      className: 'border-transparent',
      style: {
        backgroundColor: `color-mix(in oklab, ${raw} 14%, white)`,
        borderColor: `color-mix(in oklab, ${raw} 28%, transparent)`,
        color: raw,
      },
    };
  }

  const key = raw.toLowerCase();
  const hasNamedTone = Boolean(key && PICKER_SOFT_BADGE_TONES[key]);
  const useCycle = !hasNamedTone || PICKER_SOFT_NEUTRAL_KEYS.has(key);

  if (useCycle && fallbackKey) {
    const cycled = hashPickerSoftTone(fallbackKey);
    return { className: PICKER_SOFT_BADGE_TONES[cycled] };
  }

  if (hasNamedTone) {
    return { className: PICKER_SOFT_BADGE_TONES[key] };
  }

  return { className: PICKER_SOFT_BADGE_TONES.violet };
};
const PICKER_CARD_ROW_CLASSES = 'flex min-w-0 items-center gap-2';
const PICKER_CARD_TITLE_ROW_CLASSES = 'flex w-full min-w-0 items-center gap-1.5';
const PICKER_CARD_META_ROW_CLASSES =
  'flex w-full min-w-0 flex-wrap items-center justify-start gap-x-1 gap-y-0.5';
const PICKER_CARD_CODE_WRAP_CLASSES = 'inline-flex min-w-0 max-w-full items-center';
const PICKER_CARD_BADGES_ROW_CLASSES =
  'inline-flex min-w-0 max-w-full flex-wrap items-center justify-start gap-1';
const PICKER_CARD_BODY_CLASSES = 'flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden';

/** Soft rounded picker tiles — Gradian violet focus language, quiet surfaces. */
const PICKER_ITEM_CARD_BASE =
  'relative h-full cursor-pointer rounded-2xl border px-2.5 py-2 transition-[border-color,background-color,box-shadow] duration-200 ease-out group';
const PICKER_ITEM_CARD_DEFAULT =
  'border-slate-200/80 bg-white shadow-[0_1px_0_rgba(15,23,42,0.03)] hover:border-violet-200/75 hover:bg-violet-50/35 dark:border-white/[0.08] dark:bg-[#1a1a1d] dark:shadow-none dark:hover:border-violet-400/25 dark:hover:bg-violet-500/[0.06]';
const PICKER_ITEM_CARD_SELECTED =
  'border-violet-300/75 bg-violet-50/80 ring-1 ring-violet-200/55 dark:border-violet-400/40 dark:bg-violet-500/15 dark:ring-violet-400/25';
const PICKER_ITEM_SKELETON_SHELL =
  'relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-[0_1px_0_rgba(15,23,42,0.03)] dark:border-white/[0.08] dark:bg-[#1a1a1d] dark:shadow-none';
const PICKER_ITEM_SKELETON_AVATAR =
  'h-8 w-8 shrink-0 rounded-full bg-violet-100/70 dark:bg-violet-500/20';
const PICKER_ITEM_SKELETON_BAR =
  'rounded-full bg-slate-200/85 dark:bg-slate-700/65';

const PICKER_ITEMS_GRID_GAP = 'gap-1.5';
/** Card view stays 2 columns (list = single column). */
const pickerItemsGridCols = (viewMode: PopupViewMode = 'grid') =>
  viewMode === 'list' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2';

/** Header icon well — FormModal aurora, quieter/smaller for picker chrome. */
const PICKER_HEADER_ICON_WELL =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-violet-200/55 dark:bg-violet-500/15 dark:text-violet-100 dark:ring-violet-400/25';
const PICKER_HEADER_DEFAULT_ICON = 'ListFilter';

const joinPickerMetaParts = (...parts: Array<string | null | undefined>) =>
  parts
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' · ');

/**
 * Align list/hierarchy cards with selected chips: show CodeBadge and strip the
 * code out of dense "Title | … | CODE (unit)" strings when the structured code
 * field is missing or still embedded in the title/meta line.
 */
const resolvePickerCardCodeDisplay = (
  title: string,
  metaLine: string,
  resolvedCode: string,
): { title: string; metaLine: string; code: string } => {
  const explicit = String(resolvedCode ?? '').trim();
  const fromTitle = splitPickerChipLabel(title, explicit || undefined);
  let code = String(fromTitle.code ?? explicit).trim();
  const nextTitle = fromTitle.label;
  let nextMeta = metaLine;

  if (code) {
    const fromMeta = splitPickerChipLabel(metaLine, code);
    nextMeta = fromMeta.label;
  } else {
    const fromMeta = splitPickerChipLabel(metaLine);
    if (fromMeta.code) {
      code = fromMeta.code;
      nextMeta = fromMeta.label;
    }
  }

  return { title: nextTitle, metaLine: nextMeta, code };
};

/** Value-only role line for dense cards (skips `Label: value` subtitle prefixes). */
const resolvePickerUnlabeledRoleLine = (
  schema: FormSchema,
  item: unknown,
  role: string,
): string => {
  const lang = useLanguageStore.getState?.()?.language || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  return getFieldsByRole(schema, role)
    .map((field) => {
      const raw = resolveEntityFieldRawValue(item as Record<string, unknown>, field.name);
      return formatFieldValueTextForRoleDisplay(
        field,
        raw,
        item,
        schema,
        lang,
        defaultLang,
        ' · ',
      ).trim();
    })
    .filter(Boolean)
    .join(' · ');
};

const isPickerAvatarImageUrl = (value: string): boolean =>
  value.startsWith('http://') ||
  value.startsWith('https://') ||
  value.startsWith('/') ||
  value.startsWith('data:image/');

/** Prefer real profile photos over initials — URL first, then email/username proxy. */
const resolvePickerAvatarPhoto = (
  item: Record<string, unknown> | null | undefined,
  rawAvatarSrc: string | undefined,
): { src?: string; username?: string } => {
  if (rawAvatarSrc && isPickerAvatarImageUrl(rawAvatarSrc)) {
    return { src: toSameSiteAvatarSrc(rawAvatarSrc) ?? rawAvatarSrc };
  }

  const email =
    typeof item?.email === 'string' && item.email.trim() ? item.email.trim() : '';
  const username =
    (typeof item?.username === 'string' && item.username.trim()) ||
    (typeof item?.userName === 'string' && item.userName.trim()) ||
    (rawAvatarSrc?.trim() && !rawAvatarSrc.includes(' ') ? rawAvatarSrc.trim() : '') ||
    '';

  const identity = email || username;
  if (!identity) return {};

  const photoSrc = getAvatarUrlFromUsername(identity);
  return {
    src: photoSrc,
    username: identity,
  };
};

const PICKER_AVATAR_FALLBACK_ICON_CLASSES =
  'h-3.5 w-3.5 text-slate-500 dark:text-slate-300';

/** Icon fallback when photo is missing — never initials. */
const renderPickerAvatarFallback = (schema: FormSchema | null | undefined) => (
  <IconRenderer
    iconName={resolveSchemaAvatarFallbackIcon(schema) || USERS_AVATAR_FALLBACK_ICON}
    className={PICKER_AVATAR_FALLBACK_ICON_CLASSES}
  />
);

interface HierarchySkeletonNodeConfig {
  key: string;
  children?: HierarchySkeletonNodeConfig[];
}

/** Compact hierarchy skeleton — enough to show indent without filling the dialog. */
const PICKER_HIERARCHY_SKELETON_TREE: HierarchySkeletonNodeConfig[] = [
  {
    key: 'picker-hierarchy-skeleton-root-1',
    children: [{ key: 'picker-hierarchy-skeleton-child-1-1' }],
  },
  { key: 'picker-hierarchy-skeleton-root-2' },
];

const PICKER_HIERARCHY_CHILD_CONTAINER_CLASSES =
  'mt-2 ps-3 sm:ps-5 md:ps-6 border-s border-dashed border-slate-200 dark:border-slate-700';

/** Category-as-hierarchy child rail — matches HierarchyView indent + border cue. */
const PICKER_CATEGORY_HIERARCHY_CHILD_CLASSES =
  'relative ms-2.5 mt-1 min-w-0 space-y-1 border-s-2 border-violet-200/70 ps-2 dark:border-violet-800/50 sm:ms-3 sm:ps-2.5';

const resolveCategoryGroupVisuals = (categoryItems: any[]) => {
  for (const item of categoryItems) {
    const icon =
      (typeof item?.categoryIcon === 'string' && item.categoryIcon.trim()) ||
      (typeof item?.entityType?.icon === 'string' && item.entityType.icon.trim()) ||
      '';
    const colorRaw =
      (typeof item?.categoryColor === 'string' && item.categoryColor.trim()) ||
      (typeof item?.entityType?.color === 'string' && item.entityType.color.trim()) ||
      '';
    if (icon || colorRaw) {
      return {
        icon: icon || 'Folder',
        color: colorRaw || undefined,
      };
    }
  }
  return { icon: 'Folder', color: undefined as string | undefined };
};

function PopupPickerItemSkeletonCard({ index }: { index: number }) {
  const animationDelay = Math.min(
    index * UI_PARAMS.CARD_INDEX_DELAY.STEP * 0.4,
    UI_PARAMS.CARD_INDEX_DELAY.MAX * 0.5,
  );
  const titleWidth = PICKER_SKELETON_TITLE_WIDTHS[index % PICKER_SKELETON_TITLE_WIDTHS.length];
  const subtitleWidth = PICKER_SKELETON_SUBTITLE_WIDTHS[index % PICKER_SKELETON_SUBTITLE_WIDTHS.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut', delay: animationDelay }}
      className={PICKER_ITEM_SKELETON_SHELL}
    >
      <div className="flex items-center gap-2">
        <Skeleton className={PICKER_ITEM_SKELETON_AVATAR} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className={cn('h-3', PICKER_ITEM_SKELETON_BAR, titleWidth)} />
          <div className="flex items-center gap-1.5">
            <Skeleton className={cn('h-2', PICKER_ITEM_SKELETON_BAR, subtitleWidth)} />
            <Skeleton className="h-4 w-10 shrink-0 rounded-full bg-slate-200/80 dark:bg-slate-700/50" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function PopupPickerHierarchySkeletonNode({
  node,
  index,
}: {
  node: HierarchySkeletonNodeConfig;
  index: number;
}) {
  const animationDelay = Math.min(
    index * UI_PARAMS.CARD_INDEX_DELAY.STEP * 0.4,
    UI_PARAMS.CARD_INDEX_DELAY.MAX * 0.5,
  );
  const titleWidth = PICKER_SKELETON_TITLE_WIDTHS[index % PICKER_SKELETON_TITLE_WIDTHS.length];
  const subtitleWidth = PICKER_SKELETON_SUBTITLE_WIDTHS[index % PICKER_SKELETON_SUBTITLE_WIDTHS.length];
  const hasChildren = Boolean(node.children?.length);

  return (
    <div className="mb-2 space-y-1">
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut', delay: animationDelay }}
      >
        <div className={cn(PICKER_ITEM_SKELETON_SHELL, 'h-full')}>
          <div className="flex items-center gap-2">
            <Skeleton
              className={cn(
                'h-5 w-5 shrink-0 rounded-md bg-slate-200/85 dark:bg-slate-700/65',
                !hasChildren && 'opacity-55',
              )}
            />
            <Skeleton className={PICKER_ITEM_SKELETON_AVATAR} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className={cn('h-3', PICKER_ITEM_SKELETON_BAR, titleWidth)} />
              <div className="flex items-center gap-1.5">
                <Skeleton className={cn('h-2', PICKER_ITEM_SKELETON_BAR, subtitleWidth)} />
                <Skeleton className="h-4 w-10 shrink-0 rounded-full bg-slate-200/80 dark:bg-slate-700/50" />
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {hasChildren && (
        <div className={PICKER_HIERARCHY_CHILD_CONTAINER_CLASSES}>
          <div className="space-y-1">
            {node.children!.map((child, childIndex) => (
              <PopupPickerHierarchySkeletonNode
                key={child.key}
                node={child}
                index={index + childIndex + 1}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface PopupPickerItemsSkeletonProps {
  viewMode?: PopupViewMode;
  hierarchical?: boolean;
  count?: number;
  className?: string;
  loadingLabel: string;
}

function PopupPickerItemsSkeleton({
  viewMode = 'grid',
  hierarchical = false,
  count,
  className,
  loadingLabel,
}: PopupPickerItemsSkeletonProps) {
  const itemCount = count ?? (viewMode === 'list' ? 3 : 4);

  if (hierarchical) {
    const rootNodes = PICKER_HIERARCHY_SKELETON_TREE.slice(
      0,
      Math.max(1, count ?? PICKER_HIERARCHY_SKELETON_TREE.length),
    );

    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={loadingLabel}
        className={cn('space-y-2.5', className)}
      >
        <span className="sr-only">{loadingLabel}</span>
        {rootNodes.map((node, index) => (
          <PopupPickerHierarchySkeletonNode key={node.key} node={node} index={index} />
        ))}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={loadingLabel}
      className={cn(
        'grid',
        PICKER_ITEMS_GRID_GAP,
        pickerItemsGridCols(viewMode),
        className,
      )}
    >
      <span className="sr-only">{loadingLabel}</span>
      {Array.from({ length: itemCount }).map((_, index) => (
        <PopupPickerItemSkeletonCard key={`picker-item-skeleton-${index}`} index={index} />
      ))}
    </div>
  );
}

/** Inline skeletons that participate in the parent picker grid (2-col in grid mode). */
function PopupPickerInlineGridSkeletons({
  viewMode = 'grid',
  count = 2,
  startIndex = 0,
  loadingLabel,
}: {
  viewMode?: PopupViewMode;
  count?: number;
  startIndex?: number;
  loadingLabel: string;
}) {
  const cards = Array.from({ length: count }).map((_, offset) => {
    const index = startIndex + offset;
    return <PopupPickerItemSkeletonCard key={`picker-inline-skeleton-${index}`} index={index} />;
  });

  if (viewMode === 'list') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={loadingLabel}
        className="col-span-full space-y-2 py-1"
      >
        <span className="sr-only">{loadingLabel}</span>
        {cards}
      </div>
    );
  }

  return (
    <>
      <span className="sr-only" role="status" aria-busy="true">
        {loadingLabel}
      </span>
      {cards}
    </>
  );
}

interface PendingSelection {
  action: 'add' | 'remove';
  normalized?: NormalizedOption | null;
  raw?: any | null;
}


const COMPANY_REQUIRED_ERROR_KEY = '__COMPANY_REQUIRED__';

type PickerApiFailure = {
  error?: unknown;
  message?: unknown;
  statusCode?: number;
};

type PickerErrorState = {
  error: string;
  message: string | null;
  statusCode?: number;
};

function normalizePickerError(
  source: unknown,
  fallback = 'Failed to fetch items',
): PickerErrorState {
  if (isOptionsFetchError(source)) {
    return {
      error: source.message || fallback,
      message: source.detail ?? null,
      statusCode: source.statusCode,
    };
  }

  if (source && typeof source === 'object') {
    const payload = source as PickerApiFailure;
    const hasApiShape =
      'error' in payload || 'message' in payload || 'statusCode' in payload;
    if (hasApiShape) {
      const errorText =
        typeof payload.error === 'string' ? payload.error.trim() : '';
      const messageText =
        typeof payload.message === 'string' ? payload.message.trim() : '';
      if (errorText && messageText && errorText !== messageText) {
        return {
          error: errorText,
          message: messageText,
          statusCode:
            typeof payload.statusCode === 'number'
              ? payload.statusCode
              : undefined,
        };
      }
      return {
        error: errorText || messageText || fallback,
        message: null,
        statusCode:
          typeof payload.statusCode === 'number'
            ? payload.statusCode
            : undefined,
      };
    }
  }

  if (source instanceof Error) {
    return {
      error: source.message || fallback,
      message: null,
      statusCode: undefined,
    };
  }

  return { error: fallback, message: null, statusCode: undefined };
}

/** Stable default for omit/empty id props — `= []` would allocate a new array every render. */
const EMPTY_ID_LIST: string[] = [];
const EMPTY_ITEMS: any[] = [];

const normalizeIdList = (ids?: Array<string | number>): string[] =>
  (ids ?? []).map((id) => String(id));

const buildIdsKey = (ids?: Array<string | number>): string => {
  const normalized = normalizeIdList(ids);
  if (normalized.length === 0) {
    return '';
  }
  return normalized.slice().sort().join('|');
};

const getPickerItemId = (item: any): string => String(item?.id ?? '').trim();

/** Resolve API/localized value (string, Record, or [{en},{fa}]) to a display string. */
const toLabelString = (value: unknown): string => {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  const lang = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  return resolveDisplayLabel(value, lang, defaultLang).trim();
};

const resolvePickerItemDisplayLabel = (item: any): string =>
  toLabelString(item?.label) || toLabelString(item?.name) || toLabelString(item?.title) || '';

/** Category label for grouping — prefer entityType (often translated) over legacy `category`. */
const resolvePickerItemCategory = (
  item: any,
  lang: string,
  defaultLang: string,
): string => {
  const entityType = item?.entityType;
  if (entityType != null && typeof entityType === 'object') {
    const fromEntity =
      resolveDisplayLabel(
        (entityType as { label?: unknown }).label ??
          (entityType as { name?: unknown }).name ??
          '',
        lang,
        defaultLang,
      ).trim();
    if (fromEntity) return fromEntity;
  }
  if (typeof entityType === 'string') {
    const fromEntity = resolveDisplayLabel(entityType, lang, defaultLang).trim();
    if (fromEntity) return fromEntity;
  }
  const rawCategory = item?.category;
  if (rawCategory != null && rawCategory !== '') {
    return resolveDisplayLabel(rawCategory, lang, defaultLang).trim();
  }
  return '';
};

const pickerSeedLooksIdOnly = (item: any): boolean => {
  const id = getPickerItemId(item);
  if (!id) return true;
  const label = resolvePickerItemDisplayLabel(item);
  return !label || label === id;
};

/** Keep known selected rows at the top; append remote rows that are not already seeded. */
const mergeItemsWithSelectedFirst = (seedItems: any[], remoteItems: any[]): any[] => {
  if (seedItems.length === 0) {
    return remoteItems;
  }
  const remoteById = new Map<string, any>();
  for (const item of remoteItems) {
    const id = getPickerItemId(item);
    if (id) remoteById.set(id, item);
  }
  const mergedSeeds = seedItems.map((seed) => {
    const id = getPickerItemId(seed);
    if (!id) return seed;
    const remote = remoteById.get(id);
    if (remote && pickerSeedLooksIdOnly(seed)) {
      return remote;
    }
    return seed;
  });
  const seedIds = new Set(mergedSeeds.map(getPickerItemId).filter(Boolean));
  const rest = remoteItems.filter((item) => {
    const id = getPickerItemId(item);
    return !id || !seedIds.has(id);
  });
  return [...mergedSeeds, ...rest];
};

const appendUniquePickerItems = (prevItems: any[], remoteItems: any[]): any[] => {
  const existingIds = new Set(prevItems.map(getPickerItemId).filter(Boolean));
  const newItems = remoteItems.filter((item) => {
    const id = getPickerItemId(item);
    return id && !existingIds.has(id);
  });
  return newItems.length > 0 ? [...prevItems, ...newItems] : prevItems;
};

const applySeedItemsOrEmpty = (seedItems: any[]): any[] => (seedItems.length > 0 ? seedItems : []);

const sortItemsPreservingSeedFirst = (
  seedItems: any[],
  itemsToSort: any[],
  sort: SortType | null,
): any[] => {
  if (seedItems.length === 0) {
    return sortOptions(itemsToSort, sort);
  }
  const seedIds = new Set(seedItems.map(getPickerItemId).filter(Boolean));
  const seedsInList: any[] = [];
  const rest: any[] = [];
  for (const item of itemsToSort) {
    const id = getPickerItemId(item);
    if (id && seedIds.has(id)) {
      seedsInList.push(item);
    } else {
      rest.push(item);
    }
  }
  // Always keep selected seeds visible (even when they do not match the active search).
  const orderedSeeds = seedItems.map((seed) => {
    const seedId = getPickerItemId(seed);
    if (!seedId) return seed;
    return seedsInList.find((item) => getPickerItemId(item) === seedId) ?? seed;
  });
  return [...orderedSeeds, ...sortOptions(rest, sort)];
};

// Helper function to get avatar color classes (matching AccordionFormSection)
const getAvatarColorClasses = (color?: string) => {
  const colorMap: Record<string, { bg: string; text: string; border: string }> = {
    violet: {
      bg: 'bg-violet-50 dark:bg-violet-500/15',
      text: 'text-violet-700 dark:text-violet-100',
      border: 'border-violet-100 dark:border-violet-500/40',
    },
    emerald: {
      bg: 'bg-emerald-50 dark:bg-emerald-500/15',
      text: 'text-emerald-700 dark:text-emerald-100',
      border: 'border-emerald-100 dark:border-emerald-500/40',
    },
    indigo: {
      bg: 'bg-indigo-50 dark:bg-indigo-500/15',
      text: 'text-indigo-700 dark:text-indigo-100',
      border: 'border-indigo-100 dark:border-indigo-500/40',
    },
    blue: {
      bg: 'bg-blue-50 dark:bg-blue-500/15',
      text: 'text-blue-700 dark:text-blue-100',
      border: 'border-blue-100 dark:border-blue-500/40',
    },
    green: {
      bg: 'bg-green-50 dark:bg-green-500/15',
      text: 'text-green-700 dark:text-green-100',
      border: 'border-green-100 dark:border-green-500/40',
    },
    red: {
      bg: 'bg-red-50 dark:bg-red-500/15',
      text: 'text-red-700 dark:text-red-100',
      border: 'border-red-100 dark:border-red-500/40',
    },
    orange: {
      bg: 'bg-orange-50 dark:bg-orange-500/15',
      text: 'text-orange-700 dark:text-orange-100',
      border: 'border-orange-100 dark:border-orange-500/40',
    },
    amber: {
      bg: 'bg-amber-50 dark:bg-amber-500/15',
      text: 'text-amber-700 dark:text-amber-100',
      border: 'border-amber-100 dark:border-amber-500/40',
    },
    yellow: {
      bg: 'bg-yellow-50 dark:bg-yellow-500/15',
      text: 'text-yellow-700 dark:text-yellow-100',
      border: 'border-yellow-100 dark:border-yellow-500/40',
    },
    pink: {
      bg: 'bg-pink-50 dark:bg-pink-500/15',
      text: 'text-pink-700 dark:text-pink-100',
      border: 'border-pink-100 dark:border-pink-500/40',
    },
    purple: {
      bg: 'bg-purple-50 dark:bg-purple-500/15',
      text: 'text-purple-700 dark:text-purple-100',
      border: 'border-purple-100 dark:border-purple-500/40',
    },
    teal: {
      bg: 'bg-teal-50 dark:bg-teal-500/15',
      text: 'text-teal-700 dark:text-teal-100',
      border: 'border-teal-100 dark:border-teal-500/40',
    },
    cyan: {
      bg: 'bg-cyan-50 dark:bg-cyan-500/15',
      text: 'text-cyan-700 dark:text-cyan-100',
      border: 'border-cyan-100 dark:border-cyan-500/40',
    },
    stone: {
      bg: 'bg-stone-50 dark:bg-stone-500/15',
      text: 'text-stone-700 dark:text-stone-100',
      border: 'border-stone-100 dark:border-stone-500/40',
    },
    neutral: {
      bg: 'bg-neutral-50 dark:bg-neutral-500/15',
      text: 'text-neutral-700 dark:text-neutral-100',
      border: 'border-neutral-100 dark:border-neutral-500/40',
    },
    gray: {
      bg: 'bg-slate-50 dark:bg-slate-500/15',
      text: 'text-slate-700 dark:text-slate-100',
      border: 'border-slate-100 dark:border-slate-500/40',
    },
    slate: {
      bg: 'bg-slate-50 dark:bg-slate-500/15',
      text: 'text-slate-700 dark:text-slate-100',
      border: 'border-slate-100 dark:border-slate-500/40',
    },
    rose: {
      bg: 'bg-rose-50 dark:bg-rose-500/15',
      text: 'text-rose-700 dark:text-rose-100',
      border: 'border-rose-100 dark:border-rose-500/40',
    },
    fuchsia: {
      bg: 'bg-fuchsia-50 dark:bg-fuchsia-500/15',
      text: 'text-fuchsia-700 dark:text-fuchsia-100',
      border: 'border-fuchsia-100 dark:border-fuchsia-500/40',
    },
    lime: {
      bg: 'bg-lime-50 dark:bg-lime-500/15',
      text: 'text-lime-700 dark:text-lime-100',
      border: 'border-lime-100 dark:border-lime-500/40',
    },
    sky: {
      bg: 'bg-sky-50 dark:bg-sky-500/15',
      text: 'text-sky-700 dark:text-sky-100',
      border: 'border-sky-100 dark:border-sky-500/40',
    },
    zinc: {
      bg: 'bg-zinc-50 dark:bg-zinc-500/15',
      text: 'text-zinc-700 dark:text-zinc-100',
      border: 'border-zinc-100 dark:border-zinc-500/40',
    },
  };

  const key = color && colorMap[color.toLowerCase()] ? color.toLowerCase() : 'slate';
  return colorMap[key];
};

const buildSelectionEntry = (
  item: any,
  schema?: FormSchema | null,
  sourceColumnRoles?: SourceColumnRole[],
): NormalizedOption => {
  if (!item) {
    return {
      id: '',
      label: '',
    };
  }

  const baseId = item.id ? String(item.id) : '';

  // Extract metadata from fields with addToReferenceMetadata: true
  const extractMetadata = (item: any, schema?: FormSchema | null): Record<string, any> | undefined => {
    if (!schema || !schema.fields) {
      return undefined;
    }

    const metadataFields = schema.fields.filter(field => field.addToReferenceMetadata === true);
    if (metadataFields.length === 0) {
      return undefined;
    }

    const metadata: Record<string, any> = {};
    metadataFields.forEach(field => {
      const fieldName = field.name;
      if (fieldName && item[fieldName] !== undefined && item[fieldName] !== null) {
        metadata[fieldName] = item[fieldName];
      }
    });

    return Object.keys(metadata).length > 0 ? metadata : undefined;
  };

  const itemUrl =
    typeof item.url === 'string' && item.url.trim() !== '' ? item.url.trim() : undefined;

  if (!schema) {
    const flat = resolveSourcePickerFlatDisplay(item, sourceColumnRoles);
    const metadata: Record<string, any> = {};
    if (flat.description) metadata.description = flat.description;
    if (flat.subtitle) metadata.subtitle = flat.subtitle;
    if (flat.statusBadge) metadata.status = flat.statusBadge;
    if (flat.entityTypeBadge) metadata.entityType = flat.entityTypeBadge;
    if (flat.entityCategoryBadge) metadata.entityCategory = flat.entityCategoryBadge;
    const extracted = extractMetadata(item, schema);
    const flatParts = splitPickerChipLabel(flat.title || baseId, flat.code || undefined);
    return {
      id: baseId,
      label: flatParts.label || flat.title || baseId,
      icon: flat.icon,
      color: flat.color,
      code: flatParts.code || flat.code,
      description: flat.description || flat.subtitle || undefined,
      ...(itemUrl ? { url: itemUrl } : {}),
      metadata: Object.keys(metadata).length > 0 ? metadata : extracted,
    };
  }

  const rawTitle = resolvePickerItemRawTitleChain(schema, item, baseId);
  const title = toLabelString(rawTitle) || baseId;
  let icon = getSingleValueByRole(schema, item, 'icon') || item.icon;
  
  // Add default icon for users schema if missing
  if (!icon && schema?.id === 'users') {
    icon = 'User';
  }

  let color: string | undefined;
  const statusValue = getSingleValueByRole(schema, item, 'status') ?? item.status;
  if (statusValue) {
    const statusField = schema.fields?.find(field => field.role === 'status');
    const statusOptions = statusField?.options;
    if (statusOptions) {
      const statusMeta = getBadgeMetadata(statusValue, statusOptions as BadgeOption[]);
      color = statusMeta.color;
    }
  }
  
  // Also check if color comes from role="color" field
  if (!color) {
    const colorValue = getSingleValueByRole(schema, item, 'color') || item.color;
    if (colorValue) {
      color = colorValue;
    }
  }

  const metadata = extractMetadata(item, schema);
  const resolvedCode = resolvePickerItemCode(item, schema, sourceColumnRoles) || undefined;
  const titleParts = splitPickerChipLabel(title || baseId, resolvedCode);
  const code = titleParts.code || resolvedCode;

  const normalized = normalizeOptionEntry({
    id: baseId,
    label: titleParts.label || title || baseId,
    icon,
    color,
    code,
    ...(itemUrl ? { url: itemUrl } : {}),
    metadata,
  });

  return (
    normalized || {
      id: baseId,
      label: titleParts.label || title || baseId,
      icon,
      color,
      code,
      ...(itemUrl ? { url: itemUrl } : {}),
      metadata,
    }
  );
};

export interface PopupPickerProps {
  isOpen: boolean;
  onClose: () => void;
  schemaId?: string;
  sourceUrl?: string;
  schema?: FormSchema;
  onSelect: (selections: NormalizedOption[], rawItems: any[]) => Promise<void> | void;
  title?: FormAlertMessage;
  description?: FormAlertMessage;
  excludeIds?: string[]; // IDs to exclude from selection (already selected items)
  includeIds?: string[]; // IDs to include in selection (only show these items)
  selectedIds?: string[]; // IDs of items that are already selected (will be shown with distinct styling)
  selectedItems?: any[]; // Known selected rows — shown first before remote fetch completes
  /**
   * List shortcut in the picker header (minimal icon beside refresh).
   * - `true`: show when a destination exists (exact schema with access, or `viewListUrl`)
   * - `false`: never show
   * - omit: auto for exact target schemas (not lookup / sourceUrl / parameter group) when the user can view
   */
  canViewList?: boolean;
  viewListUrl?: string; // Custom URL for the list page (defaults to /page/{schemaId})
  /** When target schema and both reference fields are set (resolved entity id), "View list" opens /page/{referenceSchema}/{id} instead of the target list. Takes precedence over viewListUrl. */
  viewListReferenceSchema?: string;
  viewListReferenceEntityId?: string;
  allowMultiselect?: boolean; // Enables multi-select mode with confirm button
  /** Minimum selections required before Apply is enabled in multiselect mode. */
  minItems?: number;
  /** Cap on how many items can be selected in multiselect mode. Deselect always allowed. */
  maxItems?: number;
  /** When true, selection is applied only when user clicks Apply (e.g. change parent flow). Works with single-select. */
  requireConfirm?: boolean;
  confirmButtonText?: string; // Custom text for the confirm button in multiselect mode (default: "Apply")
  columnMap?: ColumnMapConfig; // Optional mapping for request/response and item fields
  staticItems?: any[]; // Optional dataset (skips API calls when provided)
  /**
   * Optional refresh hook for staticItems pickers (e.g. refetch React Query, then parent updates staticItems).
   * When provided, the refresh button awaits this instead of only re-sorting the cached static list.
   */
  onRefresh?: () => void | Promise<void>;
  pageSize?: number; // Page size for paginated data sources
  sortType?: 'ASC' | 'DESC' | null; // Sort order for items (null = no sorting, default)
  sourceColumnRoles?: Array<{ column: string; role?: string }>; // Column to role mapping for sourceUrl items
  callerName?: string; // Optional API caller tag for special endpoint handling
  showAddButton?: boolean; // If true, shows an "Add Item" button that opens the schema form
  queryParams?: Record<string, string | number | boolean | null | undefined>; // Static query params to apply to loading requests
  /**
   * Optional JSON body POSTed to `sourceUrl` (e.g. lookup options filters).
   * When set, internal API fetches use POST instead of GET.
   */
  requestBody?: Record<string, unknown>;
  /** When true, skip remote list fetches (e.g. unresolved template query params). */
  blockRemoteFetch?: boolean;
  pickerDefaultValues?: Array<{ fieldId: string; defaultValue: unknown; readOnly?: boolean; disabled?: boolean }>;
  enableBarcodeScanner?: boolean;
  contentClassName?: string;
  /**
   * Group items by `category` (same as Select). When categories exist and the
   * picker is not hierarchical, groups render as modern minimal accordions.
   * @default true
   */
  enableGrouping?: boolean;
  /**
   * When true, hierarchical parents cannot be selected. Only nodes with no
   * children (leaves) commit a selection. Clicking a parent expands it.
   */
  mustSelectLeaves?: boolean;
  /**
   * Initial accordion open state for category groups (when not searching).
   * Search always expands all matching groups.
   * @default 'expanded'
   */
  groupingDefaultState?: 'expanded' | 'collapsed';
  /**
   * When true (and category groups exist), render groups as a HierarchyView-style
   * tree: expandable category parents with one item per line underneath showing
   * title, subtitle, description, and color icon when available.
   * @default false
   */
  showCategoryAsHierarchy?: boolean;
}

export const PopupPicker: React.FC<PopupPickerProps> = ({
  isOpen,
  onClose,
  schemaId,
  sourceUrl,
  schema: providedSchema,
  onSelect,
  title,
  description,
  excludeIds = EMPTY_ID_LIST,
  includeIds,
  selectedIds = EMPTY_ID_LIST,
  selectedItems,
  canViewList,
  viewListUrl,
  viewListReferenceSchema,
  viewListReferenceEntityId,
  allowMultiselect = false,
  minItems,
  maxItems,
  requireConfirm = false,
  confirmButtonText,
  columnMap,
  staticItems,
  onRefresh,
  pageSize = 50,
  sortType = null,
  sourceColumnRoles,
  callerName,
  showAddButton = true,
  queryParams: staticQueryParams,
  requestBody: staticRequestBody,
  blockRemoteFetch = false,
  pickerDefaultValues,
  contentClassName,
  enableGrouping = true,
  groupingDefaultState = 'expanded',
  showCategoryAsHierarchy = false,
  mustSelectLeaves = false,
}) => {
  const selectionMax =
    allowMultiselect && typeof maxItems === 'number' && Number.isFinite(maxItems) && maxItems > 0
      ? Math.floor(maxItems)
      : undefined;
  const selectionMinRaw =
    allowMultiselect && typeof minItems === 'number' && Number.isFinite(minItems) && minItems > 0
      ? Math.floor(minItems)
      : undefined;
  const selectionMin =
    selectionMinRaw == null
      ? undefined
      : selectionMax != null
        ? Math.min(selectionMinRaw, selectionMax)
        : selectionMinRaw;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  // Hardcoded config for schemas picker
  const SCHEMAS_PICKER_CONFIG = {
    sourceUrl: API_ENDPOINTS.SCHEMAS_SUMMARY,
    sourceColumnRoles: [
      { column: 'singular_name', role: 'title' },
      { column: 'description', role: 'description' },
      { column: 'icon', role: 'icon' },
      { column: 'color', role: 'color' },
    ],
  };

  // Lookup option rows use label/subtitle/description/status/type/icon/color — not the lookups schema fields
  const LOOKUPS_PICKER_CONFIG = {
    sourceColumnRoles: LOOKUPS_SOURCE_COLUMN_ROLES,
  };

  // Override sourceUrl and sourceColumnRoles when schemaId is "schemas"
  const effectiveSourceUrl = schemaId === 'schemas' ? SCHEMAS_PICKER_CONFIG.sourceUrl : sourceUrl;
  const isLookupsTargetSchema = schemaId === 'lookups';
  const effectiveShowAddButton = showAddButton && !isLookupsTargetSchema;
  const trimmedSchemaId = typeof schemaId === 'string' ? schemaId.trim() : '';
  const trimmedSourceUrl = typeof sourceUrl === 'string' ? sourceUrl.trim() : '';
  const isParameterGroupPicker =
    trimmedSchemaId === 'parameter-items' ||
    trimmedSchemaId === 'parameter-groups' ||
    trimmedSourceUrl.includes('/parameter-groups/') ||
    viewListReferenceSchema === 'parameter-groups';
  const isLookupOptionsSource = /\/api\/lookups\/options\//.test(trimmedSourceUrl);
  /**
   * Browsable target schema (`/page/{schemaId}`) — not lookups, parameter groups,
   * or the schemas meta-picker. A filter `sourceUrl` is OK when schemaId is real.
   */
  const isBrowsableTargetSchema =
    Boolean(trimmedSchemaId) &&
    !isLookupsTargetSchema &&
    !isLookupOptionsSource &&
    trimmedSchemaId !== 'schemas' &&
    !isParameterGroupPicker &&
    !staticItems;

  const [schema, setSchema] = useState<FormSchema | null>(providedSchema || null);
  const loadedSchema = schema ?? providedSchema ?? null;
  const preferSourceDrivenDisplay = shouldPreferSourceDrivenPickerDisplay(effectiveSourceUrl, staticItems);
  const [items, setItems] = useState<any[]>([]);
  const itemsRef = useRef<any[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const [filteredItems, setFilteredItems] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  /** True while typed search is waiting on debounce before the API fetch starts. */
  const [isSearchDebouncing, setIsSearchDebouncing] = useState(false);
  const [hasFetchedItemsOnce, setHasFetchedItemsOnce] = useState(false);
  const [isSchemaLoading, setIsSchemaLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatusCode, setErrorStatusCode] = useState<number | undefined>(
    undefined,
  );

  const clearPickerError = useCallback(() => {
    setError(null);
    setErrorMessage(null);
    setErrorStatusCode(undefined);
  }, []);

  const setCompanyRequiredError = useCallback(() => {
    setError(COMPANY_REQUIRED_ERROR_KEY);
    setErrorMessage(null);
    setErrorStatusCode(undefined);
  }, []);

  const applyPickerError = useCallback(
    (source: unknown, fallback = 'Failed to fetch items') => {
      const next = normalizePickerError(source, fallback);
      setError(next.error);
      setErrorMessage(next.message);
      setErrorStatusCode(next.statusCode);
    },
    [],
  );
  const [sessionSelectedIds, setSessionSelectedIds] = useState<Set<string>>(new Set());
  const [pendingSelections, setPendingSelections] = useState<Map<string, PendingSelection>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const selectedCompany = useCompanyStore((state) => state.selectedCompany);
  const activeCompanyId = selectedCompany && selectedCompany.id !== -1 ? String(selectedCompany.id) : null;
  const currentUser = useUserStore((state) => state.user);
  // When using hardcoded schemas config, don't use schema-based logic
  const effectiveSchema = useMemo(() => {
    if (schemaId === 'schemas' && effectiveSourceUrl) {
      return null;
    }
    if (isLookupsTargetSchema && effectiveSourceUrl) {
      return null;
    }
    if (preferSourceDrivenDisplay) {
      return null;
    }
    return loadedSchema;
  }, [loadedSchema, schemaId, effectiveSourceUrl, isLookupsTargetSchema, preferSourceDrivenDisplay]);

  const userCanViewTargetSchemaList = useMemo(() => {
    if (!trimmedSchemaId) {
      return false;
    }
    const target =
      loadedSchema && loadedSchema.id === trimmedSchemaId ? loadedSchema : null;
    // Schema not loaded yet — picker already lists items; page ACL enforces on navigate.
    if (!target) {
      return true;
    }
    // Action-form schemas have no list/detail pages.
    if (target.schemaType === 'action-form') {
      return false;
    }
    const permissions = target.permissions;
    const permissionsAllowView =
      !Array.isArray(permissions) ||
      permissions.length === 0 ||
      schemaPermissionsInclude(permissions, 'view');
    if (!permissionsAllowView) {
      return false;
    }
    if (!currentUser) {
      return true;
    }
    // Soft client check (page route still enforces full ACL on navigation).
    return checkSchemaAccess(target, currentUser, undefined, {
      enforceRoleMappings: false,
    }).hasAccess;
  }, [loadedSchema, trimmedSchemaId, currentUser]);

  /**
   * Minimal "open list" beside refresh for browsable target schemas.
   * Never for lookups / parameter groups. Explicit `canViewList: false` wins.
   */
  const effectiveCanViewList = useMemo(() => {
    if (isLookupsTargetSchema || isParameterGroupPicker || isLookupOptionsSource) {
      return false;
    }
    if (canViewList === false) {
      return false;
    }
    if (isBrowsableTargetSchema && userCanViewTargetSchemaList) {
      return true;
    }
    // Opt-in callers without a schemaId (e.g. builder URLs).
    if (canViewList === true && Boolean(viewListUrl?.trim())) {
      return true;
    }
    return false;
  }, [
    isLookupsTargetSchema,
    isParameterGroupPicker,
    isLookupOptionsSource,
    canViewList,
    isBrowsableTargetSchema,
    userCanViewTargetSchemaList,
    viewListUrl,
  ]);

  const effectiveSourceColumnRoles = useMemo((): SourceColumnRole[] | undefined => {
    if (schemaId === 'schemas' && effectiveSourceUrl) {
      return SCHEMAS_PICKER_CONFIG.sourceColumnRoles;
    }
    if (isLookupsTargetSchema && effectiveSourceUrl) {
      return LOOKUPS_PICKER_CONFIG.sourceColumnRoles;
    }
    if (preferSourceDrivenDisplay) {
      if (sourceColumnRoles?.length) return sourceColumnRoles;
      const fromColumnMap = buildSourceColumnRolesFromColumnMap(columnMap);
      if (fromColumnMap.length > 0) return fromColumnMap;
      // Full `/api/data`-shaped rows (e.g. view-as candidates) still carry schema field roles.
      if (loadedSchema) {
        const fromSchema = buildSourceColumnRolesFromSchema(loadedSchema);
        if (fromSchema.length > 0) return fromSchema;
      }
      return sourceColumnRoles;
    }
    if (sourceColumnRoles?.length) return sourceColumnRoles;
    if (loadedSchema) {
      const fromSchema = buildSourceColumnRolesFromSchema(loadedSchema);
      if (fromSchema.length > 0) return fromSchema;
    }
    const fromColumnMap = buildSourceColumnRolesFromColumnMap(columnMap);
    if (fromColumnMap.length > 0) return fromColumnMap;
    return sourceColumnRoles;
  }, [
    schemaId,
    effectiveSourceUrl,
    isLookupsTargetSchema,
    preferSourceDrivenDisplay,
    sourceColumnRoles,
    columnMap,
    loadedSchema,
  ]);

  const addModalInitialValues = useMemo(() => {
    if (!Array.isArray(pickerDefaultValues) || pickerDefaultValues.length === 0) {
      return undefined;
    }
    const initialValues: Record<string, unknown> = {};
    for (const item of pickerDefaultValues) {
      if (!item || typeof item !== 'object') continue;
      const fieldId = typeof item.fieldId === 'string' ? item.fieldId.trim() : '';
      if (!fieldId) continue;
      const field =
        (loadedSchema?.fields || []).find((f) => f.id === fieldId || f.name === fieldId) || null;
      const targetFieldName = field?.name || fieldId;
      initialValues[targetFieldName] = item.defaultValue;
    }
    return Object.keys(initialValues).length > 0 ? initialValues : undefined;
  }, [loadedSchema?.fields, pickerDefaultValues]);
  const addModalReadOnlyFieldNames = useMemo(() => {
    if (!Array.isArray(pickerDefaultValues) || pickerDefaultValues.length === 0) {
      return [];
    }
    const locked = new Set<string>();
    for (const item of pickerDefaultValues) {
      if (!item || typeof item !== 'object') continue;
      if (!item.readOnly && !item.disabled) continue;
      const fieldId = typeof item.fieldId === 'string' ? item.fieldId.trim() : '';
      if (!fieldId) continue;
      const field =
        (loadedSchema?.fields || []).find((f) => f.id === fieldId || f.name === fieldId) || null;
      locked.add(field?.name || fieldId);
    }
    return Array.from(locked);
  }, [loadedSchema?.fields, pickerDefaultValues]);
  const getInitialSchemaWithReadOnlyDefaults = useCallback(
    (requestedId: string) => {
      if (requestedId !== schemaId || !loadedSchema) return null;
      if (!addModalReadOnlyFieldNames.length) return loadedSchema;
      return {
        ...loadedSchema,
        fields: (loadedSchema.fields || []).map((field) => {
          if (!field?.name) return field;
          const shouldLock = addModalReadOnlyFieldNames.includes(field.name);
          if (!shouldLock) return field;
          return {
            ...field,
            readOnly: true,
            readonly: true,
          } as any;
        }),
      } as any;
    },
    [schemaId, loadedSchema, addModalReadOnlyFieldNames],
  );

  // Use larger page size for hierarchical parent schemas to allow more nodes in one page
  const isHierarchicalSchema = loadedSchema?.allowHierarchicalParent === true;
  const basePageSize = isHierarchicalSchema ? Math.max(pageSize, 1000) : pageSize;
  const effectivePageSize = Math.max(1, basePageSize);
  const [pageMeta, setPageMeta] = useState({
    page: 1,
    limit: effectivePageSize,
    totalItems: 0,
    hasMore: true,
  });
  const isHierarchical = Boolean(loadedSchema?.allowHierarchicalParent);
  const useLazyHierarchyInPicker =
    isHierarchical && Boolean(schemaId) && !effectiveSourceUrl && !staticItems;
  const pickerItemsHaveParent = useMemo(
    () => filteredItems.some((item) => Boolean(getParentIdFromEntity(item))),
    [filteredItems],
  );
  // Entity type and category pickers load parameter-items through a relation URL, so they
  // never lazy-load the schema tree. Still show a hierarchy for those groups. Status and
  // other flat parameter groups stay a list unless the loaded rows actually nest.
  const sourceParameterType = String(staticQueryParams?.parameterType ?? '').trim();
  const hierarchicalParameterItemGroup =
    loadedSchema?.id === 'parameter-items' &&
    isHierarchical &&
    Boolean(effectiveSourceUrl) &&
    (sourceParameterType === 'entity-type' ||
      sourceParameterType === 'category' ||
      sourceParameterType === 'entity-category');
  const showHierarchyTree =
    isHierarchical &&
    (useLazyHierarchyInPicker || pickerItemsHaveParent || hierarchicalParameterItemGroup);

  const shouldFilterByCompany = useMemo(() => {
    // Use loaded schema (not display-only effectiveSchema) for company gating
    if (loadedSchema) {
      // Skip company filter if schema is explicitly marked as not company-based
      if (loadedSchema.isNotCompanyBased === true) {
        return false;
      }
      // Companies schema is never company-based
      if (loadedSchema.id === 'companies') {
        return false;
      }
      // Default to requiring company for other schemas
      return true;
    }
    // If schema hasn't loaded yet, don't require company
    // (wait for schema to load to check isNotCompanyBased)
    // This prevents showing the error prematurely
    return false;
  }, [loadedSchema]);
  const companyQueryParam = shouldFilterByCompany && activeCompanyId ? activeCompanyId : null;

  const pickerCompanyIds = useMemo(
    () => (companyQueryParam ? [companyQueryParam] : undefined),
    [companyQueryParam],
  );

  const lazyHierarchyQueryExtras = useMemo(() => {
    if (!staticQueryParams) return undefined;
    const extras: Record<string, string> = {};
    for (const [key, value] of Object.entries(staticQueryParams)) {
      if (value === undefined || value === null) continue;
      const raw = String(value).trim();
      if (!raw) continue;
      extras[key] = raw;
    }
    return Object.keys(extras).length > 0 ? extras : undefined;
  }, [staticQueryParams]);

  const lazyHierarchy = useLazyHierarchy({
    schema: loadedSchema,
    // Prefer the picker target id so roots still load if loadedSchema briefly flickers.
    schemaId: schemaId || loadedSchema?.id,
    companyIds: pickerCompanyIds,
    // Pass picker filters (e.g. entityType) into hierarchy roots/children/search fetches.
    queryExtras: lazyHierarchyQueryExtras,
    enabled: useLazyHierarchyInPicker && isOpen,
  });
  const {
    loadRoots: lazyLoadRoots,
    loadSearchResults: lazyLoadSearchResults,
    loadSelectionContext: lazyLoadSelectionContext,
    mergeExtraItems: lazyMergeExtraItems,
    reset: lazyHierarchyReset,
  } = lazyHierarchy;

  const companyKey = useMemo(() => {
    if (!shouldFilterByCompany) {
      return '__company_not_required__';
    }
    return companyQueryParam ?? '__missing_company__';
  }, [shouldFilterByCompany, companyQueryParam]);

  const baseSelectedIdsRef = useRef<Set<string>>(new Set());
  const baseSelectedIds = baseSelectedIdsRef.current;
  const seedItems = useMemo(() => {
    if (!selectedItems?.length) {
      return EMPTY_ITEMS;
    }
    return selectedItems
      .map((item) => {
        const id = getPickerItemId(item);
        if (!id) return null;
        const displayLabel = resolvePickerItemDisplayLabel(item);
        if (displayLabel && displayLabel !== id) {
          return {
            ...item,
            id,
            label: displayLabel,
            name: toLabelString(item?.name) || displayLabel,
            title: toLabelString(item?.title) || displayLabel,
          };
        }
        return { ...item, id, label: id, name: id, title: id };
      })
      .filter((item): item is any => item != null);
  }, [selectedItems]);
  const seedItemsRef = useRef<any[]>([]);
  useEffect(() => {
    seedItemsRef.current = seedItems;
  }, [seedItems]);
  const seedIdsKey = useMemo(
    () =>
      seedItems
        .map((item) => getPickerItemId(item))
        .filter(Boolean)
        .sort()
        .join(','),
    [seedItems],
  );
  const staticItemsSignature = useMemo(() => {
    if (!staticItems?.length) return '';
    return staticItems
      .map((item) => {
        const id = getPickerItemId(item);
        const label = String(item?.label ?? item?.name ?? item?.title ?? '');
        return `${id}:${label}`;
      })
      .join('|');
  }, [staticItems]);
  const staticItemsSignatureRef = useRef('');
  const hasPickerListContent = useMemo(() => {
    if (useLazyHierarchyInPicker) {
      return lazyHierarchy.roots.length > 0 || seedItems.length > 0;
    }
    return filteredItems.length > 0 || seedItems.length > 0;
  }, [
    useLazyHierarchyInPicker,
    lazyHierarchy.roots,
    seedItems.length,
    filteredItems.length,
  ]);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreTriggerRef = useRef<HTMLDivElement>(null);
  const supportsPagination =
    Boolean((effectiveSourceUrl || schemaId) && !staticItems) &&
    !useLazyHierarchyInPicker;
  const expectsRemoteItems = !staticItems && Boolean(effectiveSourceUrl || schemaId);
  const includeKey = useMemo(() => (includeIds && includeIds.length > 0 ? includeIds.slice().sort().join(',') : ''), [includeIds]);
  const excludeKey = useMemo(() => (excludeIds && excludeIds.length > 0 ? excludeIds.slice().sort().join(',') : ''), [excludeIds]);
  const staticQueryParamsKey = useMemo(() => {
    if (!staticQueryParams) return '';
    const entries = Object.entries(staticQueryParams)
      .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${String(value)}`);
    return entries.join('&');
  }, [staticQueryParams]);
  const buildBasePickerQueryKey = useCallback(
    () => `${includeKey}|${excludeKey}|${companyKey}|${staticQueryParamsKey}`,
    [includeKey, excludeKey, companyKey, staticQueryParamsKey],
  );
  const buildPickerQueryKey = useCallback(
    (search = searchQuery) =>
      `${String(search ?? '').trim()}|${buildBasePickerQueryKey()}`,
    [searchQuery, buildBasePickerQueryKey],
  );
  const lastQueryKeyRef = useRef<string>('__init__');
  const lastBaseQueryKeyRef = useRef<string>('__init__');
  /** Cancels the previous in-flight picker fetch so only one request per source stays active. */
  const fetchAbortRef = useRef<AbortController | null>(null);
  /** Blocks infinite-scroll appends while search text is changing / page-1 search is in flight. */
  const suppressLoadMoreRef = useRef(false);
  const [suppressLoadMore, setSuppressLoadMore] = useState(false);
  const setSuppressLoadMoreFlag = useCallback((next: boolean) => {
    suppressLoadMoreRef.current = next;
    setSuppressLoadMore(next);
  }, []);
  /** Sync guard so IntersectionObserver cannot stack load-more before isFetchingMore commits. */
  const loadMoreInFlightRef = useRef(false);
  /** Pre-append scrollHeight; applied after rows mount so the viewport sits at new-data start. */
  const loadMoreScrollAnchorRef = useRef<number | null>(null);
  const pageMetaRef = useLatestRef(pageMeta);
  const isLoadingRef = useLatestRef(isLoading);
  const isFetchingMoreRef = useLatestRef(isFetchingMore);
  const isSearchDebouncingRef = useLatestRef(isSearchDebouncing);
  const prevSearchForPaginationRef = useRef(searchQuery);
  // Sync: search text changed → never append with a stale page until page-1 search runs.
  useEffect(() => {
    if (prevSearchForPaginationRef.current !== searchQuery) {
      prevSearchForPaginationRef.current = searchQuery;
      setSuppressLoadMoreFlag(true);
    }
  }, [searchQuery, setSuppressLoadMoreFlag]);
  const isRefreshingRef = useRef<boolean>(false);
  const schemaFetchGenRef = useRef(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<PopupViewMode>('grid');

  const beginPickerFetch = useCallback(() => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    return controller;
  }, []);

  useEffect(() => {
    setPageMeta((prev) => ({
      ...prev,
      limit: effectivePageSize,
    }));
  }, [effectivePageSize]);

  // Use refs to track previous array values for comparison
  useEffect(() => {
    if (!isOpen) {
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      lastQueryKeyRef.current = '__init__';
      lastBaseQueryKeyRef.current = '__init__';
      loadMoreInFlightRef.current = false;
      loadMoreScrollAnchorRef.current = null;
      setSuppressLoadMoreFlag(false);
      setIsLoading(false);
      setIsFetchingMore(false);
      setIsSearchDebouncing(false);
    }
  }, [isOpen, setSuppressLoadMoreFlag]);

  const prevExcludeIdsRef = useRef<string>('');
  const prevStaticQueryParamsKeyRef = useRef<string>('');
  const prevIncludeIdsRef = useRef<string>('');
  const prevSelectedIdsKeyRef = useRef<string>('');
  const prevCompanyKeyRef = useRef<string>('');

  const needsTargetSchema = useMemo(
    () => Boolean(schemaId && !(schemaId === 'schemas' && effectiveSourceUrl)),
    [schemaId, effectiveSourceUrl],
  );

  /** Load target schema from IndexedDB (then API on miss) so field roles are available for display. */
  const loadTargetSchema = useCallback(async (): Promise<FormSchema | null> => {
    if (!needsTargetSchema || !schemaId) {
      return null;
    }

    const existing =
      schema?.id === schemaId
        ? schema
        : providedSchema?.id === schemaId
          ? providedSchema
          : null;
    if (existing?.id === schemaId) {
      if (!schema?.id) {
        setSchema(existing);
      }
      // A concurrent IndexedDB/API load may have left loading=true; clear it when we
      // can satisfy the request from the already-provided schema.
      setIsSchemaLoading(false);
      return existing;
    }

    const fetchGen = ++schemaFetchGenRef.current;
    setIsSchemaLoading(true);

    try {
      const cachedOrFresh = await getSchemaWithClientCache(schemaId);
      if (fetchGen !== schemaFetchGenRef.current) {
        return null;
      }

      if (cachedOrFresh?.id) {
        await cacheSchemaClientSide(cachedOrFresh, { queryClient, persist: false });
        setSchema(cachedOrFresh);
        return cachedOrFresh;
      }

      if (providedSchema?.id === schemaId) {
        setSchema(providedSchema);
        return providedSchema;
      }

      setSchema(null);
      return null;
    } catch (err) {
      if (fetchGen === schemaFetchGenRef.current) {
        loggingCustom(
          LogType.CLIENT_LOG,
          'error',
          `Error fetching schema: ${err instanceof Error ? err.message : String(err)}`,
        );
        if (providedSchema?.id === schemaId) {
          setSchema(providedSchema);
          return providedSchema;
        }
      }
      return null;
    } finally {
      if (fetchGen === schemaFetchGenRef.current) {
        setIsSchemaLoading(false);
      }
    }
  }, [needsTargetSchema, schemaId, queryClient, providedSchema, schema]);

  // Keep provided schema as optimistic state while IndexedDB/API fetch runs.
  useEffect(() => {
    if (providedSchema?.id && (!schemaId || providedSchema.id === schemaId)) {
      setSchema(providedSchema);
    }
  }, [providedSchema, schemaId]);

  // Always resolve target schema from IndexedDB when the picker opens (even with sourceUrl/staticItems).
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (!needsTargetSchema) {
      if (schemaId === 'schemas' && effectiveSourceUrl) {
        setSchema(null);
      }
      return;
    }
    void loadTargetSchema();
  }, [isOpen, needsTargetSchema, schemaId, effectiveSourceUrl, loadTargetSchema]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setItems([]);
      setFilteredItems([]);
      setSearchQuery('');
      clearPickerError();
      setHasFetchedItemsOnce(false);
      setIsLoading(false);
      setIsSubmitting(false);
      setIsSearchDebouncing(false);
      setPendingSelections(new Map());
      setSessionSelectedIds(new Set(baseSelectedIdsRef.current));
      lastQueryKeyRef.current = '__init__';
      lastBaseQueryKeyRef.current = '__init__';
      setSuppressLoadMoreFlag(false);
      staticItemsSignatureRef.current = '';
    }
  }, [isOpen, clearPickerError, setSuppressLoadMoreFlag]);

  useEffect(() => {
    const nextKey = buildIdsKey(selectedIds);
    if (nextKey === prevSelectedIdsKeyRef.current) {
      return;
    }
    prevSelectedIdsKeyRef.current = nextKey;
    const normalized = new Set(normalizeIdList(selectedIds));
    baseSelectedIdsRef.current = normalized;
    setSessionSelectedIds(new Set(normalized));
    setPendingSelections(new Map());
  }, [selectedIds]);

  // Show known selected rows immediately when the picker opens (before remote fetch).
  useEffect(() => {
    if (!isOpen || seedItems.length === 0) {
      return;
    }
    const seeds = seedItemsRef.current;
    setItems((prev) => {
      const merged = mergeItemsWithSelectedFirst(seeds, prev);
      if (merged.length === prev.length && merged.every((v, i) => getPickerItemId(v) === getPickerItemId(prev[i]))) {
        return prev;
      }
      return merged;
    });
    setFilteredItems((prev) => {
      const merged = mergeItemsWithSelectedFirst(seeds, prev);
      if (merged.length === prev.length && merged.every((v, i) => getPickerItemId(v) === getPickerItemId(prev[i]))) {
        return prev;
      }
      return merged;
    });
    // Depend on seedIdsKey (stable) rather than seedItems array identity — parents often
    // recreate selectedItems objects every render even when the selection is unchanged.
  }, [isOpen, seedIdsKey]);

  const fetchSourceItems = useCallback(
    async (pageToLoad = 1, append = false, forceRefresh = false) => {
      if (blockRemoteFetch) {
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
        }
        return;
      }
      if (!effectiveSourceUrl) {
        return;
      }
      if (shouldFilterByCompany && !companyQueryParam) {
        setCompanyRequiredError();
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
        }
        return;
      }
      clearPickerError();
      if (pageToLoad === 1) {
        setIsLoading(true);
        setIsFetchingMore(false);
        // Clear only on force refresh or initial load. When searching, keep current list for instant
        // client-side filtering; fetch runs in background and we update when it returns.
        if (forceRefresh || itemsRef.current.length === 0) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
        }
      } else {
        setIsFetchingMore(true);
      }
      const controller = beginPickerFetch();
      try {
        const queryParams: Record<string, string> = {};
        mergeStaticQueryParamsInto(queryParams, staticQueryParams);
        queryParams.page = pageToLoad.toString();
        queryParams.limit = effectivePageSize.toString();
        const trimmedSearch = searchQuery.trim();
        if (trimmedSearch) {
          queryParams.search = trimmedSearch;
        }
        // includeIds are owned by sourceUrl filtering; excludeIds still apply (e.g. hide current user in Send).
        if (excludeIds && excludeIds.length > 0) {
          queryParams.excludeIds = excludeIds.join(',');
        }
        if (!effectiveSourceUrl) {
          if (includeIds && includeIds.length > 0) {
            queryParams.includeIds = includeIds.join(',');
          }
        }
        if (companyQueryParam) {
          queryParams.companyIds = companyQueryParam;
        }

        // Lookups schema is often isNotCompanyBased, but Orchid options still need CompanyID
        // when the lookup declares PASS_COMPANY_ID / required CompanyID.
        const isLookupOptionsSource = /\/api\/lookups\/options\//.test(
          effectiveSourceUrl || '',
        );
        const lookupCompanyId =
          companyQueryParam || (isLookupOptionsSource ? activeCompanyId : null);

        // PASS_SEARCH_KEYWORD: copy picker search into the lookup parameter name(s).
        if (isLookupOptionsSource) {
          const lookupId = parseLookupIdFromOptionsUrl(effectiveSourceUrl);
          let lookupParameters = getCachedLookupParameters(lookupId);
          if (lookupParameters === undefined && lookupId) {
            lookupParameters = await ensureLookupParametersLoaded(lookupId);
          }
          applyPassSearchKeywordToQueryParams(
            queryParams,
            trimmedSearch,
            lookupParameters,
          );
        }

        // Use shared utility function
        const result = await fetchOptionsFromSchemaOrUrl({
          sourceUrl: effectiveSourceUrl,
          queryParams,
          requestBody: staticRequestBody,
          columnMap,
          sortType,
          companyId: lookupCompanyId,
          filterByCompany: shouldFilterByCompany,
          callerName,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        const dataArray = result.data;
        const uniqueAddedCount = append
          ? countNewUniquePickerItems(itemsRef.current, dataArray)
          : dataArray.length;
        if (append) {
          setItems((prev) => appendUniquePickerItems(prev, dataArray));
          setFilteredItems((prev) => appendUniquePickerItems(prev, dataArray));
        } else {
          const nextItems = mergeItemsWithSelectedFirst(seedItemsRef.current, dataArray);
          setItems(nextItems);
          setFilteredItems(nextItems);
        }

        const nextMeta = resolvePickerPageMetaAfterFetch({
          append,
          pageToLoad,
          pageLimit: effectivePageSize,
          dataLength: dataArray.length,
          uniqueAddedCount,
          prev: pageMetaRef.current,
          responseMeta: result.meta,
        });
        setPageMeta(nextMeta);
        return { hasMore: nextMeta.hasMore };
      } catch (err) {
        if (isPickerFetchAbortError(err) || controller.signal.aborted) {
          return;
        }
        applyPickerError(err);
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setPageMeta((prev) => ({
            ...prev,
            page: 1,
            hasMore: false,
            totalItems: seeds.length,
          }));
        }
        return { hasMore: false };
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        // Newer fetch owns loading flags; aborted flights must not clear them.
        if (!controller.signal.aborted) {
          if (pageToLoad === 1) {
            setIsLoading(false);
            setHasFetchedItemsOnce(true);
          } else {
            setIsFetchingMore(false);
          }
        }
      }
    },
    // includeKey/excludeKey: raw includeIds/excludeIds arrays are unstable when callers pass `[]`.
     
    [blockRemoteFetch, effectiveSourceUrl, effectivePageSize, searchQuery, includeKey, excludeKey, columnMap, shouldFilterByCompany, companyQueryParam, activeCompanyId, sortType, staticQueryParams, staticRequestBody, beginPickerFetch, applyPickerError, clearPickerError, setCompanyRequiredError]
  );

  const fetchSchemaItems = useCallback(
    async (pageToLoad = 1, append = false, forceRefresh = false) => {
      if (blockRemoteFetch) {
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
        }
        return;
      }
      if (!schemaId) {
        return;
      }
      if (shouldFilterByCompany && !companyQueryParam) {
        setCompanyRequiredError();
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
        }
        return;
      }
      clearPickerError();
      if (pageToLoad === 1) {
        setIsLoading(true);
        setIsFetchingMore(false);
        // Clear only on force refresh or initial load. When searching, keep current list for instant
        // client-side filtering; fetch runs in background and we update when it returns.
        if (forceRefresh || itemsRef.current.length === 0) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
        }
      } else {
        setIsFetchingMore(true);
      }
      const controller = beginPickerFetch();
      try {
        const queryParams: Record<string, string> = {};
        mergeStaticQueryParamsInto(queryParams, staticQueryParams);
        queryParams.page = pageToLoad.toString();
        queryParams.limit = effectivePageSize.toString();
        const trimmedSearch = searchQuery.trim();
        if (trimmedSearch) {
          queryParams.search = trimmedSearch;
        }
        // When using schemaId, we can use includeIds/excludeIds to filter results
        // (When using sourceUrl, these are skipped because sourceUrl already filters)
        if (includeIds && includeIds.length > 0) {
          queryParams.includeIds = includeIds.join(',');
        }
        if (excludeIds && excludeIds.length > 0) {
          queryParams.excludeIds = excludeIds.join(',');
        }

        // Use shared utility function
        const result = await fetchOptionsFromSchemaOrUrl({
          schemaId,
          queryParams,
          sortType,
          companyId: companyQueryParam,
          filterByCompany: shouldFilterByCompany,
          callerName,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        const dataArray = result.data;
        const uniqueAddedCount = append
          ? countNewUniquePickerItems(itemsRef.current, dataArray)
          : dataArray.length;
        if (append) {
          setItems((prev) => appendUniquePickerItems(prev, dataArray));
          setFilteredItems((prev) => appendUniquePickerItems(prev, dataArray));
        } else {
          const nextItems = mergeItemsWithSelectedFirst(seedItemsRef.current, dataArray);
          setItems(nextItems);
          setFilteredItems(nextItems);
        }

        const nextMeta = resolvePickerPageMetaAfterFetch({
          append,
          pageToLoad,
          pageLimit: effectivePageSize,
          dataLength: dataArray.length,
          uniqueAddedCount,
          prev: pageMetaRef.current,
          responseMeta: result.meta,
        });
        setPageMeta(nextMeta);
        return { hasMore: nextMeta.hasMore };
      } catch (err) {
        if (isPickerFetchAbortError(err) || controller.signal.aborted) {
          return;
        }
        applyPickerError(err);
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setPageMeta((prev) => ({
            ...prev,
            page: 1,
            hasMore: false,
            totalItems: seeds.length,
          }));
        }
        return { hasMore: false };
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        // Newer fetch owns loading flags; aborted flights must not clear them.
        if (!controller.signal.aborted) {
          if (pageToLoad === 1) {
            setIsLoading(false);
            setHasFetchedItemsOnce(true);
          } else {
            setIsFetchingMore(false);
          }
        }
      }
    },
     
    [blockRemoteFetch, schemaId, effectivePageSize, searchQuery, includeKey, excludeKey, shouldFilterByCompany, companyQueryParam, sortType, staticQueryParams, beginPickerFetch, applyPickerError, clearPickerError, setCompanyRequiredError]
  );

  const loadItems = useCallback(
    async (pageToLoad = 1, append = false): Promise<{ hasMore: boolean } | void> => {
      if (blockRemoteFetch) {
        if (!append) {
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
        }
        return { hasMore: false };
      }
      if (useLazyHierarchyInPicker) {
        return { hasMore: false };
      }
      if (effectiveSourceUrl) {
        return fetchSourceItems(pageToLoad, append);
      }
      if (supportsPagination && schemaId) {
        return fetchSchemaItems(pageToLoad, append);
      }

      if (!staticItems && shouldFilterByCompany && !companyQueryParam) {
        setCompanyRequiredError();
        const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
        setItems(seeds);
        setFilteredItems(seeds);
        setHasFetchedItemsOnce(true);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      clearPickerError();
      const controller = beginPickerFetch();
      try {
        if (staticItems) {
          const sortedStaticItems = sortOptions(staticItems, sortType);
          setItems(sortedStaticItems);
          setFilteredItems(sortedStaticItems);
          return;
        }

        // Build query params
        const queryParams = new URLSearchParams();
        const staticParams = omitBlankQueryParamValues(
          staticQueryParams as Record<string, unknown> | undefined,
        );
        if (staticParams) {
          for (const [key, value] of Object.entries(staticParams)) {
            queryParams.set(key, String(value));
          }
        }

        if (includeIds && includeIds.length > 0) {
          queryParams.append('includeIds', includeIds.join(','));
        }

        if (excludeIds && excludeIds.length > 0) {
          queryParams.append('excludeIds', excludeIds.join(','));
        }

        if (companyQueryParam) {
          queryParams.append('companyIds', companyQueryParam);
        }

        const queryString = queryParams.toString();
        const relativeUrl = `/api/data/${schemaId}${queryString ? `?${queryString}` : ''}`;
        
        // Always use apiRequest which goes through Next.js API routes
        // The API routes will check isDemoModeEnabled() and proxy to backend if needed
        const response = await apiRequest<any[]>(relativeUrl, {
          disableCache: true,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          return;
        }

        if (response.success && response.data) {
          const itemsArray = Array.isArray(response.data) ? response.data : [];
          const sortedArray = sortOptions(itemsArray, sortType);
          const merged = mergeItemsWithSelectedFirst(seedItemsRef.current, sortedArray);
          setItems(merged);
          setFilteredItems(merged);
        } else {
          applyPickerError(response);
          const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(seeds);
          setFilteredItems(seeds);
        }
      } catch (err) {
        if (isPickerFetchAbortError(err) || controller.signal.aborted) {
          return;
        }
        applyPickerError(err);
        const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
        setItems(seeds);
        setFilteredItems(seeds);
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setHasFetchedItemsOnce(true);
        }
      }
    },
     
    [blockRemoteFetch, effectiveSourceUrl, fetchSourceItems, fetchSchemaItems, supportsPagination, schemaId, staticItems, includeKey, excludeKey, shouldFilterByCompany, companyQueryParam, sortType, staticQueryParams, useLazyHierarchyInPicker, beginPickerFetch, applyPickerError, clearPickerError, setCompanyRequiredError]
  );

  const loadItemsRef = useLatestRef(loadItems);

  // Handle company change to refresh data
  const handleCompanyChange = useCallback(() => {
    // Clear error; companyKey change retriggers the paginated load effect
    clearPickerError();
    if (isOpen) {
      setPageMeta((prev) => {
        if (prev.page === 1 && prev.hasMore === true && prev.totalItems === 0) {
          return prev;
        }
        return { ...prev, page: 1, hasMore: true, totalItems: 0 };
      });
      lastQueryKeyRef.current = '__init__';
      lastBaseQueryKeyRef.current = '__init__';
      setSuppressLoadMoreFlag(false);
    }
  }, [isOpen, clearPickerError, setSuppressLoadMoreFlag]);

  // Keep items in sync when static dataset changes or when modal opens
  useEffect(() => {
    if (!staticItems) {
      staticItemsSignatureRef.current = '';
      return;
    }
    if (!isOpen) {
      return;
    }
    const nextSignature = `${staticItemsSignature}::${sortType ?? ''}`;
    if (staticItemsSignatureRef.current === nextSignature) {
      return;
    }
    staticItemsSignatureRef.current = nextSignature;
    const sortedStaticItems = sortOptions(staticItems, sortType);
    setItems(sortedStaticItems);
    setFilteredItems(sortedStaticItems);
    setHasFetchedItemsOnce(true);
  }, [staticItems, staticItemsSignature, isOpen, sortType]);

  // Ensure initial load on open for paginated sources (schema or sourceUrl).
  // Uses base query-key dedup (company/include/exclude/static params) — search is owned by the
  // debounced effect below so typing never races infinite-scroll onto page>1.
  useEffect(() => {
    if (!isOpen || !supportsPagination) {
      return;
    }
    // Don't run if we're currently refreshing (handleRefresh will handle the fetch)
    if (isRefreshingRef.current) {
      return;
    }
    // Wait only when company gating depends on schema metadata that is still loading
    if (needsTargetSchema && isSchemaLoading && shouldFilterByCompany && !loadedSchema) {
      return;
    }

    const baseKey = buildBasePickerQueryKey();
    if (baseKey === lastBaseQueryKeyRef.current) {
      return;
    }

    const queryKey = buildPickerQueryKey();
    lastBaseQueryKeyRef.current = baseKey;
    lastQueryKeyRef.current = queryKey;
    setSuppressLoadMoreFlag(false);
    setPageMeta((prev) => ({ ...prev, page: 1, hasMore: true, totalItems: 0 }));
    void (async () => {
      if (needsTargetSchema && !loadedSchema) {
        await loadTargetSchema();
      }
      await loadItems(1, false);
    })();
  }, [
    isOpen,
    supportsPagination,
    buildBasePickerQueryKey,
    buildPickerQueryKey,
    needsTargetSchema,
    loadTargetSchema,
    loadItems,
    loadedSchema,
    isSchemaLoading,
    shouldFilterByCompany,
    setSuppressLoadMoreFlag,
  ]);

  // Fetch items - only when modal opens (skipped for static datasets)
  // Array comparisons are done inside the effect to avoid dependency issues
  useEffect(() => {
    if (!isOpen || staticItems || supportsPagination || useLazyHierarchyInPicker || blockRemoteFetch) {
      return;
    }

    // Convert arrays to strings for comparison (compute inside effect to avoid dependency issues)
    const excludeIdsKey = excludeIds && excludeIds.length > 0 
      ? JSON.stringify(excludeIds.slice().sort())
      : '';
    const includeIdsKey = includeIds && includeIds.length > 0
      ? JSON.stringify(includeIds.slice().sort())
      : '';

    // Check if arrays have actually changed (by content, not reference)
    const excludeIdsChanged = excludeIdsKey !== prevExcludeIdsRef.current;
    const includeIdsChanged = includeIdsKey !== prevIncludeIdsRef.current;

    // Only fetch if this is the first time opening OR if arrays have changed
    const companyKeyChanged = companyKey !== prevCompanyKeyRef.current;
    const staticQueryParamsChanged = staticQueryParamsKey !== prevStaticQueryParamsKeyRef.current;
    const shouldFetch =
      prevExcludeIdsRef.current === '' ||
      prevIncludeIdsRef.current === '' ||
      prevCompanyKeyRef.current === '' ||
      prevStaticQueryParamsKeyRef.current === '' ||
      excludeIdsChanged ||
      includeIdsChanged ||
      companyKeyChanged ||
      staticQueryParamsChanged;

    if (!shouldFetch) {
      return;
    }

    // Update refs with current values
    prevExcludeIdsRef.current = excludeIdsKey;
    prevIncludeIdsRef.current = includeIdsKey;
    prevCompanyKeyRef.current = companyKey;
    prevStaticQueryParamsKeyRef.current = staticQueryParamsKey;

    void (async () => {
      if (needsTargetSchema) {
        await loadTargetSchema();
      }
      await loadItems();
    })();
    // Note: excludeIds and includeIds are intentionally not in dependencies
    // We compare them inside the effect using refs to avoid infinite loops
  }, [schemaId, isOpen, staticItems, effectiveSourceUrl, loadItems, companyKey, staticQueryParamsKey, needsTargetSchema, loadTargetSchema, useLazyHierarchyInPicker, blockRemoteFetch]);
  const handleRefresh = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();
    if (staticItems) {
      if (onRefresh) {
        isRefreshingRef.current = true;
        setIsLoading(true);
        clearPickerError();
        try {
          await onRefresh();
        } catch (err) {
          applyPickerError(err, 'Failed to refresh items');
        } finally {
          // Parent usually updates `staticItems` after refetch; re-apply current list as a fallback.
          const sortedStaticItems = sortOptions(staticItems, sortType);
          setItems(sortedStaticItems);
          setFilteredItems(sortedStaticItems);
          setHasFetchedItemsOnce(true);
          setIsLoading(false);
          isRefreshingRef.current = false;
        }
        return;
      }
      if (needsTargetSchema) {
        await loadTargetSchema();
      }
      const sortedStaticItems = sortOptions(staticItems, sortType);
      setItems(sortedStaticItems);
      setFilteredItems(sortedStaticItems);
      return;
    }
    
    // Set refreshing flag to prevent useEffect from triggering duplicate requests
    isRefreshingRef.current = true;
    // Claim the current query key up front so loadItems identity churn during refresh
    // cannot be mistaken for a cache miss (must include staticQueryParamsKey).
    const refreshQueryKey = buildPickerQueryKey();
    lastQueryKeyRef.current = refreshQueryKey;
    lastBaseQueryKeyRef.current = buildBasePickerQueryKey();
    
    // Clear items to show loading state (keep known selected rows visible)
    const seeds = applySeedItemsOrEmpty(seedItemsRef.current);
    setItems(seeds);
    setFilteredItems(seeds);
    clearPickerError();
    setHasFetchedItemsOnce(false);
    setIsLoading(true);

    try {
      if (needsTargetSchema) {
        await loadTargetSchema();
      }

      if (useLazyHierarchyInPicker) {
        lastQueryKeyRef.current = '__init__';
        lazyHierarchyReset();
        const controller = beginPickerFetch();
        const trimmed = searchQuery.trim();
        if (trimmed && schemaId) {
          const qp = new URLSearchParams();
          qp.set('search', trimmed);
          qp.set('page', '1');
          qp.set('limit', '10000');
          qp.set('includeFieldEnrichment', 'false');
          qp.set('includeAncestors', 'true');
          if (companyQueryParam) qp.set('companyIds', companyQueryParam);
          if (includeIds?.length) qp.set('includeIds', includeIds.join(','));
          if (excludeIds?.length) qp.set('excludeIds', excludeIds.join(','));
          try {
            const response = await apiRequest<any[]>(
              `/api/data/${encodeURIComponent(schemaId)}?${qp.toString()}`,
              { disableCache: true, signal: controller.signal },
            );
            if (!controller.signal.aborted && response.success && Array.isArray(response.data)) {
              const meta = (response.meta ?? {}) as {
                matchIds?: unknown;
                includeAncestors?: unknown;
              };
              const matchIds = Array.isArray(meta.matchIds)
                ? meta.matchIds.map((id) => String(id))
                : undefined;
              await lazyLoadSearchResults(response.data, {
                matchIds,
                ancestorsIncluded: meta.includeAncestors === true,
              });
              if (seedItemsRef.current.length) {
                await lazyLoadSelectionContext(seedItemsRef.current);
              }
            }
          } catch (err) {
            if (!isPickerFetchAbortError(err) && !controller.signal.aborted) {
              throw err;
            }
          } finally {
            if (fetchAbortRef.current === controller) {
              fetchAbortRef.current = null;
            }
          }
        } else {
          await lazyLoadRoots();
          if (seedItemsRef.current.length) {
            await lazyLoadSelectionContext(seedItemsRef.current);
          }
        }
      } else if (supportsPagination) {
        // Reset pagination state
        setPageMeta((prev) => ({ ...prev, page: 1, hasMore: true, totalItems: 0 }));
        
        // Directly call the appropriate fetch function with forceRefresh flag
        if (effectiveSourceUrl) {
          await fetchSourceItems(1, false, true);
        } else if (schemaId) {
          await fetchSchemaItems(1, false, true);
        }
      } else {
        // For non-paginated sources, build query params and refetch
        const queryParams = new URLSearchParams();
        const staticParams = omitBlankQueryParamValues(
          staticQueryParams as Record<string, unknown> | undefined,
        );
        if (staticParams) {
          for (const [key, value] of Object.entries(staticParams)) {
            queryParams.set(key, String(value));
          }
        }
        if (includeIds && includeIds.length > 0) {
          queryParams.append('includeIds', includeIds.join(','));
        }
        if (excludeIds && excludeIds.length > 0) {
          queryParams.append('excludeIds', excludeIds.join(','));
        }
        if (companyQueryParam) {
          queryParams.append('companyIds', companyQueryParam);
        }

        const queryString = queryParams.toString();
        const relativeUrl = `/api/data/${schemaId}${queryString ? `?${queryString}` : ''}`;
        
        setIsLoading(true);
        clearPickerError();
        const controller = beginPickerFetch();
        try {
          // Always use apiRequest which goes through Next.js API routes
          // The API routes will check isDemoModeEnabled() and proxy to backend if needed
          const response = await apiRequest<any[]>(relativeUrl, {
            signal: controller.signal,
          });

          if (controller.signal.aborted) {
            return;
          }

          if (response.success && response.data) {
            const itemsArray = Array.isArray(response.data) ? response.data : [];
            const sortedArray = sortOptions(itemsArray, sortType);
            const merged = mergeItemsWithSelectedFirst(seedItemsRef.current, sortedArray);
            setItems(merged);
            setFilteredItems(merged);
          } else {
            applyPickerError(response);
            const refreshSeeds = applySeedItemsOrEmpty(seedItemsRef.current);
            setItems(refreshSeeds);
            setFilteredItems(refreshSeeds);
          }
        } catch (err) {
          if (isPickerFetchAbortError(err) || controller.signal.aborted) {
            return;
          }
          applyPickerError(err);
          const refreshSeeds = applySeedItemsOrEmpty(seedItemsRef.current);
          setItems(refreshSeeds);
          setFilteredItems(refreshSeeds);
        } finally {
          if (fetchAbortRef.current === controller) {
            fetchAbortRef.current = null;
          }
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      }
    } finally {
      // Clear refreshing flag after fetch completes and restore query key so
      // pagination/search effects do not treat refresh as a stale cache miss.
      isRefreshingRef.current = false;
      setIsLoading(false);
      setHasFetchedItemsOnce(true);
      if (!useLazyHierarchyInPicker) {
        lastQueryKeyRef.current = refreshQueryKey;
      }
    }
  };

  const handleLoadMore = useCallback(() => {
    if (
      !supportsPagination ||
      isLoadingRef.current ||
      isFetchingMoreRef.current ||
      loadMoreInFlightRef.current ||
      !pageMetaRef.current.hasMore ||
      isSearchDebouncingRef.current ||
      suppressLoadMoreRef.current
    ) {
      return;
    }
    const root = listContainerRef.current;
    // Capture content height before append; layout effect parks scroll at new-data start.
    loadMoreScrollAnchorRef.current = root?.scrollHeight ?? null;
    loadMoreInFlightRef.current = true;
    const nextPage = pageMetaRef.current.page + 1;
    void loadItemsRef.current(nextPage, true).finally(() => {
      loadMoreInFlightRef.current = false;
    });
  }, [supportsPagination]);

  // After load-more rows mount: keep viewport at the start of the new block (not the new end)
  // so the sentinel leaves view and the next page waits for user scroll.
  useLayoutEffect(() => {
    if (isFetchingMore) {
      return;
    }
    const anchor = loadMoreScrollAnchorRef.current;
    if (anchor == null) {
      return;
    }
    loadMoreScrollAnchorRef.current = null;
    const list = listContainerRef.current;
    if (!list || anchor <= 0) {
      return;
    }
    const contextPx = Math.min(72, Math.floor(list.clientHeight * 0.2));
    list.scrollTop = Math.max(0, anchor - contextPx);
  }, [isFetchingMore, items.length]);

  // Delay (ms) between last keystroke and triggering backend search – reduces requests while typing
  const SEARCH_DEBOUNCE_MS = 350;
  const trimmedSearchQuery = searchQuery.trim();
  const isSearchPending =
    Boolean(trimmedSearchQuery) && (isSearchDebouncing || (isLoading && !isFetchingMore));
  const searchHasSettled =
    !isSearchPending &&
    !isLoading &&
    !isSchemaLoading &&
    !lazyHierarchy.isLoading;
  // Full-list skeleton while search/fetch is in flight, or when there is nothing
  // to show yet. Empty-state copy waits until the active query has settled.
  const showItemsSkeleton =
    !hasPickerListContent &&
    !error &&
    (!searchHasSettled || (isOpen && expectsRemoteItems && !hasFetchedItemsOnce));
  // Keep selected rows visible; show two inline skeletons while fetching / searching.
  // Suppress while applying so the submit overlay is the only loading signal.
  const showInlineLoadingSkeletons =
    !isSubmitting &&
    !showItemsSkeleton &&
    (isSearchPending ||
      isFetchingMore ||
      (isLoading && !isFetchingMore) ||
      (isSchemaLoading && hasPickerListContent));
  const showLoadMoreControls =
    supportsPagination &&
    pageMeta.hasMore &&
    !isLoading &&
    !isSearchDebouncing &&
    !suppressLoadMore;

  useEffect(() => {
    if (!isOpen || !supportsPagination) {
      return;
    }
    // Avoid triggering a duplicate fetch while a manual refresh is in progress
    if (isRefreshingRef.current) {
      return;
    }
    const trimmed = searchQuery.trim();
    const queryKey = buildPickerQueryKey(trimmed);
    if (queryKey === lastQueryKeyRef.current) {
      setIsSearchDebouncing(false);
      setSuppressLoadMoreFlag(false);
      return;
    }

    // Reset pagination immediately so observers never append with a stale page + new search.
    setSuppressLoadMoreFlag(true);
    setPageMeta((prev) => {
      if (prev.page === 1 && prev.hasMore === true && prev.totalItems === 0) {
        return prev;
      }
      return {
        ...prev,
        page: 1,
        hasMore: true,
        totalItems: 0,
      };
    });

    const runSearchFetch = () => {
      setIsSearchDebouncing(false);
      lastQueryKeyRef.current = queryKey;
      setPageMeta((prev) => {
        if (prev.page === 1 && prev.hasMore === true && prev.totalItems === 0) {
          return prev;
        }
        return {
          ...prev,
          page: 1,
          hasMore: true,
          totalItems: 0,
        };
      });
      void loadItemsRef.current(1, false).finally(() => {
        // Only unlock load-more if this query is still the active one (not superseded/aborted).
        if (lastQueryKeyRef.current === queryKey) {
          setSuppressLoadMoreFlag(false);
        }
      });
    };

    // Debounce only while the user is typing a search; clearing search reloads immediately.
    // Do not abort on effect cleanup — that races Strict Mode / filter-key churn and leaves
    // isLoading stuck. beginPickerFetch() cancels the previous flight when the next starts.
    if (!trimmed) {
      setIsSearchDebouncing(false);
      runSearchFetch();
      return;
    }

    setIsSearchDebouncing(true);
    const handler = setTimeout(runSearchFetch, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handler);
  }, [isOpen, supportsPagination, searchQuery, buildPickerQueryKey, setSuppressLoadMoreFlag]);

  // Lazy hierarchical loading: roots first, hybrid server search, drill-down per node
  useEffect(() => {
    if (!isOpen || !useLazyHierarchyInPicker) {
      return;
    }
    if (needsTargetSchema && isSchemaLoading && !loadedSchema) {
      return;
    }
    if (shouldFilterByCompany && !companyQueryParam) {
      setCompanyRequiredError();
      setHasFetchedItemsOnce(true);
      return;
    }

    let cancelled = false;
    const trimmed = searchQuery.trim();
    const queryKey = `lazy|${trimmed}|${companyKey}|${includeKey}|${excludeKey}|${staticQueryParamsKey}`;

    const runLazyFetch = async () => {
      clearPickerError();
      const controller = beginPickerFetch();
      if (trimmed && schemaId) {
        setIsLoading(true);
        try {
          const qp: Record<string, string> = {
            search: trimmed,
            page: '1',
            limit: '10000',
            includeFieldEnrichment: 'false',
            includeAncestors: 'true',
          };
          mergeStaticQueryParamsInto(qp, staticQueryParams);
          if (companyQueryParam) qp.companyIds = companyQueryParam;
          if (includeIds?.length) qp.includeIds = includeIds.join(',');
          if (excludeIds?.length) qp.excludeIds = excludeIds.join(',');
          const response = await apiRequest<any[]>(
            `/api/data/${encodeURIComponent(schemaId)}?${new URLSearchParams(qp).toString()}`,
            { disableCache: true, signal: controller.signal },
          );
          if (cancelled || controller.signal.aborted) return;
          if (response.success && Array.isArray(response.data)) {
            const meta = (response.meta ?? {}) as {
              matchIds?: unknown;
              includeAncestors?: unknown;
            };
            const matchIds = Array.isArray(meta.matchIds)
              ? meta.matchIds.map((id) => String(id))
              : undefined;
            await lazyLoadSearchResults(response.data, {
              matchIds,
              ancestorsIncluded: meta.includeAncestors === true,
            });
            if (seedItemsRef.current.length) {
              await lazyLoadSelectionContext(seedItemsRef.current);
            }
          }
        } catch (err) {
          if (isPickerFetchAbortError(err) || controller.signal.aborted || cancelled) {
            return;
          }
          applyPickerError(err);
        } finally {
          if (fetchAbortRef.current === controller) {
            fetchAbortRef.current = null;
          }
          if (!cancelled && !controller.signal.aborted) {
            setIsLoading(false);
            setHasFetchedItemsOnce(true);
          }
        }
        return;
      }

      setIsLoading(true);
      try {
        await lazyLoadRoots();
        if (cancelled || controller.signal.aborted) return;
        if (seedItemsRef.current.length) {
          await lazyLoadSelectionContext(seedItemsRef.current);
        }
      } catch (err) {
        if (isPickerFetchAbortError(err) || controller.signal.aborted || cancelled) {
          return;
        }
        applyPickerError(err);
      } finally {
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null;
        }
        if (!cancelled && !controller.signal.aborted) {
          setIsLoading(false);
          setHasFetchedItemsOnce(true);
        }
      }
    };

    const schedule = () => {
      setIsSearchDebouncing(false);
      // Skip only when this exact key already completed (or is in-flight) for an
      // active effect. Cleanup below clears the key so cancelled runs can retry.
      if (queryKey === lastQueryKeyRef.current) return;
      lastQueryKeyRef.current = queryKey;
      void runLazyFetch();
    };

    const releaseQueryKeyIfCancelled = () => {
      cancelled = true;
      // Soft-cancel only (flag). Hard abort happens in beginPickerFetch when the
      // next lazy search starts — avoids cleanup abort leaving isLoading stuck.
      // If this effect was aborted before completion, drop the key so the next
      // effect run (e.g. lazyLoadRoots identity change) is not stuck skipping
      // fetch — which left Change-parent pickers on an endless skeleton.
      if (lastQueryKeyRef.current === queryKey) {
        lastQueryKeyRef.current = '__init__';
      }
    };

    if (!trimmed) {
      setIsSearchDebouncing(false);
      schedule();
      return releaseQueryKeyIfCancelled;
    }

    setIsSearchDebouncing(true);
    const handler = setTimeout(schedule, SEARCH_DEBOUNCE_MS);
    return () => {
      releaseQueryKeyIfCancelled();
      clearTimeout(handler);
    };
  }, [
    isOpen,
    useLazyHierarchyInPicker,
    searchQuery,
    companyKey,
    schemaId,
    loadedSchema,
    isSchemaLoading,
    needsTargetSchema,
    shouldFilterByCompany,
    companyQueryParam,
    includeKey,
    excludeKey,
    staticQueryParamsKey,
    seedIdsKey,
    lazyLoadRoots,
    lazyLoadSearchResults,
    lazyLoadSelectionContext,
    beginPickerFetch,
    lazyMergeExtraItems,
  ]);

  // Reset lazy hierarchy state when picker closes so the next open starts fresh.
  useEffect(() => {
    if (isOpen || !useLazyHierarchyInPicker) {
      return;
    }
    lazyHierarchyReset();
    lastQueryKeyRef.current = '__init__';
  }, [isOpen, useLazyHierarchyInPicker, lazyHierarchyReset]);

  // Keep selected rows in the tree immediately; ancestor resolution runs in the lazy-load effect.
  useEffect(() => {
    if (!isOpen || !useLazyHierarchyInPicker || seedItems.length === 0) {
      return;
    }
    lazyMergeExtraItems(seedItems);
  }, [isOpen, useLazyHierarchyInPicker, seedItems, lazyMergeExtraItems]);

  // Keep flat `items` / `filteredItems` in sync with lazy hierarchy nodes (roots load into lazy state only).
  useEffect(() => {
    if (!isOpen || !useLazyHierarchyInPicker) {
      return;
    }
    if (lazyHierarchy.items.length === 0 && seedItems.length === 0) {
      return;
    }
    const sourceItems =
      lazyHierarchy.items.length > 0 ? lazyHierarchy.items : seedItems;
    const sorted = sortItemsPreservingSeedFirst(seedItems, sourceItems, sortType);
    setItems((prev) => {
      if (prev.length === sorted.length && prev.every((v, i) => v === sorted[i])) {
        return prev;
      }
      return sorted;
    });
  }, [isOpen, useLazyHierarchyInPicker, lazyHierarchy.items, seedItems, sortType]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const seeds = seedItemsRef.current;
    const baseSorted = sortItemsPreservingSeedFirst(seeds, items, sortType);
    const sameById = (prev: any[], next: any[]) =>
      prev.length === next.length &&
      prev.every((v, i) => getPickerItemId(v) === getPickerItemId(next[i]));

    // If no search query, just sort and return all items
    if (!trimmed) {
      // Skip client-side filtering when using sourceUrl with pagination and no search (API handles it)
      // For non-paginated or schema-based, still sync sorted list.
      setFilteredItems((prev) => (sameById(prev, baseSorted) ? prev : baseSorted));
      return;
    }

    // Always apply client-side filtering when there's a search query (paginated or not).
    // Match all locale variants (same rules as /api/data ?search=) so fa/en labels both hit.
    const query = trimmed.toLowerCase();
    const pickerLang =
      useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const pickerDefaultLang = getDefaultLanguage();

    // When grouping is on, a category-name match includes every item in that category (Select parity).
    const matchedCategories = new Set<string>();
    if (enableGrouping) {
      items.forEach((item) => {
        const categoryLabel = resolvePickerItemCategory(
          item,
          pickerLang,
          pickerDefaultLang,
        ).toLowerCase();
        if (categoryLabel && categoryLabel.includes(query)) {
          matchedCategories.add(categoryLabel);
        }
      });
    }

    const filtered = items.filter((item) => {
      if (enableGrouping && matchedCategories.size > 0) {
        const categoryLabel = resolvePickerItemCategory(
          item,
          pickerLang,
          pickerDefaultLang,
        ).toLowerCase();
        if (categoryLabel && matchedCategories.has(categoryLabel)) {
          return true;
        }
      }
      if (effectiveSchema) {
        return entityMatchesSearch(effectiveSchema, item, trimmed);
      }
      if (effectiveSourceColumnRoles) {
        const flat = resolveSourcePickerFlatDisplay(item, effectiveSourceColumnRoles);
        const icon = typeof item.icon === 'string' ? item.icon : flat.icon ?? '';
        const haystacks = [
          flat.title,
          flat.subtitle,
          flat.description,
          flat.code ?? '',
          flat.statusBadge?.label ?? '',
          flat.entityTypeBadge?.label ?? '',
          flat.entityCategoryBadge?.label ?? '',
          icon,
          resolvePickerItemCategory(item, pickerLang, pickerDefaultLang),
          ...collectLocalizedSearchStrings(item.name),
          ...collectLocalizedSearchStrings(item.title),
          ...collectLocalizedSearchStrings(item.label),
          ...collectLocalizedSearchStrings(item.firstName),
          ...collectLocalizedSearchStrings(item.lastName),
          ...collectLocalizedSearchStrings(item.description),
          ...collectLocalizedSearchStrings(item.subtitle),
        ];
        return haystacks.some((text) => String(text).toLowerCase().includes(query));
      }
      const haystacks = [
        ...collectLocalizedSearchStrings(item.name),
        ...collectLocalizedSearchStrings(item.title),
        ...collectLocalizedSearchStrings(item.singular_name),
        ...collectLocalizedSearchStrings(item.label),
        ...collectLocalizedSearchStrings(item.email),
        ...collectLocalizedSearchStrings(item.subtitle),
        ...collectLocalizedSearchStrings(item.firstName),
        ...collectLocalizedSearchStrings(item.lastName),
        item.code != null ? String(item.code) : '',
        item.entityCode != null ? String(item.entityCode) : '',
        typeof item.icon === 'string' ? item.icon : '',
        resolvePickerItemCategory(item, pickerLang, pickerDefaultLang),
      ];
      return haystacks.some((text) => String(text).toLowerCase().includes(query));
    });

    const sortedFiltered = sortItemsPreservingSeedFirst(seeds, filtered, sortType);
    setFilteredItems((prev) => (sameById(prev, sortedFiltered) ? prev : sortedFiltered));
  }, [searchQuery, items, effectiveSchema, sortType, effectiveSourceColumnRoles, seedIdsKey, enableGrouping]);

  useEffect(() => {
    if (!supportsPagination || !isOpen || isSearchDebouncing || !showLoadMoreControls) {
      return;
    }
    const target = loadMoreTriggerRef.current;
    const root = listContainerRef.current;
    if (!target || !root) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (
          entry?.isIntersecting &&
          pageMetaRef.current.hasMore &&
          !isLoadingRef.current &&
          !isFetchingMoreRef.current &&
          !loadMoreInFlightRef.current &&
          !suppressLoadMoreRef.current
        ) {
          handleLoadMore();
        }
      },
      {
        root,
        threshold: 0.25,
      }
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [
    supportsPagination,
    isOpen,
    isSearchDebouncing,
    pageMeta.hasMore,
    suppressLoadMore,
    showLoadMoreControls,
    handleLoadMore,
  ]);

  const commitSingleSelection = async (item: any) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (item.id) {
        setSessionSelectedIds((prev) => new Set([...prev, String(item.id)]));
      }
      const selectionEntry = buildSelectionEntry(item, effectiveSchema, effectiveSourceColumnRoles);
      await onSelect([selectionEntry], [item]);
      onClose();
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error in commitSingleSelection: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleSelection = (item: any) => {
    if (isSubmitting) {
      return;
    }
    if (hierarchyLeafGateRef.current(item)) {
      return;
    }

    if (!allowMultiselect) {
      if (requireConfirm) {
        const itemId = String(item?.id ?? '');
        if (itemId) setSessionSelectedIds(new Set([itemId]));
        return;
      }
      void commitSingleSelection(item);
      return;
    }

    const itemId = String(item?.id ?? '');
    if (!itemId) {
      return;
    }

    const currentlySelected = sessionSelectedIds.has(itemId);
    const nextSelected = !currentlySelected;

    if (
      nextSelected &&
      selectionMax != null &&
      sessionSelectedIds.size >= selectionMax
    ) {
      return;
    }

    setSessionSelectedIds((prevIds) => {
      const updated = new Set(prevIds);
      if (nextSelected) {
        if (selectionMax != null && updated.size >= selectionMax) {
          return prevIds;
        }
        updated.add(itemId);
      } else {
        updated.delete(itemId);
      }
      return updated;
    });

    setPendingSelections((prev) => {
      const next = new Map(prev);
      const existing = next.get(itemId);
      const selectionEntry = buildSelectionEntry(item, effectiveSchema, effectiveSourceColumnRoles);
      const isBaseSelection = baseSelectedIds.has(itemId);

      if (nextSelected) {
        // Selecting item
        if (isBaseSelection && existing?.action === 'remove') {
          next.delete(itemId);
        } else if (!isBaseSelection) {
          next.set(itemId, { action: 'add', normalized: selectionEntry, raw: item });
        } else {
          // Base item re-selected without pending removal - no change needed
          next.delete(itemId);
        }
      } else {
        // Deselecting item
        if (existing?.action === 'add') {
          next.delete(itemId);
        } else if (isBaseSelection) {
          next.set(itemId, { action: 'remove', normalized: selectionEntry, raw: item });
        } else {
          next.delete(itemId);
        }
      }

      return next;
    });

  };

  const buildSelectionData = (id: string): { normalized: NormalizedOption; raw: any } => {
    const pendingEntry = pendingSelections.get(id);
    if (pendingEntry && pendingEntry.action === 'add' && pendingEntry.normalized) {
      return {
        normalized: pendingEntry.normalized,
        raw: pendingEntry.raw ?? { id },
      };
    }

    const match =
      items.find((candidate) => String(candidate?.id ?? '') === id) ||
      filteredItems.find((candidate) => String(candidate?.id ?? '') === id) ||
      seedItems.find((candidate) => String(candidate?.id ?? '') === id) ||
      (pendingEntry?.raw && String(pendingEntry.raw?.id ?? '') === id ? pendingEntry.raw : null);
    if (match) {
      return {
        normalized: buildSelectionEntry(match, effectiveSchema, effectiveSourceColumnRoles),
        raw: match,
      };
    }

    return {
      normalized: {
        id,
        label: id,
      },
      raw: { id },
    };
  };

  const handleClearSelection = () => {
    if (isSubmitting) {
      return;
    }

    if (!allowMultiselect) {
      return;
    }

    setSessionSelectedIds(new Set());
    setPendingSelections(() => {
      const next = new Map<string, PendingSelection>();
      baseSelectedIds.forEach((id) => {
        next.set(id, { action: 'remove' });
      });
      return next;
    });
  };

  const handleConfirmSelections = async () => {
    if (requireConfirm && !allowMultiselect) {
      if (sessionSelectedIds.size === 0) return;
      setIsSubmitting(true);
      try {
        const id = Array.from(sessionSelectedIds)[0];
        const data = buildSelectionData(id);
        await onSelect([data.normalized], [data.raw]);
        onClose();
      } catch (error) {
        loggingCustom(LogType.CLIENT_LOG, 'error', `Error confirming selection: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!allowMultiselect) {
      return;
    }

    let hasChanges = false;
    pendingSelections.forEach((entry) => {
      if (entry && (entry.action === 'add' || entry.action === 'remove')) {
        hasChanges = true;
      }
    });

    if (!hasChanges) {
      return;
    }
    if (selectionMin != null && sessionSelectedIds.size < selectionMin) {
      return;
    }
    setIsSubmitting(true);
    try {
      const finalSelectionIds =
        selectionMax != null
          ? Array.from(sessionSelectedIds).slice(0, selectionMax)
          : Array.from(sessionSelectedIds);
      const normalizedSelections: NormalizedOption[] = [];
      const rawSelections: any[] = [];

      finalSelectionIds.forEach((id) => {
        const data = buildSelectionData(id);
        normalizedSelections.push(data.normalized);
        rawSelections.push(data.raw);
      });

      await onSelect(normalizedSelections, rawSelections);
      setPendingSelections(new Map());
      onClose();
    } catch (error) {
      loggingCustom(LogType.CLIENT_LOG, 'error', `Error confirming selections: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingStats = useMemo(() => {
    let additions = 0;
    let removals = 0;
    pendingSelections.forEach((entry) => {
      if (!entry) return;
      if (entry.action === 'add') additions += 1;
      if (entry.action === 'remove') removals += 1;
    });
    return { additions, removals };
  }, [pendingSelections]);

  const hasPendingSelections = pendingStats.additions + pendingStats.removals > 0;
  const selectedCount = sessionSelectedIds.size;
  const selectionAtMax = selectionMax != null && selectedCount >= selectionMax;
  const selectionBelowMin = selectionMin != null && selectedCount < selectionMin;
  const visibleSelectableItems = useMemo(
    () => filteredItems.filter((item) => String(item?.id ?? '').trim() !== ''),
    [filteredItems]
  );
  const visibleSelectedCount = useMemo(
    () =>
      visibleSelectableItems.reduce(
        (count, item) => count + (sessionSelectedIds.has(String(item.id ?? '')) ? 1 : 0),
        0
      ),
    [sessionSelectedIds, visibleSelectableItems]
  );
  const allVisibleSelected =
    visibleSelectableItems.length > 0 && visibleSelectedCount === visibleSelectableItems.length;
  const noVisibleSelected = visibleSelectedCount === 0;

  // Check if an item is selected
  const isItemSelected = (item: any): boolean => {
    const itemId = String(item.id || '');
    return sessionSelectedIds.has(itemId);
  };

  /** Chips for the sticky “Selected” tray — mirrors sessionSelectedIds order. */
  const sessionSelectedChips = useMemo(() => {
    return Array.from(sessionSelectedIds).map((id) => {
      const { normalized, raw } = buildSelectionData(id);
      const label = toLabelString(normalized.label) || id;
      const code =
        (typeof normalized.code === 'string' && normalized.code.trim()) ||
        resolvePickerItemCode(raw, effectiveSchema, effectiveSourceColumnRoles) ||
        undefined;
      const url =
        resolveOptionItemUrl(normalized) ||
        resolveOptionItemUrl(raw) ||
        undefined;
      return {
        id,
        label,
        code,
        icon: typeof normalized.icon === 'string' ? normalized.icon : undefined,
        color: typeof normalized.color === 'string' ? normalized.color : undefined,
        url,
        raw,
      };
    });
    // buildSelectionData closes over items / seeds / pending — include them so labels stay fresh.
     
  }, [sessionSelectedIds, pendingSelections, items, filteredItems, seedItems, effectiveSchema, effectiveSourceColumnRoles]);

  const handleRemoveFromSelected = (chip: { id: string; raw: any }) => {
    if (isSubmitting) return;
    if (!allowMultiselect) {
      setSessionSelectedIds(new Set());
      return;
    }
    if (!sessionSelectedIds.has(chip.id)) return;
    toggleSelection(chip.raw ?? { id: chip.id });
  };

  const handleViewList = () => {
    const refId = viewListReferenceEntityId?.trim();
    const referenceSchemaId = viewListReferenceSchema?.trim();
    const targetSchema = typeof schemaId === 'string' ? schemaId.trim() : undefined;
    const referencePageUrl =
      targetSchema && referenceSchemaId && refId
        ? `/page/${referenceSchemaId}/${refId}`
        : undefined;
    const url = referencePageUrl ?? viewListUrl ?? (targetSchema ? `/page/${targetSchema}` : undefined);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const applyBulkSelection = (selectionItems: any[], nextSelected: boolean) => {
    if (!allowMultiselect || selectionItems.length === 0) {
      return;
    }

    let itemsToApply = selectionItems;
    if (nextSelected && selectionMax != null) {
      const remaining = selectionMax - sessionSelectedIds.size;
      if (remaining <= 0) {
        return;
      }
      itemsToApply = selectionItems
        .filter((item) => {
          const id = String(item?.id ?? '').trim();
          return id !== '' && !sessionSelectedIds.has(id);
        })
        .slice(0, remaining);
    }

    const selectionIds = itemsToApply
      .map((item) => String(item?.id ?? '').trim())
      .filter((id) => id !== '');

    if (selectionIds.length === 0) {
      return;
    }

    setSessionSelectedIds((prevIds) => {
      const updated = new Set(prevIds);
      for (const id of selectionIds) {
        if (nextSelected) {
          if (selectionMax != null && updated.size >= selectionMax) {
            break;
          }
          updated.add(id);
        } else {
          updated.delete(id);
        }
      }
      return updated;
    });

    setPendingSelections((prev) => {
      const next = new Map(prev);
      for (const item of itemsToApply) {
        const itemId = String(item?.id ?? '').trim();
        if (!itemId) {
          continue;
        }

        const existing = next.get(itemId);
        const selectionEntry = buildSelectionEntry(item, effectiveSchema, effectiveSourceColumnRoles);
        const isBaseSelection = baseSelectedIds.has(itemId);

        if (nextSelected) {
          if (isBaseSelection && existing?.action === 'remove') {
            next.delete(itemId);
          } else if (!isBaseSelection) {
            next.set(itemId, { action: 'add', normalized: selectionEntry, raw: item });
          } else {
            next.delete(itemId);
          }
        } else if (existing?.action === 'add') {
          next.delete(itemId);
        } else if (isBaseSelection) {
          next.set(itemId, { action: 'remove', normalized: selectionEntry, raw: item });
        } else {
          next.delete(itemId);
        }
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    applyBulkSelection(visibleSelectableItems, true);
  };

  const handleDeselectAllVisible = () => {
    applyBulkSelection(visibleSelectableItems, false);
  };

  const handleAddItemSuccess = async (createdEntity: any) => {
    if (!createdEntity?.id) {
      setIsAddModalOpen(false);
      return;
    }

    const newItemId = String(createdEntity.id);
    setIsAddModalOpen(false);
    
    // Add the created item to items and filteredItems immediately so it's available for selection
    setItems((prev) => {
      // Check if item already exists
      const exists = prev.some(item => String(item.id) === newItemId);
      if (exists) {
        return prev;
      }
      // Add to beginning of list
      return [createdEntity, ...prev];
    });
    
    setFilteredItems((prev) => {
      // Check if item already exists
      const exists = prev.some(item => String(item.id) === newItemId);
      if (exists) {
        return prev;
      }
      // Add to beginning of list
      return [createdEntity, ...prev];
    });
    
    // Now select the item
    if (allowMultiselect) {
      if (selectionMax != null && sessionSelectedIds.size >= selectionMax) {
        void handleRefresh();
        return;
      }
      // For multiselect, add to session selection and update pending selections
      setSessionSelectedIds((prev) => {
        if (selectionMax != null && prev.size >= selectionMax) {
          return prev;
        }
        return new Set([...prev, newItemId]);
      });
      
      // Build selection entry and add to pending selections
      const selectionEntry = buildSelectionEntry(createdEntity, effectiveSchema, effectiveSourceColumnRoles);
      setPendingSelections((prev) => {
        const next = new Map(prev);
        // Only add if it's not already in base selections
        if (!baseSelectedIds.has(newItemId)) {
          next.set(newItemId, { action: 'add', normalized: selectionEntry, raw: createdEntity });
        }
        return next;
      });
    } else {
      // For single select, immediately commit the selection
      void commitSingleSelection(createdEntity);
    }
    
    // Refresh the picker data in the background to get the full item data
    // This ensures the item has all its fields populated
    void handleRefresh();
  };

  const renderSourcePickerBadge = (
    badge: SourcePickerFlatDisplay['statusBadge'],
    key: string,
    options?: { iconOnly?: boolean },
  ) => {
    if (!badge?.label) return null;
    const iconOnly = Boolean(options?.iconOnly && badge.icon);
    const softTone = resolvePickerSoftBadgeTone(badge.color, `${key}-${badge.label}`);
    return (
      <TooltipProvider key={key}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="secondary"
              className={cn(
                iconOnly ? PICKER_ITEM_BADGE_ICON_ONLY_LAYOUT : PICKER_ITEM_BADGE_LAYOUT,
                softTone.className,
              )}
              style={softTone.style}
            >
              {badge.icon ? (
                <IconRenderer iconName={badge.icon} className={PICKER_ITEM_BADGE_ICON_CLASSES} />
              ) : null}
              {!iconOnly ? (
                <span className={PICKER_ITEM_BADGE_LABEL_CLASSES}>{badge.label}</span>
              ) : null}
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <span>{badge.label}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const renderSoftPickerBadge = ({
    label,
    color,
    icon,
    iconOnly,
    toneKey,
  }: {
    label: string;
    color?: string | null;
    icon?: string | null;
    iconOnly?: boolean;
    toneKey: string;
  }) => {
    const softTone = resolvePickerSoftBadgeTone(color, toneKey);
    const useIconOnly = Boolean(iconOnly && icon);
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="secondary"
              className={cn(
                useIconOnly ? PICKER_ITEM_BADGE_ICON_ONLY_LAYOUT : PICKER_ITEM_BADGE_LAYOUT,
                softTone.className,
              )}
              style={softTone.style}
            >
              {icon ? (
                <IconRenderer iconName={icon} className={PICKER_ITEM_BADGE_ICON_CLASSES} />
              ) : null}
              {!useIconOnly ? (
                <span className={PICKER_ITEM_BADGE_LABEL_CLASSES}>{label}</span>
              ) : null}
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs">
            <span>{label}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const renderDescriptionInfoTooltip = (description: string) => {
    const text = String(description ?? '').trim();
    if (!text) return null;
    const tooltipLang =
      useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const tooltipRtl = isRTL(tooltipLang);
    return (
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex shrink-0 items-center justify-center rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 focus-visible:ring-offset-1 dark:text-slate-500 dark:hover:bg-slate-700/80 dark:hover:text-sky-300 dark:focus-visible:ring-sky-500/50"
              aria-label="Description"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Info className="h-3.5 w-3.5" aria-hidden />
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            align="start"
            dir={tooltipRtl ? 'rtl' : 'ltr'}
            className="max-w-xs whitespace-pre-wrap text-start text-xs leading-relaxed"
          >
            {text}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const renderFlatPickerCardBody = (
    item: any,
    index: number,
    flat: SourcePickerFlatDisplay,
    highlightQuery: string,
    isSelected: boolean,
    leading?: React.ReactNode,
    options?: { descriptionAsInfoTooltip?: boolean },
  ) => {
    const rawDisplayName = flat.title || String(item.id ?? `Item ${index + 1}`);
    const resolvedColorId = typeof flat.color === 'string' ? flat.color.toLowerCase() : undefined;
    const hasEntityBadges = Boolean(
      flat.entityTypeBadge?.label || flat.entityCategoryBadge?.label,
    );
    const descriptionAsInfoTooltip = options?.descriptionAsInfoTooltip === true;
    const descriptionText = flat.description.trim();
    const rawMetaLine = joinPickerMetaParts(
      flat.subtitle,
      descriptionAsInfoTooltip ? '' : descriptionText,
    );
    const {
      title: displayName,
      metaLine,
      code: codeField,
    } = resolvePickerCardCodeDisplay(rawDisplayName, rawMetaLine, flat.code ?? '');

    return (
      <div className={PICKER_CARD_ROW_CLASSES}>
        {leading}
        {flat.icon && (
          <IconBox
            name={flat.icon}
            color={resolveIconBoxColor(resolvedColorId)}
            variant="flat"
            size="sm"
            className="!h-7 !min-h-7 !w-7 !min-w-7 shrink-0 self-center [&_svg]:!h-3.5 [&_svg]:!w-3.5"
          />
        )}
        <div className={PICKER_CARD_BODY_CLASSES}>
          <div className={PICKER_CARD_TITLE_ROW_CLASSES}>
            <h4
              className={cn(
                PICKER_TITLE_TEXT_CLASSES,
                'min-w-0 flex-1',
                isSelected
                  ? 'text-slate-900 dark:text-slate-50'
                  : 'text-slate-900 dark:text-slate-100 group-hover:text-slate-700 dark:group-hover:text-slate-200',
              )}
              title={displayName}
            >
              {renderHighlightedText(displayName, highlightQuery)}
            </h4>
            {renderSourcePickerBadge(flat.statusBadge, 'status', { iconOnly: true })}
            {descriptionAsInfoTooltip ? renderDescriptionInfoTooltip(descriptionText) : null}
          </div>
          {(codeField || hasEntityBadges) ? (
            <div className={PICKER_CARD_META_ROW_CLASSES}>
              {codeField ? (
                <span className={PICKER_CARD_CODE_WRAP_CLASSES}>
                  <CodeBadge code={codeField} highlightQuery={highlightQuery} showCopy={false} />
                </span>
              ) : null}
              {hasEntityBadges ? (
                <div className={PICKER_CARD_BADGES_ROW_CLASSES}>
                  {renderSourcePickerBadge(flat.entityCategoryBadge, 'entityCategory')}
                  {renderSourcePickerBadge(flat.entityTypeBadge, 'entityType')}
                </div>
              ) : null}
            </div>
          ) : null}
          {metaLine ? (
            <p className={PICKER_META_TEXT_CLASSES} title={metaLine}>
              {renderHighlightedText(metaLine, highlightQuery)}
            </p>
          ) : null}
        </div>
      </div>
    );
  };

  const renderItemCard = (item: any, index: number) => {
    const isSelected = isItemSelected(item);

    const baseCardClasses = PICKER_ITEM_CARD_BASE;
    const selectedCardClasses = PICKER_ITEM_CARD_SELECTED;
    const defaultCardClasses = PICKER_ITEM_CARD_DEFAULT;

    const motionProps = {
      layout: true,
      variants: cardVariants,
      initial: 'hidden',
      animate: 'visible',
      exit: 'exit',
      custom: index,
      transition: { layout: { duration: 0.24, ease: 'easeOut' } },
    } as const;

    const highlightQuery = searchQuery.trim();

    if (!effectiveSchema) {
      // Fallback rendering with sourceColumnRoles support (resolve translation arrays and API localized fields)
      const flat = resolveSourcePickerFlatDisplay(item, effectiveSourceColumnRoles);

      return (
        <motion.div key={item.id || index} {...motionProps}>
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleSelection(item);
            }}
            className={cn(
              baseCardClasses,
              isSelected ? selectedCardClasses : defaultCardClasses
            )}
          >
            {renderFlatPickerCardBody(item, index, flat, highlightQuery, isSelected)}
          </div>
        </motion.div>
      );
    }

    // Extract data using schema roles (resolve translation arrays so .trim() and render are safe)
    const lang = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const dLang = getDefaultLanguage();
    const rawTitle = resolvePickerItemRawTitleChain(effectiveSchema, item, `Item ${index + 1}`);
    const rawAvatarField = getSingleValueByRole(effectiveSchema, item, 'avatar', item.name) || item.name || '?';
    const rawAvatarSrc =
      getSingleValueByRole(effectiveSchema, item, 'avatar') ||
      getSingleValueByRole(effectiveSchema, item, 'image') ||
      item.avatarUrl ||
      item.avatar ||
      item.image ||
      item.photo ||
      item.profileImage ||
      item.profilePicture;
    const rawCardTitle = resolveDisplayLabel(rawTitle, lang, dLang);
    const subtitle = resolvePickerUnlabeledRoleLine(effectiveSchema, item, 'subtitle');
    const descriptionLine = resolvePickerUnlabeledRoleLine(effectiveSchema, item, 'description');
    const rawMetaLine = joinPickerMetaParts(subtitle, descriptionLine);
    const avatarField = resolveDisplayLabel(rawAvatarField, lang, dLang);
    const avatarSrcRaw =
      typeof rawAvatarSrc === 'string' ? rawAvatarSrc : resolveDisplayLabel(rawAvatarSrc, lang, dLang);
    const avatarPhoto = resolvePickerAvatarPhoto(item, avatarSrcRaw || undefined);

    // Extract color for avatar/icon styling
    let itemColor: string | undefined;
    const statusValue = getSingleValueByRole(effectiveSchema, item, 'status') ?? item.status;
    if (statusValue) {
      const statusField = effectiveSchema?.fields?.find(field => field.role === 'status');
      const statusOptions = statusField?.options;
      if (statusOptions) {
        const statusMeta = getBadgeMetadata(statusValue, statusOptions as BadgeOption[]);
        itemColor = statusMeta.color;
      }
    }
    // Also check if color comes from role="color" field
    if (!itemColor) {
      const colorValue = getSingleValueByRole(effectiveSchema, item, 'color') || item.color;
      if (colorValue) {
        itemColor = colorValue;
      }
    }
    const resolvedColorId = typeof itemColor === 'string' ? itemColor.toLowerCase() : undefined;
    const avatarColorClasses = getAvatarColorClasses(resolvedColorId);
    const itemIconRaw = getSingleValueByRole(effectiveSchema, item, 'icon') || item.icon;
    const itemIcon =
      typeof itemIconRaw === 'string' && itemIconRaw.trim() ? itemIconRaw.trim() : '';
    
    // Get badge fields
    const badgeFields = getFieldsByRole(effectiveSchema, 'badge');
    const allOptions = new Map<string, NormalizedOption>();
    let combinedBadgeField: any = null;

    badgeFields.forEach(field => {
      const value = item[field.name];
      const normalizedValue = normalizeOptionArray(value);
      if (field.options && Array.isArray(field.options)) {
        normalizeOptionArray(field.options).forEach((opt) => {
          if (!allOptions.has(opt.id)) {
            allOptions.set(opt.id, opt);
          }
        });
      }
      if (!combinedBadgeField && field) {
        combinedBadgeField = { ...field, options: Array.from(allOptions.values()) };
      }
    });

    if (combinedBadgeField && allOptions.size > 0) {
      combinedBadgeField.options = Array.from(allOptions.values());
    }

    // Find status field options
    const statusFieldDef = effectiveSchema?.fields?.find(f => f.role === 'status' || f.name === 'status');
    const ratingFieldDef = effectiveSchema?.fields?.find(f => f.role === 'rating');
    const {
      title,
      metaLine,
      code: codeField,
    } = resolvePickerCardCodeDisplay(
      rawCardTitle,
      rawMetaLine,
      resolvePickerItemCode(item, effectiveSchema, effectiveSourceColumnRoles),
    );
    const hasAvatarOrImageField = effectiveSchema?.fields?.some(f => f.role === 'avatar' || f.role === 'image') || false;
    const showPickerAvatar =
      hasAvatarOrImageField || Boolean(avatarPhoto.src || avatarPhoto.username);
    // Use getSingleValueByRole like AccordionFormSection does for status
    const statusFieldValue = getSingleValueByRole(effectiveSchema, item, 'status') || item.status || null;
    const ratingFieldValue = ratingFieldDef ? getFieldValue(ratingFieldDef, item) : null;
    
    // Ensure status field has options from statusGroup if available (same approach as TableWrapper)
    const hasStatusGroup = Array.isArray(effectiveSchema?.statusGroup) && effectiveSchema.statusGroup.length > 0;
    const statusFieldWithOptions = statusFieldDef 
      ? { 
          ...statusFieldDef, 
          options: statusFieldDef.options || (hasStatusGroup ? effectiveSchema.statusGroup : undefined)
        }
      : hasStatusGroup
        ? { id: 'status', name: 'status', role: 'status', options: effectiveSchema.statusGroup }
        : null;
    
    // Get status options for badge config
    const statusOptions = statusFieldWithOptions?.options;
    const hasStatusField = Boolean(statusFieldDef || hasStatusGroup);
    
    // Normalize status value to extract color/icon from enriched data (like DynamicCardRenderer)
    const normalizedStatusOption = statusFieldValue ? normalizeOptionArray(statusFieldValue)[0] : null;
    const statusBadgeConfig = hasStatusField && statusFieldValue && statusOptions 
      ? (() => {
          const config = getBadgeConfig(statusFieldValue, statusOptions);
          return {
            ...config,
            // Use normalized option's color/icon first (from enriched API data), fallback to config
            color: normalizedStatusOption?.color || config.color,
            icon: normalizedStatusOption?.icon || config.icon,
          };
        })()
      : null;
    
    // Entity Type / Category badges (system parameter groups)
    const entityTypeMeta = resolveSystemGroupBadgeMetadata(effectiveSchema, item, 'entityType');
    const entityCategoryMeta = resolveSystemGroupBadgeMetadata(effectiveSchema, item, 'entityCategory');
    const entityTypeBadgeConfig = entityTypeMeta
      ? {
          label: entityTypeMeta.label,
          color: entityTypeMeta.color,
          icon: entityTypeMeta.icon,
          value: entityTypeMeta.value,
        }
      : null;
    const entityCategoryBadgeConfig = entityCategoryMeta
      ? {
          label: entityCategoryMeta.label,
          color: entityCategoryMeta.color,
          icon: entityCategoryMeta.icon,
          value: entityCategoryMeta.value,
        }
      : null;
    
    const ratingFieldNode = ratingFieldDef
      ? formatFieldValue(ratingFieldDef, ratingFieldValue, item, true, undefined, effectiveSchema)
      : null;

    return (
      <motion.div key={item.id || index} {...motionProps}>
        <div
          onClick={() => toggleSelection(item)}
          className={cn(
            baseCardClasses,
            isSelected ? selectedCardClasses : defaultCardClasses
          )}
        >
          <div className={PICKER_CARD_ROW_CLASSES}>
            {showPickerAvatar ? (
              <Avatar
                src={avatarPhoto.src}
                username={avatarPhoto.username}
                alt={title || avatarField}
                fallback={renderPickerAvatarFallback(effectiveSchema)}
                size="sm"
                variant="primary"
                className={cn(
                  "border shrink-0 self-center transition-colors",
                  avatarColorClasses.bg,
                  avatarColorClasses.text,
                  avatarColorClasses.border,
                  isSelected
                    ? "ring-1 ring-violet-300/80"
                    : ""
                )}
              />
            ) : itemIcon ? (
              <IconBox
                name={itemIcon}
                color={resolveIconBoxColor(resolvedColorId)}
                variant="flat"
                size="sm"
                className="!h-8 !min-h-8 !w-8 !min-w-8 shrink-0 self-center"
              />
            ) : null}

            <div className={PICKER_CARD_BODY_CLASSES}>
              <div className={PICKER_CARD_TITLE_ROW_CLASSES}>
                <h4
                  className={cn(
                    PICKER_TITLE_TEXT_CLASSES,
                    'min-w-0 flex-1',
                    isSelected
                      ? "text-slate-900 dark:text-slate-50"
                      : "text-slate-900 dark:text-slate-100 group-hover:text-slate-700 dark:group-hover:text-slate-200"
                  )}
                  title={title}
                >
                  {renderHighlightedText(title, highlightQuery)}
                </h4>
                {statusBadgeConfig
                  ? renderSoftPickerBadge({
                      label: statusBadgeConfig.label,
                      color: statusBadgeConfig.color,
                      icon: statusBadgeConfig.icon,
                      iconOnly: true,
                      toneKey: `status-${item.id ?? index}-${statusBadgeConfig.label}`,
                    })
                  : null}
              </div>
              {(codeField || ratingFieldNode || entityTypeBadgeConfig || entityCategoryBadgeConfig) ? (
                <div className={PICKER_CARD_META_ROW_CLASSES}>
                  {codeField ? (
                    <span className={PICKER_CARD_CODE_WRAP_CLASSES}>
                      <CodeBadge code={codeField} highlightQuery={highlightQuery} showCopy={false} />
                    </span>
                  ) : null}
                  {(ratingFieldNode || entityTypeBadgeConfig || entityCategoryBadgeConfig) ? (
                    <div className={PICKER_CARD_BADGES_ROW_CLASSES}>
                      {ratingFieldNode && <div className="flex items-center gap-1">{ratingFieldNode}</div>}
                      {entityCategoryBadgeConfig
                        ? renderSoftPickerBadge({
                            label: entityCategoryBadgeConfig.label,
                            color: entityCategoryBadgeConfig.color,
                            icon: entityCategoryBadgeConfig.icon,
                            toneKey: `entityCategory-${item.id ?? index}-${entityCategoryBadgeConfig.label}`,
                          })
                        : null}
                      {entityTypeBadgeConfig
                        ? renderSoftPickerBadge({
                            label: entityTypeBadgeConfig.label,
                            color: entityTypeBadgeConfig.color,
                            icon: entityTypeBadgeConfig.icon,
                            toneKey: `entityType-${item.id ?? index}-${entityTypeBadgeConfig.label}`,
                          })
                        : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {metaLine ? (
                <p className={PICKER_META_TEXT_CLASSES} title={metaLine}>
                  {renderHighlightedText(metaLine, highlightQuery)}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  const language = useLanguageStore((s) => s.getLanguage()) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(language);
  const rawSchemaName = schema?.plural_name || schema?.singular_name || schemaId;
  const schemaName = effectiveSchema
    ? getSchemaTranslatedPluralName(effectiveSchema, language, rawSchemaName)
    : rawSchemaName;
  const schemaSingularName = effectiveSchema
    ? getSchemaTranslatedSingularName(
        effectiveSchema,
        language,
        effectiveSchema.singular_name || schema?.singular_name || schemaId,
      )
    : String(schema?.singular_name || schemaId || '');
  const addButtonLabel = `${getT(TRANSLATION_KEYS.BUTTON_ADD, language, defaultLang)} ${schemaSingularName}`.trim();
  const resolvedTitle =
    !title
      ? getT(TRANSLATION_KEYS.TITLE_PICKER_SELECT, language, defaultLang).replace('{0}', schemaName ?? '')
      : typeof title === 'string'
        ? title
        : resolveFromTranslationsArray(title, language, defaultLang);
  const pickerHeaderIconName =
    (typeof effectiveSchema?.icon === 'string' && effectiveSchema.icon.trim()) ||
    (typeof schema?.icon === 'string' && schema.icon.trim()) ||
    PICKER_HEADER_DEFAULT_ICON;

  const effectiveConfirmButtonText = confirmButtonText ?? getT(TRANSLATION_KEYS.BUTTON_APPLY, language, defaultLang);
  const applyingLabel = getT(TRANSLATION_KEYS.LABEL_APPLYING, language, defaultLang);

  /** Flat list source for the non-hierarchical picker body (filtered or seed fallback). */
  const pickerListItems = useMemo(
    () => (filteredItems.length > 0 ? filteredItems : seedItems),
    [filteredItems, seedItems],
  );

  /**
   * Group by category like Select. Hierarchical trees keep their own expand UI —
   * category accordions only apply to the flat grid/list body.
   */
  const groupedPickerItems = useMemo(() => {
    if (!enableGrouping || showHierarchyTree) {
      return { groups: {} as Record<string, any[]>, ungrouped: pickerListItems, hasGroups: false };
    }

    const groups: Record<string, any[]> = {};
    const ungrouped: any[] = [];

    pickerListItems.forEach((item) => {
      const category = resolvePickerItemCategory(item, language, defaultLang);
      if (category) {
        if (!groups[category]) groups[category] = [];
        groups[category].push(item);
      } else {
        ungrouped.push(item);
      }
    });

    const sortedGroupEntries = Object.entries(groups).sort(([a], [b]) =>
      a.localeCompare(b, language),
    );
    const sortedGroups: Record<string, any[]> = {};
    sortedGroupEntries.forEach(([category, categoryItems]) => {
      sortedGroups[category] = [...categoryItems].sort((a, b) => {
        const labelA = resolvePickerItemDisplayLabel(a).toLowerCase();
        const labelB = resolvePickerItemDisplayLabel(b).toLowerCase();
        return labelA.localeCompare(labelB, language);
      });
    });

    return {
      groups: sortedGroups,
      ungrouped,
      hasGroups: Object.keys(sortedGroups).length > 0,
    };
  }, [enableGrouping, showHierarchyTree, pickerListItems, language, defaultLang]);

  const [openCategoryGroups, setOpenCategoryGroups] = useState<string[]>([]);
  const categoryAccordionSyncKey = useMemo(() => {
    if (!groupedPickerItems.hasGroups) return '';
    return [
      isOpen ? '1' : '0',
      searchQuery.trim(),
      groupingDefaultState,
      Object.keys(groupedPickerItems.groups).join('\0'),
    ].join('|');
  }, [groupedPickerItems, searchQuery, groupingDefaultState, isOpen]);

  useEffect(() => {
    if (!isOpen || !groupedPickerItems.hasGroups) {
      if (!groupedPickerItems.hasGroups) {
        setOpenCategoryGroups([]);
      }
      return;
    }
    const groupKeys = Object.keys(groupedPickerItems.groups);

    // While searching, always expand groups so matches stay visible.
    if (searchQuery.trim()) {
      setOpenCategoryGroups(groupKeys);
      return;
    }

    if (groupingDefaultState === 'collapsed') {
      setOpenCategoryGroups([]);
      return;
    }

    // Default: expand all category groups.
    setOpenCategoryGroups(groupKeys);
    // Sync when picker opens / group membership / search / default state changes.
     
  }, [categoryAccordionSyncKey]);

  const showCategoryHierarchyView =
    Boolean(showCategoryAsHierarchy) &&
    !showHierarchyTree &&
    groupedPickerItems.hasGroups;

  const handleCategoryHierarchyExpandAll = useCallback(() => {
    setOpenCategoryGroups(Object.keys(groupedPickerItems.groups));
  }, [groupedPickerItems.groups]);

  const handleCategoryHierarchyCollapseAll = useCallback(() => {
    setOpenCategoryGroups([]);
  }, []);

  const toggleCategoryHierarchyGroup = useCallback((category: string) => {
    setOpenCategoryGroups((prev) =>
      prev.includes(category)
        ? prev.filter((key) => key !== category)
        : [...prev, category],
    );
  }, []);

  // Hierarchy helpers (used when schema.allowHierarchicalParent is true)
  const { roots: hierarchyRoots, nodeMap: hierarchyNodeMap } = useMemo(() => {
    if (!showHierarchyTree) {
      return { roots: [] as HierarchyNode[], nodeMap: new Map<string, HierarchyNode>() };
    }
    const hasDisplayLabel = (entity: unknown) =>
      pickerEntityHasDisplayLabel(entity, loadedSchema);
    const pruneDisplayable = (nodes: HierarchyNode[]): HierarchyNode[] => {
      const walk = (node: HierarchyNode): HierarchyNode | null => {
        if (!hasDisplayLabel(node.entity)) return null;
        const children = (node.children || [])
          .map(walk)
          .filter((child): child is HierarchyNode => child != null);
        return { ...node, children };
      };
      return nodes.map(walk).filter((node): node is HierarchyNode => node != null);
    };

    if (useLazyHierarchyInPicker) {
      const roots = pruneDisplayable(lazyHierarchy.roots);
      const nodeMap = new Map<string, HierarchyNode>();
      const stack = [...roots];
      while (stack.length) {
        const node = stack.pop()!;
        nodeMap.set(node.id, node);
        stack.push(...(node.children || []));
      }
      // Keep original map entries for lazy expand lookups, but prefer pruned tree for render.
      for (const [id, node] of lazyHierarchy.nodeMap) {
        if (!nodeMap.has(id) && hasDisplayLabel(node.entity)) {
          nodeMap.set(id, node);
        }
      }
      return { roots, nodeMap };
    }
    const built = buildHierarchyTree(
      (filteredItems || []).filter((item) => hasDisplayLabel(item)),
    );
    return {
      roots: pruneDisplayable(built.roots),
      nodeMap: built.nodeMap,
    };
  }, [
    showHierarchyTree,
    useLazyHierarchyInPicker,
    lazyHierarchy.roots,
    lazyHierarchy.nodeMap,
    filteredItems,
    loadedSchema,
  ]);

  const hierarchyLeafGate = useCallback((item: any) => {
    if (!mustSelectLeaves || !showHierarchyTree) return false;
    const id = getPickerItemId(item);
    if (!id) return false;
    const node = hierarchyNodeMap.get(id);
    if (useLazyHierarchyInPicker) {
      return lazyHierarchy.nodeHasChildren(id, node);
    }
    return Boolean(node && node.children.length > 0);
  }, [
    mustSelectLeaves,
    showHierarchyTree,
    hierarchyNodeMap,
    useLazyHierarchyInPicker,
    lazyHierarchy,
  ]);
  const hierarchyLeafGateRef = useLatestRef(hierarchyLeafGate);

  const hierarchyExpandedIds = useLazyHierarchyInPicker
    ? lazyHierarchy.expandedIds
    : expandedIds;

  const orphanSeedHierarchyNodes = useMemo((): HierarchyNode[] => {
    if (!useLazyHierarchyInPicker || seedItems.length === 0) {
      return [];
    }
    const reachable = new Set<string>();
    const visit = (nodes: HierarchyNode[]) => {
      for (const node of nodes) {
        reachable.add(node.id);
        if (node.children.length > 0) {
          visit(node.children);
        }
      }
    };
    visit(hierarchyRoots);

    return seedItems
      .map((item) => {
        const id = getPickerItemId(item);
        if (!id || reachable.has(id)) {
          return null;
        }
        const node: HierarchyNode = {
          id,
          entity: item,
          parentId: getParentIdFromEntity(item),
          children: [],
        };
        return node;
      })
      .filter((node): node is HierarchyNode => node != null);
  }, [useLazyHierarchyInPicker, seedItems, hierarchyRoots]);

  const handleLazyHierarchyToggle = useCallback(
    async (node: HierarchyNode) => {
      const id = node.id;
      if (lazyHierarchy.expandedIds.has(id)) {
        lazyHierarchy.collapseSubtree(id);
        return;
      }
      if (!lazyHierarchy.isParentLoaded(id)) {
        await lazyHierarchy.loadChildren(id);
      }
      lazyHierarchy.setExpandedIds((prev) => new Set(prev).add(id));
    },
    [lazyHierarchy],
  );

  const handleLazySubtreeToggle = useCallback(
    (node: HierarchyNode) => {
      if (lazyHierarchy.isSubtreeDeepExpanded(node.id)) {
        lazyHierarchy.collapseSubtree(node.id);
        return;
      }
      void lazyHierarchy.expandSubtree(node.id);
    },
    [lazyHierarchy],
  );

  const handleHierarchyToggle = useCallback((id: string) => {
    if (useLazyHierarchyInPicker) {
      const node = hierarchyNodeMap.get(id);
      if (node) void handleLazyHierarchyToggle(node);
      return;
    }
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, [useLazyHierarchyInPicker, hierarchyNodeMap, handleLazyHierarchyToggle]);

  const handleHierarchyExpandAll = useCallback(async () => {
    if (useLazyHierarchyInPicker) {
      await lazyHierarchy.loadForest();
      if (seedItems.length) {
        await lazyLoadSelectionContext(seedItems);
      }
      return;
    }
    const allIds = new Set<string>();
    hierarchyNodeMap.forEach((node) => {
      if (node.children.length > 0) {
        allIds.add(node.id);
      }
    });
    setExpandedIds(allIds);
  }, [useLazyHierarchyInPicker, lazyHierarchy, seedItems, lazyLoadSelectionContext, hierarchyNodeMap]);

  const handleHierarchyCollapseAll = useCallback(() => {
    if (useLazyHierarchyInPicker) {
      lazyHierarchy.collapseAll();
      return;
    }
    setExpandedIds(new Set());
  }, [useLazyHierarchyInPicker, lazyHierarchy]);

  // Auto-expand ancestors of matches when searching (client-side tree only)
  useEffect(() => {
    if (!showHierarchyTree || useLazyHierarchyInPicker) return;
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return;

    const matches = new Set<string>();
    hierarchyNodeMap.forEach((node) => {
      const data = node.entity;
      const candidateFields: any[] = [];
      if (effectiveSchema) {
        candidateFields.push(
          getValueByRole(effectiveSchema, data, 'title'),
          getConcatenatedValueByRole(effectiveSchema, data, 'subtitle', ' | '),
          getValueByRole(effectiveSchema, data, 'description'),
          resolvePickerItemCode(data, effectiveSchema, effectiveSourceColumnRoles)
        );
      } else if (effectiveSourceColumnRoles) {
        candidateFields.push(
          getValueByRoleFromSourceColumns(data, 'title', effectiveSourceColumnRoles),
          getValueByRoleFromSourceColumns(data, 'subtitle', effectiveSourceColumnRoles),
          getValueByRoleFromSourceColumns(data, 'description', effectiveSourceColumnRoles),
          getValueByRoleFromSourceColumns(data, 'code', effectiveSourceColumnRoles),
          data.code
        );
      }
      candidateFields.push(data.label, data.name, data.title, data.singular_name, data.email, data.description, data.code);

      if (
        candidateFields.some(
          (val) => typeof val === 'string' && val.toLowerCase().includes(normalized)
        )
      ) {
        matches.add(node.id);
      }
    });

    if (matches.size > 0) {
      const nextExpanded = new Set<string>();
      matches.forEach((id) => {
        const ancestors = getAncestorIds(hierarchyNodeMap, id);
        ancestors.forEach((ancestorId) => nextExpanded.add(ancestorId));
      });
      setExpandedIds((prev) => {
        let changed = false;
        const merged = new Set(prev);
        nextExpanded.forEach((id) => {
          if (!merged.has(id)) {
            merged.add(id);
            changed = true;
          }
        });
        return changed ? merged : prev;
      });
    }
  }, [showHierarchyTree, searchQuery, hierarchyNodeMap, effectiveSchema, effectiveSourceColumnRoles, useLazyHierarchyInPicker]);

  // When search is cleared in hierarchical mode, collapse all (non-lazy only)
  useEffect(() => {
    if (!showHierarchyTree || useLazyHierarchyInPicker) return;
    if (!searchQuery.trim()) {
      setExpandedIds((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [showHierarchyTree, searchQuery, useLazyHierarchyInPicker]);

  const renderHierarchyExpandControls = (
    node: HierarchyNode,
    className?: string,
  ) => {
    const isExpanded = hierarchyExpandedIds.has(node.id);
    const hasChildren = useLazyHierarchyInPicker
      ? lazyHierarchy.nodeHasChildren(node.id, node)
      : node.children.length > 0;

    if (useLazyHierarchyInPicker) {
      return (
        <HierarchyExpandButtons
          isExpanded={isExpanded}
          hasChildren={hasChildren}
          rtl={rtl}
          isLoadingLevel={lazyHierarchy.isParentLoading(node.id)}
          isLoadingSubtree={lazyHierarchy.isSubtreeLoading(node.id)}
          isSubtreeExpanded={lazyHierarchy.isSubtreeDeepExpanded(node.id)}
          showDeepExpand
          className={className}
          onToggleLevel={() => {
            void handleLazyHierarchyToggle(node);
          }}
          onToggleSubtree={() => {
            handleLazySubtreeToggle(node);
          }}
        />
      );
    }

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleHierarchyToggle(node.id);
        }}
        className={cn(
          'h-6 w-6 flex items-center justify-center rounded-md border text-slate-500 dark:text-slate-400 shrink-0',
          'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60',
          !hasChildren && 'opacity-60 cursor-default',
          className,
        )}
        disabled={!hasChildren}
      >
        {hasChildren ? (
          isExpanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : rtl ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )
        ) : (
          <span className="h-1 w-1 rounded-full bg-slate-400" />
        )}
      </button>
    );
  };

  const renderHierarchyNode = (node: HierarchyNode, index: number) => {
    const item = node.entity;
    const isSelected = isItemSelected(item);
    const highlightQuery = searchQuery.trim();

    const baseCardClasses = PICKER_ITEM_CARD_BASE;
    const selectedCardClasses = PICKER_ITEM_CARD_SELECTED;
    const defaultCardClasses = PICKER_ITEM_CARD_DEFAULT;

    const motionProps = {
      layout: true,
      variants: cardVariants,
      initial: 'hidden',
      animate: 'visible',
      exit: 'exit',
      custom: index,
      transition: { layout: { duration: 0.24, ease: 'easeOut' } },
    } as const;

    const hasChildren = useLazyHierarchyInPicker
      ? lazyHierarchy.nodeHasChildren(node.id, node)
      : node.children.length > 0;
    const isExpanded = hierarchyExpandedIds.has(node.id);

    const hierarchyChildren = (
      <AnimatePresence initial={false}>
        {isExpanded && node.children.length > 0 && (
          <motion.div
            key={`${node.id}-children`}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="mt-2 ps-3 sm:ps-5 md:ps-6 border-s border-dashed border-slate-200 dark:border-slate-700"
          >
            <div className="space-y-1">
              {node.children.map((child, idx) =>
                renderHierarchyNode(child, index + idx + 1),
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );

    if (!effectiveSchema) {
      // Source-driven pickers (entity type / category) have no schema card, but
      // children must still render when the row is expanded.
      const flat = resolveSourcePickerFlatDisplay(item, effectiveSourceColumnRoles);
      const hierarchyToggle = renderHierarchyExpandControls(node, 'mt-0');

      return (
        <div key={item.id || index} className="mb-2">
          <motion.div {...motionProps}>
            <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (mustSelectLeaves && hasChildren) {
                handleHierarchyToggle(node.id);
                return;
              }
              toggleSelection(item);
            }}
            className={cn(
              baseCardClasses,
              mustSelectLeaves && hasChildren && 'cursor-default',
              isSelected ? selectedCardClasses : defaultCardClasses,
            )}
            >
              {renderFlatPickerCardBody(item, index, flat, highlightQuery, isSelected, hierarchyToggle, {
                descriptionAsInfoTooltip: true,
              })}
            </div>
          </motion.div>
          {hierarchyChildren}
        </div>
      );
    }

    // Schema-aware rendering (resolve translation arrays for safe .trim() and render)
    const langNode = useLanguageStore.getState?.()?.getLanguage?.() ?? getDefaultLanguage();
    const dLangNode = getDefaultLanguage();
    const rawTitleNode = resolvePickerItemRawTitleChain(effectiveSchema, item, `Item ${index + 1}`);
    const rawAvatarNode = getSingleValueByRole(effectiveSchema, item, 'avatar', item.name) || item.name || '?';
    const rawAvatarNodeSrc =
      getSingleValueByRole(effectiveSchema, item, 'avatar') ||
      getSingleValueByRole(effectiveSchema, item, 'image') ||
      item.avatarUrl ||
      item.avatar ||
      item.image ||
      item.photo ||
      item.profileImage ||
      item.profilePicture;
    const rawCardTitle = resolveDisplayLabel(rawTitleNode, langNode, dLangNode);
    const subtitle = resolvePickerUnlabeledRoleLine(effectiveSchema, item, 'subtitle');
    const descriptionText = resolvePickerUnlabeledRoleLine(effectiveSchema, item, 'description');
    const rawMetaLine = joinPickerMetaParts(subtitle);
    const avatarField = resolveDisplayLabel(rawAvatarNode, langNode, dLangNode);
    const avatarSrcRaw =
      typeof rawAvatarNodeSrc === 'string'
        ? rawAvatarNodeSrc
        : resolveDisplayLabel(rawAvatarNodeSrc, langNode, dLangNode);
    const avatarPhoto = resolvePickerAvatarPhoto(item, avatarSrcRaw || undefined);

    // Extract color for avatar styling
    let itemColor: string | undefined;
    const statusValue = getSingleValueByRole(effectiveSchema, item, 'status') ?? item.status;
    if (statusValue) {
      const statusField = effectiveSchema?.fields?.find(field => field.role === 'status');
      const statusOptions = statusField?.options;
      if (statusOptions) {
        const statusMeta = getBadgeMetadata(statusValue, statusOptions as BadgeOption[]);
        itemColor = statusMeta.color;
      }
    }
    // Also check if color comes from role="color" field
    if (!itemColor) {
      const colorValue = getSingleValueByRole(effectiveSchema, item, 'color') || item.color;
      if (colorValue) {
        itemColor = colorValue;
      }
    }
    const resolvedColorId = typeof itemColor === 'string' ? itemColor.toLowerCase() : undefined;
    const avatarColorClasses = getAvatarColorClasses(resolvedColorId);
    const itemIconRaw = getSingleValueByRole(effectiveSchema, item, 'icon') || item.icon;
    const itemIcon =
      typeof itemIconRaw === 'string' && itemIconRaw.trim() ? itemIconRaw.trim() : '';

    const {
      title,
      metaLine,
      code: codeField,
    } = resolvePickerCardCodeDisplay(
      rawCardTitle,
      rawMetaLine,
      resolvePickerItemCode(item, effectiveSchema, effectiveSourceColumnRoles),
    );
    const hasAvatarOrImageField = effectiveSchema?.fields?.some(f => f.role === 'avatar' || f.role === 'image') || false;
    const showPickerAvatar =
      hasAvatarOrImageField || Boolean(avatarPhoto.src || avatarPhoto.username);
    
    // Extract status / entity type / category for badges
    const statusFieldDef = effectiveSchema?.fields?.find(f => f.role === 'status' || f.name === 'status');
    // Use getSingleValueByRole like AccordionFormSection does for status
    const statusFieldValue = getSingleValueByRole(effectiveSchema, item, 'status') || item.status || null;
    
    // Status badge config
    const hasStatusGroup = Array.isArray(effectiveSchema?.statusGroup) && effectiveSchema.statusGroup.length > 0;
    const statusFieldWithOptions = statusFieldDef 
      ? { 
          ...statusFieldDef, 
          options: statusFieldDef.options || (hasStatusGroup ? effectiveSchema.statusGroup : undefined)
        }
      : hasStatusGroup
        ? { id: 'status', name: 'status', role: 'status', options: effectiveSchema.statusGroup }
        : null;
    const statusOptions = statusFieldWithOptions?.options;
    const hasStatusField = Boolean(statusFieldDef || hasStatusGroup);
    
    // Normalize status value to extract color/icon from enriched data (like DynamicCardRenderer)
    const normalizedStatusOption = statusFieldValue ? normalizeOptionArray(statusFieldValue)[0] : null;
    const statusBadgeConfig = hasStatusField && statusFieldValue && statusOptions 
      ? (() => {
          const config = getBadgeConfig(statusFieldValue, statusOptions);
          return {
            ...config,
            // Use normalized option's color/icon first (from enriched API data), fallback to config
            color: normalizedStatusOption?.color || config.color,
            icon: normalizedStatusOption?.icon || config.icon,
          };
        })()
      : null;
    
    // Entity Type / Category badges (system parameter groups)
    const entityTypeMeta = resolveSystemGroupBadgeMetadata(effectiveSchema, item, 'entityType');
    const entityCategoryMeta = resolveSystemGroupBadgeMetadata(effectiveSchema, item, 'entityCategory');
    const entityTypeBadgeConfig = entityTypeMeta
      ? {
          label: entityTypeMeta.label,
          color: entityTypeMeta.color,
          icon: entityTypeMeta.icon,
          value: entityTypeMeta.value,
        }
      : null;
    const entityCategoryBadgeConfig = entityCategoryMeta
      ? {
          label: entityCategoryMeta.label,
          color: entityCategoryMeta.color,
          icon: entityCategoryMeta.icon,
          value: entityCategoryMeta.value,
        }
      : null;

    return (
      <div key={item.id || index} className="mb-2 space-y-1">
        <motion.div {...motionProps}>
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (mustSelectLeaves && hasChildren) {
                handleHierarchyToggle(node.id);
                return;
              }
              toggleSelection(item);
            }}
            className={cn(
              baseCardClasses,
              mustSelectLeaves && hasChildren && 'cursor-default',
              isSelected ? selectedCardClasses : defaultCardClasses,
            )}
          >
            <div className={PICKER_CARD_ROW_CLASSES}>
              {renderHierarchyExpandControls(node, 'self-center')}
              {showPickerAvatar ? (
                <Avatar
                  src={avatarPhoto.src}
                  username={avatarPhoto.username}
                  alt={title || avatarField}
                  fallback={renderPickerAvatarFallback(effectiveSchema)}
                  size="sm"
                  variant="primary"
                  className={cn(
                    'border shrink-0 self-center transition-colors',
                    avatarColorClasses.bg,
                    avatarColorClasses.text,
                    avatarColorClasses.border,
                    isSelected ? 'ring-1 ring-violet-300/80' : ''
                  )}
                />
              ) : itemIcon ? (
                <IconBox
                  name={itemIcon}
                  color={resolveIconBoxColor(resolvedColorId)}
                  variant="flat"
                  size="sm"
                  className="!h-8 !min-h-8 !w-8 !min-w-8 shrink-0 self-center"
                />
              ) : null}

              <div className={PICKER_CARD_BODY_CLASSES}>
                <div className={PICKER_CARD_TITLE_ROW_CLASSES}>
                  <h4
                    className={cn(
                      PICKER_TITLE_TEXT_CLASSES,
                      'min-w-0 flex-1',
                      isSelected
                        ? 'text-slate-900 dark:text-slate-50'
                        : 'text-slate-900 dark:text-slate-100 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                    )}
                    title={title}
                  >
                    {renderHighlightedText(title, highlightQuery)}
                  </h4>
                  {statusBadgeConfig
                    ? renderSoftPickerBadge({
                        label: statusBadgeConfig.label,
                        color: statusBadgeConfig.color,
                        icon: statusBadgeConfig.icon,
                        iconOnly: true,
                        toneKey: `hierarchy-status-${item.id ?? index}-${statusBadgeConfig.label}`,
                      })
                    : null}
                  {renderDescriptionInfoTooltip(descriptionText)}
                </div>
                {(codeField || entityTypeBadgeConfig || entityCategoryBadgeConfig) ? (
                  <div className={PICKER_CARD_META_ROW_CLASSES}>
                    {codeField ? (
                      <span className={PICKER_CARD_CODE_WRAP_CLASSES}>
                        <CodeBadge code={codeField} highlightQuery={highlightQuery} showCopy={false} />
                      </span>
                    ) : null}
                    {(entityTypeBadgeConfig || entityCategoryBadgeConfig) ? (
                      <div className={PICKER_CARD_BADGES_ROW_CLASSES}>
                        {entityCategoryBadgeConfig
                          ? renderSoftPickerBadge({
                              label: entityCategoryBadgeConfig.label,
                              color: entityCategoryBadgeConfig.color,
                              icon: entityCategoryBadgeConfig.icon,
                              toneKey: `hierarchy-entityCategory-${item.id ?? index}-${entityCategoryBadgeConfig.label}`,
                            })
                          : null}
                        {entityTypeBadgeConfig
                          ? renderSoftPickerBadge({
                              label: entityTypeBadgeConfig.label,
                              color: entityTypeBadgeConfig.color,
                              icon: entityTypeBadgeConfig.icon,
                              toneKey: `hierarchy-entityType-${item.id ?? index}-${entityTypeBadgeConfig.label}`,
                            })
                          : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {metaLine ? (
                  <p className={PICKER_META_TRUNCATE_TEXT_CLASSES} title={metaLine}>
                    {renderHighlightedText(metaLine, highlightQuery)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </motion.div>

        {hierarchyChildren}
      </div>
    );
  };

  const renderCategoryAsHierarchyGroups = () => {
    const highlightQuery = searchQuery.trim();

    return (
      <div className="space-y-2">
        {groupedPickerItems.ungrouped.length > 0 ? (
          <div className="grid grid-cols-1 gap-1.5">
            <AnimatePresence mode="sync">
              {groupedPickerItems.ungrouped.map((item, index) =>
                renderItemCard(item, index),
              )}
            </AnimatePresence>
          </div>
        ) : null}
        {Object.entries(groupedPickerItems.groups).map(
          ([category, categoryItems], groupIndex) => {
            let itemOffset = groupedPickerItems.ungrouped.length;
            for (let i = 0; i < groupIndex; i += 1) {
              const priorKey = Object.keys(groupedPickerItems.groups)[i];
              itemOffset += groupedPickerItems.groups[priorKey]?.length ?? 0;
            }
            const isExpanded = openCategoryGroups.includes(category);
            const { icon: categoryIcon, color: categoryColor } =
              resolveCategoryGroupVisuals(categoryItems);
            const categoryColorId =
              typeof categoryColor === 'string' ? categoryColor.toLowerCase() : undefined;

            return (
              <div key={category} className="min-w-0">
                <button
                  type="button"
                  onClick={() => toggleCategoryHierarchyGroup(category)}
                  className={cn(
                    'group flex w-full items-center gap-2 rounded-2xl border px-3 py-2.5 text-start transition-[border-color,background-color,box-shadow] duration-300',
                    'border-slate-200/80 bg-white shadow-[0_1px_0_rgba(15,23,42,0.04)]',
                    'hover:border-violet-200/80 hover:bg-gradient-to-br hover:from-white hover:via-violet-50/40 hover:to-orange-50/25',
                    'dark:border-white/[0.08] dark:bg-[#1a1a1d] dark:shadow-none dark:hover:border-violet-400/25 dark:hover:from-[#1c1824] dark:hover:via-violet-500/10 dark:hover:to-orange-400/5',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-slate-500 dark:text-slate-400',
                      'border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.04]',
                    )}
                    aria-hidden
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : rtl ? (
                      <ChevronLeft className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                  {categoryIcon ? (
                    <IconBox
                      name={categoryIcon}
                      color={resolveIconBoxColor(categoryColorId)}
                      variant="flat"
                      size="sm"
                      className="shrink-0"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {renderHighlightedText(category, highlightQuery)}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full',
                      'border-slate-200 bg-slate-100 px-1.5 py-0',
                      'font-pitch-mono text-[10px] font-medium tabular-nums leading-none text-slate-600',
                      'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {categoryItems.length}
                  </Badge>
                </button>
                <AnimatePresence initial={false}>
                  {isExpanded ? (
                    <motion.div
                      key={`${category}-children`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.28, ease: [0.25, 0.1, 0.25, 1] }}
                      className={PICKER_CATEGORY_HIERARCHY_CHILD_CLASSES}
                    >
                      <div className="grid grid-cols-1 gap-1.5">
                        <AnimatePresence mode="sync">
                          {categoryItems.map((item, index) =>
                            renderItemCard(item, itemOffset + index),
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          },
        )}
      </div>
    );
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => {
      // Only close if explicitly set to false (not opening)
      if (!open) {
        onClose();
      }
    }}>
      <DialogContent
        // Sit above FormModal when picker opens from an elevated host (inherits host+1 if omitted;
        // force stack 4 so nested FormModal pickers never fall behind).
        elevated
        elevatedStack={4}
        className={cn("relative overflow-hidden max-w-3xl w-full h-full lg:h-auto max-h-dvh lg:max-h-[85vh] flex flex-col fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-none md:rounded-[2rem]", contentClassName)} dir={rtl ? 'rtl' : undefined} onPointerDownOutside={(e) => {
        // Prevent closing on outside click while applying a selection.
        if (isSubmitting) {
          e.preventDefault();
        }
      }} onEscapeKeyDown={(e) => {
        // Prevent closing on escape while applying a selection.
        if (isSubmitting) {
          e.preventDefault();
        }
      }}>
        {isSubmitting && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center rounded-none bg-white/90 p-4 backdrop-blur-sm dark:bg-slate-950/90 md:rounded-[2rem] cursor-wait"
            aria-busy="true"
            aria-live="polite"
            role="status"
          >
            <div className="flex max-w-[min(100%,18rem)] flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <Loader2 className="h-8 w-8 shrink-0 animate-spin text-slate-600 dark:text-slate-300" aria-hidden />
              <span className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
                {applyingLabel}
              </span>
            </div>
          </div>
        )}
        <DialogHeader>
            <div className="flex items-center justify-between gap-2 pe-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className={PICKER_HEADER_ICON_WELL} aria-hidden>
                <IconRenderer iconName={pickerHeaderIconName} className="h-4 w-4 shrink-0" />
              </span>
              <DialogTitle className="min-w-0 truncate">{resolvedTitle}</DialogTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {!showHierarchyTree && !showCategoryHierarchyView && (
                <PopupViewSwitcher
                  value={viewMode}
                  onChange={setViewMode}
                  disabled={isLoading || isSubmitting}
                />
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleRefresh}
                disabled={isLoading || isSchemaLoading || isSubmitting}
                aria-label={getT(TRANSLATION_KEYS.ARIA_REFRESH_ITEMS, language, defaultLang)}
              >
                <RefreshCw className={`h-4 w-4 ${isLoading || isSchemaLoading ? 'animate-spin text-slate-500 dark:text-slate-300' : ''}`} />
              </Button>
              {effectiveCanViewList && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleViewList();
                  }}
                  disabled={isSubmitting}
                  aria-label={getT(TRANSLATION_KEYS.BUTTON_VIEW_LIST, language, defaultLang)}
                  title={getT(TRANSLATION_KEYS.BUTTON_VIEW_LIST, language, defaultLang)}
                >
                  <List className="h-4 w-4" />
                </Button>
              )}
              {(showHierarchyTree || showCategoryHierarchyView) && (
                <ExpandCollapseControls
                  onExpandAll={
                    showCategoryHierarchyView
                      ? handleCategoryHierarchyExpandAll
                      : handleHierarchyExpandAll
                  }
                  onCollapseAll={
                    showCategoryHierarchyView
                      ? handleCategoryHierarchyCollapseAll
                      : handleHierarchyCollapseAll
                  }
                  expandDisabled={isLoading || isSubmitting}
                  collapseDisabled={isLoading || isSubmitting}
                    variant="ghost"
                    size="icon"
                />
              )}
              {effectiveShowAddButton && schemaId && effectiveSchema && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsAddModalOpen(true);
                  }}
                  disabled={isSubmitting || isLoading}
                  className="h-9 w-9 p-0 lg:w-auto lg:px-4 flex items-center justify-center lg:justify-start gap-2 shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="hidden lg:inline whitespace-nowrap">{addButtonLabel}</span>
                </Button>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Search */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <SearchInput
              config={{ name: 'picker-search', placeholder: getT(TRANSLATION_KEYS.PLACEHOLDER_SEARCH, language, defaultLang) }}
              value={searchQuery}
              onChange={(value) => setSearchQuery(value)}
              onClear={() => setSearchQuery('')}
              loading={isSearchPending && !isSubmitting}
            />
          </div>
          {allowMultiselect ? (
            <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSelectAllVisible();
              }}
              disabled={
                isSubmitting ||
                visibleSelectableItems.length === 0 ||
                allVisibleSelected ||
                selectionAtMax
              }
              tooltipText="Select all visible items"
              aria-label="Select all visible items"
            >
              <CheckSquare className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleDeselectAllVisible();
              }}
              disabled={isSubmitting || visibleSelectableItems.length === 0 || noVisibleSelected}
              tooltipText="Deselect all visible items"
              aria-label="Deselect all visible items"
            >
              <Square className="h-4 w-4" />
            </Button>
            </div>
          ) : null}
        </div>

        {/* Selected items tray — collapsible; adds on select, removes on deselect */}
        {(allowMultiselect || requireConfirm) && sessionSelectedChips.length > 0 && (
          <Accordion
            type="single"
            collapsible
            defaultValue="picker-selected"
            className="mb-3 shrink-0"
          >
            <AccordionItem
              value="picker-selected"
              className={cn(
                'overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 via-white to-violet-50/30 shadow-[0_1px_0_rgba(15,23,42,0.04)]',
                'dark:border-white/[0.08] dark:from-[#161618] dark:via-[#161618] dark:to-violet-950/20 dark:shadow-none',
              )}
            >
              <AccordionTrigger
                className={cn(
                  'gap-2 px-3 py-2 text-start text-xs font-medium text-slate-700 hover:no-underline',
                  'dark:text-slate-200 [&[data-state=open]]:bg-violet-50/50 dark:[&[data-state=open]]:bg-violet-500/10',
                )}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="truncate">
                    {getT(TRANSLATION_KEYS.LABEL_PICKER_SELECTED_ITEMS, language, defaultLang)}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full',
                      'border-slate-200 bg-white px-1.5 py-0',
                      'font-pitch-mono text-[10px] font-medium tabular-nums leading-none text-slate-600',
                      'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {sessionSelectedChips.length}
                    {selectionMax != null ? `/${selectionMax}` : ''}
                  </Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-2.5 pb-2.5 pt-1">
                <div className="flex max-h-28 flex-wrap items-center gap-1.5 overflow-y-auto">
                  {sessionSelectedChips.map((chip) => {
                    const softTone = resolvePickerSoftBadgeTone(chip.color, chip.id);
                    const badgeClassName = cn(
                      segmentedFieldChipClasses,
                      'h-auto min-h-7 text-xs! gap-1 max-w-full flex-nowrap items-center whitespace-normal border',
                      softTone.className,
                    );
                    const badgeStyle = softTone.style;

                    const chipParts = splitPickerChipLabel(chip.label, chip.code);
                    const chipCode = chipParts.code;
                    const chipLabel = chipParts.label;
                    const showLabel = Boolean(chipLabel);

                    const chipBody = (
                      <>
                        {chipCode ? (
                          <CodeBadge code={chipCode} showCopy={false} className="max-w-[12rem]" />
                        ) : null}
                        {chip.icon && (
                          <IconRenderer iconName={chip.icon} className="h-2.5 w-2.5 shrink-0" />
                        )}
                        {showLabel ? (
                          <span className="min-w-0 flex-1 whitespace-normal break-words text-start leading-snug">
                            {chipLabel}
                          </span>
                        ) : null}
                      </>
                    );

                    return (
                      <Badge
                        key={chip.id}
                        variant="secondary"
                        className={badgeClassName}
                        style={badgeStyle}
                        title={chipCode ? `${chipCode} · ${chipLabel || chip.label}` : chip.label}
                      >
                        {chip.url ? (
                          <a
                            href={chip.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 max-w-full flex-1 items-center gap-1 overflow-hidden no-underline hover:opacity-90"
                            onClick={(e) => {
                              e.stopPropagation();
                              // Prefer explicit open for absolute URLs (same as badges elsewhere).
                              if (openOptionItemUrl({ url: chip.url })) {
                                e.preventDefault();
                              }
                            }}
                            aria-label={`Open ${chip.label} in new tab`}
                          >
                            {chipBody}
                          </a>
                        ) : (
                          chipBody
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRemoveFromSelected(chip);
                          }}
                          disabled={isSubmitting}
                          className="ms-0.5 inline-flex shrink-0 items-center justify-center rounded-full p-0.5 transition-colors hover:bg-slate-200/80 dark:hover:bg-slate-700 focus:outline-none disabled:opacity-50"
                          aria-label={`Remove ${chip.label}`}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        {/* Items Grid / Hierarchy */}
        <div
          ref={listContainerRef}
          className={cn('flex-1 overflow-y-auto min-h-0 p-3', FORM_CONTAINER_ALT_BG_CLASSES)}
        >
          {showItemsSkeleton ? (
            <PopupPickerItemsSkeleton
              viewMode={viewMode}
              hierarchical={showHierarchyTree || showCategoryHierarchyView}
              count={showHierarchyTree || showCategoryHierarchyView ? undefined : 2}
              loadingLabel={getT(
                isSearchPending
                  ? TRANSLATION_KEYS.MESSAGE_SEARCHING
                  : TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS,
                language,
                defaultLang,
              )}
            />
          ) : error && !hasPickerListContent ? (
            <div className="flex flex-col items-center justify-center py-12 gap-4 px-4">
              <FormAlert
                type="error"
                message={
                  error === COMPANY_REQUIRED_ERROR_KEY
                    ? getT(
                        TRANSLATION_KEYS.MESSAGE_COMPANY_REQUIRED_PICKER,
                        language,
                        defaultLang,
                      )
                    : error
                }
                subtitle={
                  error === COMPANY_REQUIRED_ERROR_KEY
                    ? undefined
                    : errorMessage || undefined
                }
                statusCode={
                  error === COMPANY_REQUIRED_ERROR_KEY
                    ? undefined
                    : errorStatusCode
                }
                className="w-full max-w-md text-start shadow-sm"
                action={
                  error === COMPANY_REQUIRED_ERROR_KEY ? (
                    <div className="flex w-full justify-center">
                      <CompanySelector
                        onCompanyChange={handleCompanyChange}
                        fullWidth={false}
                      />
                    </div>
                  ) : undefined
                }
              />
            </div>
          ) : !hasPickerListContent ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              {trimmedSearchQuery ? (
                <SearchX className="h-12 w-12 text-slate-400 mb-4" />
              ) : (
                <Inbox className="h-12 w-12 text-slate-400 mb-4" />
              )}
              <p className="text-slate-500 text-sm">
                {trimmedSearchQuery
                  ? getT(TRANSLATION_KEYS.MESSAGE_NO_ITEMS_FOUND_MATCHING, language, defaultLang).replace('{0}', trimmedSearchQuery)
                  : getT(TRANSLATION_KEYS.MESSAGE_NO_ITEMS_AVAILABLE, language, defaultLang)}
              </p>
            </div>
          ) : (
            <div className="relative">
              {error ? (
                <FormAlert
                  type="error"
                  message={
                    error === COMPANY_REQUIRED_ERROR_KEY
                      ? getT(
                          TRANSLATION_KEYS.MESSAGE_COMPANY_REQUIRED_PICKER,
                          language,
                          defaultLang,
                        )
                      : error
                  }
                  subtitle={
                    error === COMPANY_REQUIRED_ERROR_KEY
                      ? undefined
                      : errorMessage || undefined
                  }
                  statusCode={
                    error === COMPANY_REQUIRED_ERROR_KEY
                      ? undefined
                      : errorStatusCode
                  }
                  className="mb-3 text-start shadow-sm"
                  action={
                    error === COMPANY_REQUIRED_ERROR_KEY ? (
                      <div className="flex justify-center">
                        <CompanySelector
                          onCompanyChange={handleCompanyChange}
                          fullWidth={false}
                        />
                      </div>
                    ) : undefined
                  }
                />
              ) : null}
              {showHierarchyTree ? (
                <div className="space-y-2">
                  {orphanSeedHierarchyNodes.map((node, index) =>
                    renderHierarchyNode(node, index),
                  )}
                  {hierarchyRoots.map((node, index) =>
                    renderHierarchyNode(node, index + orphanSeedHierarchyNodes.length),
                  )}
                  {showInlineLoadingSkeletons ? (
                    <div
                      role="status"
                      aria-busy="true"
                      aria-label={getT(
                        isSearchPending
                          ? TRANSLATION_KEYS.MESSAGE_SEARCHING
                          : TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS,
                        language,
                        defaultLang,
                      )}
                      className="space-y-2"
                    >
                      <PopupPickerItemSkeletonCard index={0} />
                      <PopupPickerItemSkeletonCard index={1} />
                    </div>
                  ) : null}
                </div>
              ) : showCategoryHierarchyView ? (
                <div className="space-y-3">
                  {renderCategoryAsHierarchyGroups()}
                  {showInlineLoadingSkeletons ? (
                    <PopupPickerInlineGridSkeletons
                      viewMode="list"
                      count={2}
                      startIndex={pickerListItems.length}
                      loadingLabel={
                        isFetchingMore
                          ? getT(TRANSLATION_KEYS.MESSAGE_LOADING_MORE, language, defaultLang)
                          : isSearchPending
                            ? getT(TRANSLATION_KEYS.MESSAGE_SEARCHING, language, defaultLang)
                            : getT(TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS, language, defaultLang)
                      }
                    />
                  ) : null}
                  {supportsPagination && (
                    <>
                      {showLoadMoreControls && (
                        <div ref={loadMoreTriggerRef} className="h-1 w-full" />
                      )}
                      {!pageMeta.hasMore &&
                        filteredItems.length > 0 &&
                        !isFetchingMore &&
                        !isLoading &&
                        !isSearchDebouncing && <EndLine />}
                      {showLoadMoreControls && (
                        <AddButtonFull
                          label={getT(TRANSLATION_KEYS.BUTTON_LOAD_MORE, language, defaultLang)}
                          loadingLabel={getT(
                            TRANSLATION_KEYS.MESSAGE_LOADING_MORE,
                            language,
                            defaultLang,
                          )}
                          onClick={handleLoadMore}
                          loading={isFetchingMore}
                          disabled={isLoading || isFetchingMore}
                        />
                      )}
                    </>
                  )}
                </div>
              ) : groupedPickerItems.hasGroups ? (
                <div className="space-y-3">
                  {groupedPickerItems.ungrouped.length > 0 ? (
                    <div
                      className={cn(
                        'grid',
                        PICKER_ITEMS_GRID_GAP,
                        pickerItemsGridCols(viewMode),
                      )}
                    >
                      <AnimatePresence mode="sync">
                        {groupedPickerItems.ungrouped.map((item, index) =>
                          renderItemCard(item, index),
                        )}
                      </AnimatePresence>
                    </div>
                  ) : null}
                  <Accordion
                    type="multiple"
                    value={openCategoryGroups}
                    onValueChange={setOpenCategoryGroups}
                    className="w-full space-y-2"
                  >
                    {Object.entries(groupedPickerItems.groups).map(
                      ([category, categoryItems], groupIndex) => {
                        let itemOffset = groupedPickerItems.ungrouped.length;
                        for (let i = 0; i < groupIndex; i += 1) {
                          const priorKey = Object.keys(groupedPickerItems.groups)[i];
                          itemOffset += groupedPickerItems.groups[priorKey]?.length ?? 0;
                        }
                        return (
                          <AccordionItem
                            key={category}
                            value={category}
                            className={cn(
                              'overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_0_rgba(15,23,42,0.04)]',
                              'dark:border-white/[0.08] dark:bg-[#1a1a1d] dark:shadow-none',
                            )}
                          >
                            <AccordionTrigger
                              className={cn(
                                'gap-2 px-3 py-2.5 text-start text-sm font-medium text-slate-800 hover:no-underline',
                                'dark:text-slate-100 [&[data-state=open]]:bg-gradient-to-br [&[data-state=open]]:from-violet-50/70 [&[data-state=open]]:to-orange-50/30 dark:[&[data-state=open]]:from-violet-500/12 dark:[&[data-state=open]]:to-orange-400/5',
                              )}
                            >
                              <span className="flex min-w-0 flex-1 items-center gap-2">
                                <IconRenderer
                                  iconName="Folder"
                                  className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400"
                                />
                                <span className="truncate">{category}</span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full',
                                    'border-slate-200 bg-slate-100 px-1.5 py-0',
                                    'font-pitch-mono text-[10px] font-medium tabular-nums leading-none text-slate-600',
                                    'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
                                  )}
                                >
                                  {categoryItems.length}
                                </Badge>
                              </span>
                            </AccordionTrigger>
                            <AccordionContent className="px-2 pb-2.5 pt-2">
                              <div
                                className={cn(
                                  'grid',
                                  PICKER_ITEMS_GRID_GAP,
                                  pickerItemsGridCols(viewMode),
                                )}
                              >
                                <AnimatePresence mode="sync">
                                  {categoryItems.map((item, index) =>
                                    renderItemCard(item, itemOffset + index),
                                  )}
                                </AnimatePresence>
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        );
                      },
                    )}
                  </Accordion>
                  {showInlineLoadingSkeletons ? (
                    <PopupPickerInlineGridSkeletons
                      viewMode={viewMode}
                      count={2}
                      startIndex={pickerListItems.length}
                      loadingLabel={
                        isFetchingMore
                          ? getT(TRANSLATION_KEYS.MESSAGE_LOADING_MORE, language, defaultLang)
                          : isSearchPending
                            ? getT(TRANSLATION_KEYS.MESSAGE_SEARCHING, language, defaultLang)
                            : getT(TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS, language, defaultLang)
                      }
                    />
                  ) : null}
                  {supportsPagination && (
                    <>
                      {showLoadMoreControls && (
                        <div ref={loadMoreTriggerRef} className="h-1 w-full" />
                      )}
                      {!pageMeta.hasMore &&
                        filteredItems.length > 0 &&
                        !isFetchingMore &&
                        !isLoading &&
                        !isSearchDebouncing && <EndLine />}
                      {showLoadMoreControls && (
                        <AddButtonFull
                          label={getT(TRANSLATION_KEYS.BUTTON_LOAD_MORE, language, defaultLang)}
                          loadingLabel={getT(
                            TRANSLATION_KEYS.MESSAGE_LOADING_MORE,
                            language,
                            defaultLang,
                          )}
                          onClick={handleLoadMore}
                          loading={isFetchingMore}
                          disabled={isLoading || isFetchingMore}
                        />
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className={cn(
                  'grid',
                  PICKER_ITEMS_GRID_GAP,
                  pickerItemsGridCols(viewMode),
                )}>
                  <AnimatePresence mode="sync">
                    {pickerListItems.map((item, index) =>
                      renderItemCard(item, index),
                    )}
                  </AnimatePresence>
                  {showInlineLoadingSkeletons ? (
                    <PopupPickerInlineGridSkeletons
                      viewMode={viewMode}
                      count={2}
                      startIndex={pickerListItems.length}
                      loadingLabel={
                        isFetchingMore
                          ? getT(TRANSLATION_KEYS.MESSAGE_LOADING_MORE, language, defaultLang)
                          : isSearchPending
                            ? getT(TRANSLATION_KEYS.MESSAGE_SEARCHING, language, defaultLang)
                            : getT(TRANSLATION_KEYS.MESSAGE_LOADING_ITEMS, language, defaultLang)
                      }
                    />
                  ) : null}
                  {supportsPagination && (
                    <>
                      {showLoadMoreControls && (
                        <div ref={loadMoreTriggerRef} className="col-span-full h-1 w-full" />
                      )}
                      {!pageMeta.hasMore &&
                        filteredItems.length > 0 &&
                        !isFetchingMore &&
                        !isLoading &&
                        !isSearchDebouncing && (
                        <div className="col-span-full">
                          <EndLine />
                        </div>
                      )}
                      {showLoadMoreControls && (
                        <div className="col-span-full">
                          <AddButtonFull
                            label={getT(TRANSLATION_KEYS.BUTTON_LOAD_MORE, language, defaultLang)}
                            loadingLabel={getT(TRANSLATION_KEYS.MESSAGE_LOADING_MORE, language, defaultLang)}
                            onClick={handleLoadMore}
                            loading={isFetchingMore}
                            disabled={isLoading || isFetchingMore}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end items-center gap-2 pt-4">
          <Button 
            type="button"
            variant="outline" 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            disabled={isSubmitting}
          >
            {getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang)}
          </Button>
          {allowMultiselect && (
            <Button
              type="button"
              variant="outline"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleClearSelection();
              }}
              disabled={isSubmitting || selectedCount === 0}
            >
              {getT(TRANSLATION_KEYS.BUTTON_CLEAR_SELECTION, language, defaultLang)}
            </Button>
          )}
          {(allowMultiselect || requireConfirm) && (
            <Button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void handleConfirmSelections();
              }}
              disabled={
                (allowMultiselect
                  ? !hasPendingSelections || selectionBelowMin
                  : !requireConfirm || selectedCount === 0) || isSubmitting
              }
              className="inline-flex items-center gap-2"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? applyingLabel
                : `${effectiveConfirmButtonText}${(() => {
                    const showCount =
                      (allowMultiselect && (hasPendingSelections || selectionMin != null || selectionMax != null)) ||
                      (requireConfirm && selectedCount > 0);
                    if (!showCount) return '';
                    if (selectionMax != null) return ` (${selectedCount}/${selectionMax})`;
                    if (selectionMin != null) return ` (${selectedCount}/${selectionMin})`;
                    return ` (${selectedCount})`;
                  })()}`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>

    {/* Add Item Form Modal */}
    {effectiveShowAddButton && schemaId && effectiveSchema && isAddModalOpen && (
      <FormModal
        schemaId={schemaId}
        mode="create"
        getInitialSchema={getInitialSchemaWithReadOnlyDefaults}
        initialValues={addModalInitialValues}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddItemSuccess}
      />
    )}
    </>
  );
};

PopupPicker.displayName = 'PopupPicker';
