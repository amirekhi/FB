'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChevronRight } from 'lucide-react';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { GRADIAN_LOGO_PATHS } from '@/gradian-ui/layout/logo/constants/logo-paths';
import type { NotebookSchema, ParameterItem } from '../types/notebook.types';
import { resolveLocalizedText } from '../utils/resolveLocalizedText';
import { resolveNotebookColor } from '../utils/notebookColors';
import { NotebookTypeTabs } from './NotebookTypeTabs';
import {
  buildNotebookLayers,
  flippedSheetsForLayers,
  type NotebookLayerKey,
} from '../utils/notebookLayers';

/** Fit one page (closed) or half-spread (open) to fill the stage. */
function fitBookSize(
  fitW: number,
  fitH: number,
  opts: { open: boolean; singlePage: boolean },
): { w: number; h: number } {
  const aspect = opts.singlePage ? 0.82 : 0.78;
  const pad = 2;
  const availW = Math.max(160, fitW - pad);
  /* Slightly under stage height — keep a definite fit so layout can’t collapse */
  const availH = Math.max(200, (fitH - pad) * 0.92);

  if (opts.open && !opts.singlePage) {
    // Two-page spread fills stage width
    const pageW = availW * 0.5;
    const w = Math.min(pageW, availH * aspect);
    const h = Math.min(availH, w / aspect);
    return { w: Math.floor(w), h: Math.floor(h) };
  }

  const h = Math.min(availH, availW / aspect);
  const w = Math.min(availW, h * aspect);
  return { w: Math.floor(w), h: Math.floor(h) };
}

