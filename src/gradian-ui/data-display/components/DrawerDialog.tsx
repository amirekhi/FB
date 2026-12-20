'use client';

import React from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Modal } from './Modal';
import { cn } from '@/gradian-ui/shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { isRTL } from '@/gradian-ui/shared/utils/translation-utils';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import {
  DIALOG_SECTION_DIVIDER_CLASSES,
  DIALOG_SURFACE_CLASSES,
  SURFACE_RADIUS_CLASS_IMPORTANT,
  SURFACE_RADIUS_TOP_CLASS_IMPORTANT,
} from '@/gradian-ui/shared/configs/ui-config';

export interface DrawerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  /**
   * Modal size used when rendered as dialog on larger screens.
   * Defaults to 'lg'.
   */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /**
   * When rendering as modal, controls whether the footer Close button is shown.
   * Defaults to true.
   */
  showCloseButton?: boolean;
  /**
   * When rendering as modal, hides the top-right X close button when true.
   * Useful when close is handled via explicit actions.
   */
  hideCloseButton?: boolean;
  /**
   * When true, always render as drawer on all breakpoints.
   * When false/undefined, render as drawer on small screens and modal on larger screens.
   */
  alwaysDrawer?: boolean;
  /**
   * Visual position for the drawer handle when using drawer variant.
   * - 'top': centered at top (bottom drawers)
   * - 'side': vertical handle on the inner edge (side drawers, RTL-aware)
   * When unset, defaults to 'side' for side drawers and 'top' for bottom drawers.
   */
  handlerPosition?: 'top' | 'side';
  /**
   * Optional extra className for drawer content container.
   */
  drawerClassName?: string;
  /**
   * Optional extra className for modal dialog content (desktop when not alwaysDrawer).
   */
  modalClassName?: string;
  /**
   * Drawer slide direction. 'bottom' = sheet from bottom (closes top to bottom).
   * 'side' = from left/right (RTL-aware). Defaults to 'side'.
   */
  drawerDirection?: 'bottom' | 'side';
  /**
   * Physical edge to attach side drawers (when drawerDirection is 'side').
   * - 'end' (default): LTR = right edge, RTL = left edge (legacy behavior).
   * - 'start': LTR = left edge, RTL = right edge (reading-order “leading” side).
   */
  drawerAttachEdge?: 'start' | 'end';
  /**
   * Max height of the drawer when using drawer variant (e.g. '90dvh', '85%').
   * When unset and direction is bottom: 85dvh. Pass `'auto'` for a compact
   * bottom sheet that grows with content up to that cap.
   */
  drawerHeight?: string;
  /**
   * When true, bottom drawer uses 100dvh height with no top margin.
   * Ignored for side drawer.
   */
  drawerFullHeight?: boolean;
  /**
   * When true (default), the drawer body wraps children in a scrollable container.
   * When false, scrolling must be handled by children (useful when only an inner
   * list should scroll, not the whole drawer).
   */
  bodyScrollable?: boolean;
  /**
   * Optional actions to render in the header area.
   * - In modal mode: passed to Modal.headerActions (shown on the right side).
   * - In drawer mode: rendered on the right side of the drawer header.
   */
  headerActions?: React.ReactNode;
  /**
   * Optional actions to render on the left side of the modal footer,
   * typically used for a primary action shown next to the default Close button.
   * Only used in modal mode.
   */
  footerLeftActions?: React.ReactNode;
  /**
   * When true, enables a maximize/minimize toggle button in the modal header (dialog mode only).
   */
  enableMaximize?: boolean;
  /**
   * When true, shows a confirmation dialog before closing (both drawer and modal).
   * Useful when the user has unsaved changes or unconfirmed items.
   */
  showConfirmationOnClose?: boolean;
  /**
   * Title for the close confirmation dialog. Defaults to "Close".
   */
  confirmOnCloseTitle?: string;
  /**
   * Message for the close confirmation dialog.
   */
  confirmOnCloseMessage?: string;
  /**
   * Label for the confirm-close action button. Defaults to "Close anyway".
   */
  confirmOnCloseLabel?: string;
  /**
   * When true (drawer only), drag/swipe on the content area will not close the drawer.
   * Use when the content has inputs or scroll so that scrolling does not trigger close.
   */
  noDragOnContent?: boolean;
  /**
   * When true, stack above modal/dialog layers (z-10050+). Use for drawers opened from inside another drawer or modal.
   */
  elevated?: boolean;
  /**
   * When true with elevated, stack above another elevated drawer (shorthand for elevatedStack={2}).
   */
  stackAboveElevatedDrawer?: boolean;
  /**
   * When true, use Vaul NestedRoot. Must be rendered under another DrawerDialog/Drawer tree
   * (e.g. analytics sheet opened from the process timeline drawer).
   */
  nested?: boolean;
  /**
   * Z-index tier when elevated: 1 = default elevated, 2 = above elevated drawer,
   * 3 = above graph modal, 4 = above AI agent dialog.
   */
  elevatedStack?: 1 | 2 | 3 | 4;
  /**
   * When true (default), clicking the backdrop closes the drawer or modal.
   */
  closeOnOutsideClick?: boolean;
  /**
   * When true, keep title and header actions on one row when they fit, and wrap
   * actions when the heading is long (detail / card drawers).
   */
  stackHeader?: boolean;
  /**
   * Optional className for the scrollable body/content area (drawer and modal).
   */
  bodyClassName?: string;
  /**
   * Text direction for the drawer/modal body. When unset, follows the active UI language.
   */
  bodyDir?: 'ltr' | 'rtl' | 'auto';
  /**
   * When true with alwaysDrawer: side drawer below lg, bottom sheet from lg up (1024px).
   */
  sheetFromLg?: boolean;
  /** Extra classes for the side drawer panel (below lg when sheetFromLg). */
  drawerSideClassName?: string;
  /**
   * When true (modal mode), sizes the dialog body to the viewport and expects children to fill remaining height.
   */
  fillBodyHeight?: boolean;
  /** Extra classes for the bottom sheet panel (lg+ when sheetFromLg). */
  drawerSheetClassName?: string;
  /** Extra classes merged onto the bordered drawer panel surface (timeline / step detail shells). */
  drawerPanelClassName?: string;
  /** Extra classes for the drawer backdrop overlay (e.g. stronger blur). */
  overlayClassName?: string;
  /**
   * When true (default), browser/device Back closes the drawer/modal.
   * Set false when a parent already owns the history layer.
   */
  enableHistoryIntercept?: boolean;
}

