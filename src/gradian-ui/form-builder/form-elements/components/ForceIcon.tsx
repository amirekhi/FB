'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DIALOG_PORTAL_OVERLAY_Z } from '@/components/ui/dialog';
import { cn } from '@/gradian-ui/shared/utils';
import { apiRequest } from '@/gradian-ui/shared/utils/api';
import { Badge } from './Badge';
import {
  resolveForceGroupBadgeConfig,
  type ForceGroupBadgeConfig,
} from '../utils/force-group-badge.util';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { isRTL } from '@/gradian-ui/shared/utils/language-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

/** Hover open delay — skim past without flashing. */
const FORCE_HOVER_OPEN_MS = 380;
/** Grace period to travel icon → popover without it closing. */
const FORCE_HOVER_CLOSE_MS = 320;

export interface ForceIconProps {
  isForce?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showTooltip?: boolean;
  tooltipText?: string;
  title?: string;
  forceReason?: string;
  forceGroup?: unknown;
  forceGroupResolved?: unknown;
}

const sizeMap = {
  sm: 'h-3 w-3',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

function ForceGroupBadge({ config }: { config: ForceGroupBadgeConfig }) {
  return (
    <Badge
      color={config.color ?? 'slate'}
      size="sm"
      className="inline-flex h-auto max-w-full items-center gap-1.5 whitespace-normal rounded-full px-2.5 py-1 text-start leading-snug shadow-none"
    >
      {config.icon ? <IconRenderer iconName={config.icon} className="h-3.5 w-3.5 shrink-0" /> : null}
      <span>{config.label}</span>
    </Badge>
  );
}

function ForceTooltipCard({
  title,
  dir,
  forceGroupLabel,
  forceReasonLabel,
  forceGroupBadge,
  forceReason,
  fallbackText,
}: {
  title: string;
  dir: 'rtl' | 'ltr';
  forceGroupLabel: string;
  forceReasonLabel: string;
  forceGroupBadge: ForceGroupBadgeConfig | null;
  forceReason?: string;
  fallbackText: string;
}) {
  const hasDetails = Boolean(forceGroupBadge || forceReason);

  return (
    <div dir={dir} className="w-[min(19rem,calc(100vw-2.5rem))] text-start">
      <div className="flex items-center gap-2 border-b border-rose-100/70 bg-rose-50/80 px-3 py-2 dark:border-rose-500/15 dark:bg-rose-950/30">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white shadow-none">
          <IconRenderer iconName="OctagonAlert" className="h-3.5 w-3.5" />
        </span>
        <span className="text-xs font-semibold text-rose-800 dark:text-rose-100">{title}</span>
      </div>
      <div className="space-y-2.5 px-3 py-2.5">
        {hasDetails ? (
          <>
            {forceGroupBadge ? (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{forceGroupLabel}</p>
                <ForceGroupBadge config={forceGroupBadge} />
              </div>
            ) : null}
            {forceReason ? (
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{forceReasonLabel}</p>
                <p
                  dir="auto"
                  className="rounded-xl bg-slate-50 px-2.5 py-2 text-xs leading-relaxed text-slate-800 dark:bg-slate-800/80 dark:text-slate-100"
                >
                  {forceReason}
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{fallbackText}</p>
        )}
      </div>
    </div>
  );
}

function useHydratedForceGroupBadge(
  forceGroup: unknown,
  forceGroupResolved: unknown,
): ForceGroupBadgeConfig | null {
  const baseConfig = useMemo(
    () => resolveForceGroupBadgeConfig(forceGroup, forceGroupResolved),
    [forceGroup, forceGroupResolved],
  );

  const needsFetch = Boolean(baseConfig?.id && (!baseConfig.icon || !baseConfig.color));

  const { data: fetchedItem } = useQuery({
    queryKey: ['force-group-parameter-item', baseConfig?.id],
    queryFn: async () => {
      const response = await apiRequest<{ success?: boolean; data?: Record<string, unknown> }>(
        `/api/data/parameter-items/${encodeURIComponent(String(baseConfig!.id))}`,
      );
      if (response?.success && response.data) return response.data;
      return null;
    },
    enabled: needsFetch,
    staleTime: 5 * 60 * 1000,
  });

  return useMemo(() => {
    if (!baseConfig) return null;
    if (!needsFetch || !fetchedItem || typeof fetchedItem !== 'object') return baseConfig;
    const row = fetchedItem as Record<string, unknown>;
    return resolveForceGroupBadgeConfig(
      [
        {
          id: baseConfig.id,
          label: baseConfig.label,
          icon: row.icon,
          color: row.color,
        },
      ],
      forceGroupResolved,
    );
  }, [baseConfig, needsFetch, fetchedItem, forceGroupResolved]);
}

export const ForceIcon: React.FC<ForceIconProps> = ({
  isForce = false,
  size = 'md',
  className,
  // Always show force details — call sites must not hide the popover in dialogs/inbox/list.
  showTooltip: _showTooltip = true,
  tooltipText,
  forceReason,
  forceGroup,
  forceGroupResolved,
}) => {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 'click' stays open until outside dismiss; 'hover' closes when pointer leaves. */
  const openModeRef = useRef<'hover' | 'click' | null>(null);
  const forceGroupBadge = useHydratedForceGroupBadge(forceGroup, forceGroupResolved);
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const forceReasonLabel = getT(TRANSLATION_KEYS.LABEL_FORCE_REASON, language, defaultLang) || 'Force Reason';
  const forceGroupLabel = getT(TRANSLATION_KEYS.LABEL_FORCE_GROUP, language, defaultLang) || 'Force Group';
  const forceTitle = getT(TRANSLATION_KEYS.LABEL_FORCE, language, defaultLang) || 'Force';
  const textDir = isRTL(language) ? 'rtl' : 'ltr';
  const fallbackText =
    tooltipText ||
    getT(TRANSLATION_KEYS.LABEL_FORCE, language, defaultLang) ||
    'This record is forced';

  const clearHoverTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const setOpenSafe = useCallback((next: boolean, mode: 'hover' | 'click' | null) => {
    openRef.current = next;
    openModeRef.current = next ? mode : null;
    setOpen(next);
  }, []);

  useEffect(() => () => clearHoverTimers(), [clearHoverTimers]);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleOpenFromHover = useCallback(() => {
    cancelClose();
    // Click-pinned: keep open; don't re-schedule.
    if (openModeRef.current === 'click') return;
    if (openRef.current) return;
    if (openTimerRef.current) return;
    openTimerRef.current = setTimeout(() => {
      openTimerRef.current = null;
      setOpenSafe(true, 'hover');
    }, FORCE_HOVER_OPEN_MS);
  }, [cancelClose, setOpenSafe]);

  const scheduleCloseFromHover = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    // Click-opened panels stay until Radix dismiss / second click.
    if (openModeRef.current === 'click') return;
    if (closeTimerRef.current) return;
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      if (openModeRef.current === 'click') return;
      setOpenSafe(false, null);
    }, FORCE_HOVER_CLOSE_MS);
  }, [setOpenSafe]);

  if (!isForce) {
    return null;
  }

  const iconSize = sizeMap[size];

  const wobbleAnimation = {
    rotate: [0, -5, 5, -5, 5, 0],
    transition: {
      duration: 0.5,
      repeat: Infinity,
      repeatDelay: 1,
      ease: [0.4, 0, 0.6, 1] as const,
    },
  };

  const stopCardClick = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const popoverContent = (
    <ForceTooltipCard
      title={forceTitle}
      dir={textDir}
      forceGroupLabel={forceGroupLabel}
      forceReasonLabel={forceReasonLabel}
      forceGroupBadge={forceGroupBadge}
      forceReason={forceReason}
      fallbackText={fallbackText}
    />
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        clearHoverTimers();
        // Outside click / Escape / trigger toggle — always honor.
        if (!next) {
          setOpenSafe(false, null);
          return;
        }
        // Trigger click (Radix) pins open; hover path already set mode to 'hover'.
        setOpenSafe(true, openModeRef.current === 'hover' ? 'hover' : 'click');
      }}
      modal={false}
    >
      {/*
        Keep PopoverTrigger on a static box — wobble rotate must not be on the
        positioning reference or Floating UI re-anchors the popover every frame.
        Hover opens after a delay; click pins open until dismiss.
      */}
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'pointer-events-auto inline-flex shrink-0 items-center justify-center rounded-md',
            'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50',
            'bg-transparent shadow-none drop-shadow-none',
            className,
          )}
          aria-label={forceTitle}
          aria-expanded={open}
          data-tooltip-trigger="true"
          data-stop-card-click="true"
          onClick={(e) => {
            stopCardClick(e);
            // Next onOpenChange from Radix is a click pin (not hover).
            if (!openRef.current) openModeRef.current = 'click';
          }}
          onMouseDown={stopCardClick}
          onMouseUp={stopCardClick}
          onPointerDown={stopCardClick}
          onKeyDown={stopCardClick}
          onPointerEnter={(e) => {
            if (e.pointerType !== 'mouse') return;
            scheduleOpenFromHover();
          }}
          onPointerLeave={(e) => {
            if (e.pointerType !== 'mouse') return;
            scheduleCloseFromHover();
          }}
        >
          <motion.span
            aria-hidden
            animate={wobbleAnimation}
            className="inline-flex items-center justify-center drop-shadow-none"
          >
            <IconRenderer
              iconName="OctagonAlert"
              className={cn(iconSize, 'text-pink-600 drop-shadow-none dark:text-pink-500')}
            />
          </motion.span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        // Must sit above DialogContent (z~201) and elevated dialog stacks (z~10065).
        style={{ zIndex: DIALOG_PORTAL_OVERLAY_Z }}
        className={cn(
          'z-10150 max-w-none overflow-hidden rounded-2xl border-rose-100/80 bg-white p-0',
          'shadow-md dark:border-rose-900/60 dark:bg-slate-900 dark:shadow-lg',
        )}
        onClick={stopCardClick}
        onPointerDown={stopCardClick}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return;
          cancelClose();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'mouse') return;
          scheduleCloseFromHover();
        }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        avoidCollisions
        collisionPadding={8}
      >
        {popoverContent}
      </PopoverContent>
    </Popover>
  );
};

ForceIcon.displayName = 'ForceIcon';