function darkenHex(hex: string, amount = 0.18): string {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const n = Number.parseInt(raw, 16);
  const r = Math.max(0, Math.round(((n >> 16) & 255) * (1 - amount)));
  const g = Math.max(0, Math.round(((n >> 8) & 255) * (1 - amount)));
  const b = Math.max(0, Math.round((n & 255) * (1 - amount)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export type FlipSheetIndex = 0 | 1 | 2 | 3;

interface FlipBookProps {
  schema: NotebookSchema;
  locale: string;
  entityTypes: ParameterItem[];
  selectedTypeId?: string;
  coverOpen: boolean;
  /** Machine state — used with layers to compute flips when `flippedSheets` omitted. */
  machine?: string;
  /** Explicit flip count override. */
  flippedSheets?: number;
  hasTypes?: boolean;
  hasCategories?: boolean;
  reducedMotion?: boolean;
  /** Phone / narrow: one page face only (no open-book left leaf). */
  singlePage?: boolean;
  onOpenCover: () => void;
  /** Chat-style entity-type divider navigation. */
  onSelectType?: (typeId: string) => void;
  /** Home control in the type rail (return to closed cover). */
  onGoHome?: () => void;
  /** Left page when book first opens (inside of cover). */
  coverInside?: ReactNode;
  typePage?: ReactNode;
  /** Left page after type sheet flipped (verso). */
  typePageBack?: ReactNode;
  categoryPage?: ReactNode;
  categoryPageBack?: ReactNode;
  recordsPage: ReactNode;
  recordsPageBack?: ReactNode;
  detailPage: ReactNode;
}

export function FlipBook({
  schema,
  locale,
  entityTypes,
  selectedTypeId,
  coverOpen,
  machine = 'CLOSED',
  flippedSheets: flippedSheetsProp,
  hasTypes = true,
  hasCategories = true,
  reducedMotion,
  singlePage = false,
  onOpenCover,
  onSelectType,
  onGoHome,
  coverInside,
  typePage,
  typePageBack,
  categoryPage,
  categoryPageBack,
  recordsPage,
  recordsPageBack,
  detailPage,
}: FlipBookProps) {
  const dir = locale === 'fa' || locale === 'ar' ? 'rtl' : 'ltr';
  const title = resolveLocalizedText(schema.label, locale);
  const subtitle = resolveLocalizedText(schema.description, locale);
  /* Always app primary — schema teal/stone reads as brown on the cover */
  const coverColor = resolveNotebookColor(undefined, '#8b5cf6');
  const coverDark = darkenHex(coverColor);

  const layers = buildNotebookLayers({ hasTypes, hasCategories });
  const flippedSheets =
    flippedSheetsProp ??
    flippedSheetsForLayers(machine, coverOpen, layers);

  const sheetDefs: Record<
    NotebookLayerKey,
    { front?: ReactNode; back?: ReactNode; frontLabel: string; backLabel?: string }
  > = {
    type: {
      front: typePage,
      back: typePageBack,
      frontLabel: locale === 'fa' ? 'انواع' : 'Types',
      backLabel: locale === 'fa' ? 'نوع انتخاب‌شده' : 'Selected type',
    },
    category: {
      front: categoryPage,
      back: categoryPageBack,
      frontLabel: locale === 'fa' ? 'دسته‌ها' : 'Categories',
      backLabel: locale === 'fa' ? 'سوابق' : 'Records',
    },
    records: {
      front: recordsPage,
      back: recordsPageBack,
      frontLabel: locale === 'fa' ? 'سوابق' : 'Records',
      backLabel: locale === 'fa' ? 'خلاصه' : 'Summary',
    },
    detail: {
      front: detailPage,
      frontLabel: locale === 'fa' ? 'جزئیات' : 'Detail',
    },
  };

  const sheets = layers.map((key, index) => ({
    index: index as FlipSheetIndex,
    key,
    ...sheetDefs[key],
  }));

  const [tabsCollapsed, setTabsCollapsed] = useState(Boolean(singlePage));
  const stageRef = useRef<HTMLDivElement>(null);
  const [bookSize, setBookSize] = useState({ w: 480, h: 640 });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;

    const measure = () => {
      const cs = getComputedStyle(stage);
      const padX =
        (Number.parseFloat(cs.paddingLeft) || 0) +
        (Number.parseFloat(cs.paddingRight) || 0);
      const padY =
        (Number.parseFloat(cs.paddingTop) || 0) +
        (Number.parseFloat(cs.paddingBottom) || 0);
      const next = fitBookSize(
        stage.clientWidth - padX,
        stage.clientHeight - padY,
        { open: coverOpen, singlePage },
      );
      setBookSize((prev) =>
        prev.w === next.w && prev.h === next.h ? prev : next,
      );
    };

    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    measure();
    return () => ro.disconnect();
  }, [coverOpen, singlePage, tabsCollapsed]);

  return (
    <div
      ref={stageRef}
      className={`notebook-stage ${tabsCollapsed ? 'notebook-stage--tabs-collapsed' : ''}`}
    >
      <div
        className={`flip-book ${coverOpen ? 'flip-book--open' : ''} ${singlePage ? 'flip-book--single-page' : ''} ${tabsCollapsed ? 'flip-book--tabs-collapsed' : ''} ${reducedMotion ? 'notebook-explorer--reduced-motion' : ''}`}
        style={
          {
            ['--notebook-cover']: coverColor,
            ['--notebook-cover-dark']: coverDark,
            ['--notebook-spine']: darkenHex(coverColor, 0.35),
            ['--book-w']: `${bookSize.w}px`,
            ['--book-h']: `${bookSize.h}px`,
            width: bookSize.w,
            height: bookSize.h,
          } as CSSProperties
        }
        role="region"
        aria-label="Notebook flip book"
      >
        <div className="flip-book__back" aria-hidden />
        <div className="flip-book__stack" aria-hidden />

        {hasTypes && onSelectType ? (
          <NotebookTypeTabs
            types={entityTypes}
            locale={locale}
            selectedTypeId={selectedTypeId}
            collapsed={tabsCollapsed}
            onCollapsedChange={setTabsCollapsed}
            onSelectType={onSelectType}
            onHome={onGoHome}
          />
        ) : null}

        {[...sheets].reverse().map((sheet) => {
          const flipped = coverOpen && flippedSheets > sheet.index;
          const showFront = coverOpen && flippedSheets === sheet.index;
          const showBack = coverOpen && flippedSheets === sheet.index + 1;
          const isActive = showFront || showBack;
          return (
            <div
              key={sheet.key}
              data-sheet={sheet.index}
              className={`flip-book__sheet ${flipped ? 'is-flipped' : ''} ${isActive ? 'is-active' : 'is-idle'}`}
              aria-hidden={!isActive}
            >
              <div className="flip-book__face" dir={dir} aria-hidden={!showFront}>
                {showFront ? (
                  <>
                    <div className="flip-book__page-title">{sheet.frontLabel}</div>
                    <div className="flip-book__page-scroll">{sheet.front}</div>
                  </>
                ) : (
                  <div className="flip-book__page-ruled" aria-hidden />
                )}
              </div>
              <div className="flip-book__face-back" dir={dir} aria-hidden={!showBack}>
                {showBack ? (
                  sheet.back ? (
                    <>
                      {sheet.backLabel ? (
                        <div className="flip-book__page-title">{sheet.backLabel}</div>
                      ) : null}
                      <div className="flip-book__page-scroll">{sheet.back}</div>
                    </>
                  ) : (
                    <div className="flip-book__page-ruled" aria-hidden />
                  )
                ) : (
                  <div className="flip-book__page-ruled" aria-hidden />
                )}
              </div>
            </div>
          );
        })}

        <div
          className="flip-book__cover"
          onClick={!coverOpen ? onOpenCover : undefined}
          onKeyDown={
            !coverOpen
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenCover();
                  }
                }
              : undefined
          }
          role={!coverOpen ? 'button' : undefined}
          tabIndex={!coverOpen ? 0 : -1}
          aria-label={!coverOpen ? 'Open notebook' : undefined}
        >
          <div className="flip-book__cover-face" dir={dir} aria-hidden={coverOpen}>
            <div className="flip-book__brand">
              {/* Static img — avoid Next/Image remount refetch when FlipBook stays mounted */}
              <img
                src={GRADIAN_LOGO_PATHS.white}
                width={96}
                height={28}
                alt="Gradian"
                decoding="async"
                className="flip-book__brand-logo max-w-[7rem] opacity-95"
              />
            </div>
            <div className="flip-book__title-row">
              {schema.icon ? (
                <IconRenderer iconName={schema.icon} className="h-5 w-5 text-white" />
              ) : null}
              <h1 className="flip-book__title">{title}</h1>
            </div>
            <p className="flip-book__subtitle">{subtitle}</p>
            {!coverOpen ? (
              <span className="flip-book__flip-hint" aria-hidden>
                <span className="flip-book__flip-hint-ring">
                  <ChevronRight
                    className="flip-book__flip-hint-arrow"
                    strokeWidth={2.25}
                  />
                </span>
              </span>
            ) : null}
          </div>
          <div className="flip-book__cover-back" dir={dir} aria-hidden={!coverOpen}>
            {coverInside ? (
              <div className="flip-book__page-scroll flip-book__cover-inside">
                {coverInside}
              </div>
            ) : (
              <div className="flip-book__page-ruled" aria-hidden />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Derive how many content sheets should be flipped from notebook machine state. */
export function flippedSheetsFromMachine(machine: string, coverOpen: boolean): number {
  if (!coverOpen) return 0;
  switch (machine) {
    case 'TYPE_INDEX':
    case 'OPENING_COVER':
    case 'TURNING_TO_TYPE':
      return 0;
    case 'TYPE_SELECTED':
    case 'TURNING_TO_CATEGORY':
      return 1;
    case 'CATEGORY_SELECTED':
    case 'LOADING_RECORDS':
    case 'RECORD_LIST':
    case 'OPENING_RECORD':
      return 2;
    case 'RECORD_DETAIL':
      return 3;
    default:
      return 0;
  }
}