function useIsSmallScreen(): boolean {
  const [isSmall, setIsSmall] = React.useState<boolean>(true);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (event: MediaQueryListEvent) => {
      setIsSmall(event.matches);
    };
    setIsSmall(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isSmall;
}

function useIsLargeScreen(): boolean {
  const [isLarge, setIsLarge] = React.useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false,
  );

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (event: MediaQueryListEvent) => {
      setIsLarge(event.matches);
    };
    setIsLarge(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isLarge;
}

export const DrawerDialog: React.FC<DrawerDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  size = 'lg',
  showCloseButton = true,
  hideCloseButton = false,
  alwaysDrawer,
  handlerPosition,
  drawerClassName,
  modalClassName,
  drawerDirection = 'side',
  drawerAttachEdge = 'end',
  drawerHeight,
  drawerFullHeight = false,
  bodyScrollable = true,
  headerActions,
  footerLeftActions,
  enableMaximize,
  showConfirmationOnClose = false,
  confirmOnCloseTitle = 'Close',
  confirmOnCloseMessage = 'Are you sure you want to close?',
  confirmOnCloseLabel = 'Close anyway',
  noDragOnContent = false,
  elevated = false,
  stackAboveElevatedDrawer = false,
  nested = false,
  elevatedStack: elevatedStackProp,
  closeOnOutsideClick = true,
  stackHeader = false,
  bodyClassName,
  sheetFromLg = false,
  drawerSideClassName,
  drawerSheetClassName,
  drawerPanelClassName,
  overlayClassName,
  fillBodyHeight = false,
  bodyDir,
  enableHistoryIntercept = true,
}) => {
  const language = useLanguageStore((s) => s.language) || 'en';
  const isRTLLanguage = isRTL(language);
  const resolvedBodyDir = bodyDir ?? (isRTLLanguage ? 'rtl' : undefined);
  const isSmallScreen = useIsSmallScreen();
  const isLargeScreen = useIsLargeScreen();
  const [closeConfirmOpen, setCloseConfirmOpen] = React.useState(false);
  // Sync ref so remount/unmount onOpenChange handlers see the latest prompt state
  // (stale closures would otherwise remount the drawer twice and re-open confirm).
  const closeConfirmOpenRef = React.useRef(false);
  /**
   * Vaul leaves the sheet half-dragged when onOpenChange(false) is intercepted.
   * Bumping this remounts the drawer at its full open (initial) snap.
   */
  const [drawerInstanceKey, setDrawerInstanceKey] = React.useState(0);

  const useDrawer = alwaysDrawer || isSmallScreen;
  const responsiveSheetActive = Boolean(alwaysDrawer && sheetFromLg && isLargeScreen);
  const effectiveDrawerDirection =
    alwaysDrawer && sheetFromLg
      ? responsiveSheetActive
        ? 'bottom'
        : 'side'
      : drawerDirection;

  const elevatedStack: 1 | 2 | 3 | 4 =
    elevatedStackProp ?? (stackAboveElevatedDrawer ? 2 : 1);

  const resetDrawerToInitialOpen = React.useCallback(() => {
    setDrawerInstanceKey((key) => key + 1);
  }, []);

  const dismissCloseConfirm = React.useCallback(() => {
    closeConfirmOpenRef.current = false;
    setCloseConfirmOpen(false);
    // Do not remount here: intercept already remounted to full open, and a
    // remount-on-dismiss can re-fire onOpenChange(false) and reopen confirm.
  }, []);

  React.useEffect(() => {
    if (!open) {
      closeConfirmOpenRef.current = false;
      setCloseConfirmOpen(false);
    }
  }, [open]);

  const handleCloseRequest = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && showConfirmationOnClose) {
        // Already prompting — ignore repeat dismiss (backdrop / drag / remount)
        // so the confirmation X can actually close the prompt.
        if (closeConfirmOpenRef.current) return;
        closeConfirmOpenRef.current = true;
        setCloseConfirmOpen(true);
        // Snap Vaul back to fully open while the confirm sheet is shown.
        resetDrawerToInitialOpen();
        return;
      }
      onOpenChange(nextOpen);
    },
    [showConfirmationOnClose, onOpenChange, resetDrawerToInitialOpen],
  );
  const handleBackdropDismiss = React.useCallback(() => {
    if (closeConfirmOpenRef.current) return;
    handleCloseRequest(false);
  }, [handleCloseRequest]);
  // Back-button intercept lives on Drawer / Modal→Dialog roots and calls
  // onOpenChange → handleCloseRequest (preserves showConfirmationOnClose).

  const closeConfirmNode = showConfirmationOnClose ? (
    <ConfirmationMessage
      isOpen={closeConfirmOpen}
      onOpenChange={(o) => {
        if (!o) dismissCloseConfirm();
      }}
      title={confirmOnCloseTitle}
      message={confirmOnCloseMessage}
      variant="warning"
      showSwipe
      // Stack above the drawer overlay so swipe + X stay interactive.
      elevated
      elevatedStack={Math.min(4, (elevated ? elevatedStack : 1) + 1) as 1 | 2 | 3 | 4}
      buttons={[
        {
          label: 'Cancel',
          variant: 'outline',
          action: dismissCloseConfirm,
        },
        {
          label: confirmOnCloseLabel,
          variant: 'destructive',
          action: () => {
            closeConfirmOpenRef.current = false;
            setCloseConfirmOpen(false);
            onOpenChange(false);
          },
        },
      ]}
    />
  ) : null;

  if (!useDrawer) {
    return (
      <>
        <Modal
          isOpen={open}
          onClose={() => handleCloseRequest(false)}
          title={title}
          description={typeof description === 'string' ? description : undefined}
          size={size}
          className={modalClassName}
          showCloseButton={showCloseButton}
          hideCloseButton={hideCloseButton}
          headerActions={headerActions}
          footerLeftActions={footerLeftActions}
          enableMaximize={enableMaximize}
          fillBodyHeight={fillBodyHeight}
          elevated={elevated}
          elevatedStack={elevatedStack}
          closeOnOutsideClick={closeOnOutsideClick}
        >
          <div
            className={cn(
              fillBodyHeight && 'flex h-full min-h-0 flex-col overflow-hidden',
              bodyClassName,
            )}
            dir={resolvedBodyDir}
          >
            {children}
          </div>
        </Modal>
        {closeConfirmNode}
      </>
    );
  }

  const isBottom = effectiveDrawerDirection === 'bottom';
  const resolvedHandlerPosition = handlerPosition ?? (isBottom ? 'top' : 'side');
  const showSideHandle = !isBottom && resolvedHandlerPosition === 'side';
  const attachStart = drawerAttachEdge === 'start';
  const resolvedDrawerClassName = cn(
    drawerClassName,
    sheetFromLg && alwaysDrawer
      ? responsiveSheetActive
        ? drawerSheetClassName
        : drawerSideClassName
      : undefined,
  );
  const vaulDirection = isBottom
    ? 'bottom'
    : attachStart
      ? (isRTLLanguage ? 'right' : 'left')
      : (isRTLLanguage ? 'left' : 'right');
  // Cap with dvh only — classic `vh` overshoots the visible mobile viewport
  // (browser chrome), and `min(…, fit-content)` is dropped as invalid on some
  // WebKits, letting the sheet grow and push the handle off-screen.
  const bottomMaxHeight =
    drawerHeight === 'auto'
      ? '85dvh'
      : drawerHeight ?? (drawerFullHeight ? '100dvh' : '85dvh');
  const bottomDrawerFull = isBottom && drawerFullHeight;
  const bottomAutoHeight = isBottom && drawerHeight === 'auto' && !bottomDrawerFull;

  const drawerHeader = (
    <DrawerHeader
      className={cn(
        'shrink-0 sticky top-0 z-10 border-b bg-transparent px-4 py-2 text-start',
        DIALOG_SECTION_DIVIDER_CLASSES,
      )}
      dir={resolvedBodyDir}
    >
      <div
        className={cn(
          'flex gap-2',
          stackHeader
            ? 'flex-wrap items-start justify-between'
            : 'items-center justify-between',
        )}
      >
        <div
          className={cn(
            'flex min-w-0 flex-col gap-1.5 text-start',
            stackHeader && 'min-w-[min(100%,12rem)] flex-1',
          )}
        >
          <DrawerTitle className="text-start leading-snug">{title}</DrawerTitle>
          {description ? (
            typeof description === 'string' ? (
              <DrawerDescription className="text-start">{description}</DrawerDescription>
            ) : (
              <DrawerDescription asChild>
                <div className="text-start text-sm text-muted-foreground">{description}</div>
              </DrawerDescription>
            )
          ) : null}
        </div>
        {headerActions && (
          <div
            className={cn(
              'flex flex-wrap items-center justify-end gap-2',
              stackHeader ? 'ms-auto' : 'shrink-0',
            )}
          >
            {headerActions}
          </div>
        )}
      </div>
    </DrawerHeader>
  );

  const drawerBody = (
    <div
      dir={resolvedBodyDir}
      className={cn(
        'no-scrollbar min-h-0',
        // Auto panels shrink-wrap (`flex-auto`); when they hit the shell's
        // max-h-full, min-h-0 lets this body shrink and scroll.
        // Fixed-height bottoms fill remaining space with `basis-0`.
        isBottom && (bottomAutoHeight ? 'flex-auto' : 'flex-1 basis-0'),
        !isBottom && 'flex-1',
        bodyScrollable ? 'overflow-y-auto overscroll-contain' : 'overflow-y-hidden',
        bodyClassName,
      )}
      data-vaul-no-drag={showConfirmationOnClose || noDragOnContent ? '' : undefined}
    >
      {children}
    </div>
  );

  const topHandle = (
    <div className="mx-auto flex shrink-0 justify-center py-3">
      <div className="h-2 w-[100px] rounded-full bg-slate-200 dark:bg-slate-700" />
    </div>
  );

  const sideHandle = (
    <div
      className={cn(
        'flex shrink-0 items-center self-stretch px-1',
        isRTLLanguage ? 'order-last' : 'order-first',
      )}
    >
      <div className="h-20 w-2 rounded-full bg-slate-200 dark:bg-slate-700" />
    </div>
  );

  const useFloatingPanel = !bottomDrawerFull;

  const panelSurface = cn(
    'flex flex-col overflow-hidden',
    DIALOG_SURFACE_CLASSES,
    useFloatingPanel
      ? isBottom
        ? cn(SURFACE_RADIUS_TOP_CLASS_IMPORTANT, '!rounded-b-none')
        : SURFACE_RADIUS_CLASS_IMPORTANT
      : '!rounded-none',
    drawerPanelClassName,
    isBottom
      ? cn(
          'w-full',
          responsiveSheetActive ? 'mx-auto max-w-2xl' : undefined,
          bottomDrawerFull ? 'border-b-0' : undefined,
        )
      : 'h-full min-h-0 w-full',
  );

  const sideDrawerOuterPadding = !isBottom && useFloatingPanel ? 'p-2 sm:p-3' : undefined;
  const hasOuterPadding = Boolean(sideDrawerOuterPadding);
  const usePaddedDismissShell = hasOuterPadding && closeOnOutsideClick;

  const bottomPanel = (
    <div
      className={cn(
        panelSurface,
        'min-h-0 w-full',
        // Fixed / full sheets fill the capped DrawerContent.
        // Auto sheets shrink-wrap to content but never exceed the shell (`max-h-full`).
        bottomAutoHeight ? 'h-auto max-h-full' : 'h-full',
        responsiveSheetActive && 'max-h-[min(85dvh,calc(100dvh-2rem))]',
      )}
      style={
        !responsiveSheetActive && isBottom && !bottomAutoHeight
          ? {
              maxHeight: bottomMaxHeight,
              height: '100%',
            }
          : undefined
      }
    >
      {topHandle}
      {drawerHeader}
      {drawerBody}
    </div>
  );

  const sidePanel = (
    <div className={cn(panelSurface, showSideHandle ? 'flex-row' : 'flex-col')}>
      {showSideHandle ? sideHandle : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {drawerHeader}
        {drawerBody}
      </div>
    </div>
  );

  /** Auto bottom sheets: full capped shell + justify-end so short content stays
   * compact at the bottom while tall content hits max-h-full and scrolls inside.
   * Shell is pointer-events-none so empty space still dismisses via the overlay. */
  const wrapWithBottomAutoShell = (panel: React.ReactNode) => (
    <div
      className="pointer-events-auto flex h-full min-h-0 w-full flex-col justify-end overflow-hidden"
      onClick={closeOnOutsideClick ? handleBackdropDismiss : undefined}
      role="presentation"
    >
      <div
        className="pointer-events-auto flex min-h-0 max-h-full w-full flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {panel}
      </div>
    </div>
  );

  const wrapWithPaddedDismissShell = (panel: React.ReactNode) => {
    if (!usePaddedDismissShell) {
      return bottomAutoHeight ? wrapWithBottomAutoShell(panel) : panel;
    }

    return (
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col pointer-events-auto',
          isBottom ? 'justify-end' : 'h-full',
          sideDrawerOuterPadding,
        )}
        onClick={handleBackdropDismiss}
        role="presentation"
      >
        <div
          className={cn(
            'min-h-0',
            !isBottom && 'h-full',
            bottomAutoHeight && 'max-h-full overflow-hidden',
          )}
          onClick={(event) => event.stopPropagation()}
        >
          {panel}
        </div>
      </div>
    );
  };

  /** Side drawer opens from inline-start (LTR: left, RTL: right) or inline-end (LTR: right, RTL: left). */
  return (
    <>
    <Drawer
      key={drawerInstanceKey}
      open={open}
      onOpenChange={handleCloseRequest}
      direction={vaulDirection}
      // Freeze dismiss while close-confirm is up so drag/backdrop cannot
      // re-trigger confirm or leave the sheet in a minimized drag pose.
      dismissible={closeOnOutsideClick && !closeConfirmOpen}
      nested={nested}
      enableHistoryIntercept={enableHistoryIntercept && !closeConfirmOpen}
    >
      <DrawerContent
        elevated={elevated}
        elevatedStack={elevatedStack}
        overlayClassName={overlayClassName}
        overlayOnClick={closeOnOutsideClick ? handleBackdropDismiss : undefined}
        className={cn(
          // Force-clear DrawerContent defaults — twMerge keeps `dark:bg-*` /
          // `dark:border-*` when only light `bg-transparent` / `border-0` are set,
          // which paints a full-height shell behind auto-height bottom panels.
          'flex flex-col !rounded-none !border-0 !bg-transparent p-0 !shadow-none',
          'dark:!border-transparent dark:!bg-transparent',
          '[&>button]:z-20 **:data-drawer-handle:hidden',
          !elevated && 'z-126',
          (usePaddedDismissShell || bottomAutoHeight) && 'pointer-events-none',
          isBottom
            ? cn(
                'inset-x-0 bottom-0 top-auto mt-0 w-full max-w-full overflow-hidden',
                'min-h-0',
              )
            : cn(
                'inset-y-0 mt-0 h-full w-full max-w-full !bg-transparent p-0 dark:!bg-transparent',
                attachStart
                  ? (isRTLLanguage ? 'right-0 left-auto' : 'left-0 right-auto')
                  : (isRTLLanguage ? 'left-0 right-auto' : 'right-0 left-auto'),
              ),
          resolvedDrawerClassName,
        )}
        style={
          isBottom && !responsiveSheetActive
            ? {
                maxHeight: bottomMaxHeight,
                // Always use a definite capped height so flex body scrolling works.
                // Auto sheets still look compact via the justify-end shell.
                height: bottomDrawerFull ? '100dvh' : bottomMaxHeight,
              }
            : undefined
        }
      >
        {isBottom
          ? wrapWithPaddedDismissShell(bottomPanel)
          : wrapWithPaddedDismissShell(sidePanel)}
      </DrawerContent>
    </Drawer>
    {closeConfirmNode}
    </>
  );
};

DrawerDialog.displayName = 'DrawerDialog';
