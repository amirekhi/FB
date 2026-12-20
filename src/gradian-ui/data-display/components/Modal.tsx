// Modal Component

'use client';

import { Button } from '@/components/ui/button';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { Maximize2, Minimize2 } from 'lucide-react';
import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { cn } from '../../shared/utils';
import { ModalProps } from '../types';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { Badge } from '@/gradian-ui/form-builder/form-elements/components/Badge';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import {
  DIALOG_SECTION_DIVIDER_CLASSES,
  DIALOG_SURFACE_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';
import {
  FORM_MODAL_HEADER,
  FORM_MODAL_HEADER_DESCRIPTION,
  FORM_MODAL_HEADER_TITLE,
} from '@/gradian-ui/form-builder/utils/form-chrome-styles';

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  headerIcon,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnOutsideClick = false,
  actions,
  className,
  hideDialogHeader = false,
  hideCloseButton = false,
  closeDisabled = false,
  footerLeftActions,
  footerStart,
  headerActions,
  enableMaximize,
  defaultMaximized,
  onMaximizeChange,
  enableCopy = false,
  copyContent,
  headerBadges = [],
  fillBodyHeight = false,
  bodyClassName,
  responsiveFullScreen = false,
  overlayClassName,
  elevated,
  elevatedStack: elevatedStackProp,
  stackAboveElevatedDrawer = false,
  dialogExtras,
  ...props
}) => {
  const elevatedResolved =
    elevated ?? (stackAboveElevatedDrawer ? true : undefined);
  const elevatedStack: 1 | 2 | 3 | 4 | undefined =
    elevatedStackProp ?? (stackAboveElevatedDrawer ? 2 : undefined);
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const closeButtonLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);

  const [isMaximized, setIsMaximized] = React.useState<boolean>(!!defaultMaximized);

  // Re-open at the initial size (not leftover maximize/minimize from last session).
  React.useEffect(() => {
    if (!isOpen) {
      setIsMaximized(!!defaultMaximized);
    }
  }, [isOpen, defaultMaximized]);

  React.useEffect(() => {
    if (typeof onMaximizeChange === 'function') {
      onMaximizeChange(isMaximized);
    }
  }, [isMaximized, onMaximizeChange]);

  const isMaximizedView = Boolean(enableMaximize && isMaximized);
  /** Absolute Dialog X is shown unless explicitly hidden. */
  const dialogCloseHidden = Boolean(hideCloseButton);
  /** Keep header actions + maximize in the absolute cluster beside Dialog close. */
  const pinHeaderActionsBesideClose = Boolean(headerActions);
  const showEndActionCluster = Boolean(enableMaximize || headerActions);

  const modalClasses = cn(
    hideDialogHeader
      ? cn(
          'border-0 shadow-none overflow-hidden rounded-none h-full w-full',
          'bg-linear-to-b from-white to-slate-50/90 dark:from-[#111113] dark:to-[#09090b]',
        )
      : cn(
        DIALOG_SURFACE_CLASSES,
        'overflow-hidden h-full w-full min-w-0',
        // Keep corners rounded on desktop; square when edge-to-edge (mobile / maximized).
        responsiveFullScreen && !isMaximizedView
          ? 'max-lg:rounded-none lg:rounded-[1.75rem]'
          : isMaximizedView
            ? 'rounded-none'
            : 'rounded-none lg:rounded-[1.75rem]',
        // When not maximized, use default max size (caller className can override)
        !isMaximizedView && 'lg:max-h-[90vh] lg:max-w-[90vw]',
      ),
    'mx-0', // No margin on mobile, margin on desktop
    // Column flex packs children from the top. Must beat DialogContent `lg:grid`
    // (grid + tall height stretches rows and leaves a gap under the header).
    // Prefer stretch packing so body/form stay full width (content-start can pack
    // a shrink-to-fit track to the inline-start side in RTL).
    // `!flex` is required — shared `cn` does not twMerge, so plain `flex` loses to `grid`.
    '!flex !flex-col !items-stretch !justify-start !content-stretch !gap-0',
    // Pull the header closer to the dialog top edge (DialogContent defaults to p-4/p-6).
    !hideDialogHeader && !isMaximizedView && '!pt-1.5 sm:!pt-2',
    fillBodyHeight &&
      !isMaximizedView &&
      (responsiveFullScreen
        ? cn(
            'max-lg:!inset-0 max-lg:!h-dvh max-lg:!max-h-dvh max-lg:!w-full max-lg:!max-w-none',
            'max-lg:!translate-x-0 max-lg:!translate-y-0 max-lg:!rounded-none max-lg:!p-0 max-lg:!gap-0',
            'lg:h-[90dvh] lg:max-h-[90dvh] lg:w-full lg:max-w-[95vw]',
            'lg:!flex lg:!flex-col lg:!items-stretch lg:!justify-start lg:!content-stretch',
            'lg:!top-4 lg:!translate-y-0 lg:!gap-0 lg:!p-3 lg:!pt-2',
          )
        : cn(
            'h-[90dvh] max-h-[90dvh] w-full max-w-[96vw] sm:max-w-[95vw] lg:max-w-[90vw]',
            '!flex !flex-col !items-stretch !justify-start !content-stretch !gap-0',
            'sm:!top-4 sm:!translate-y-0',
            '!p-3 !pt-2',
          )),
    // Caller className after base sizing so non-size styles (borders, etc.) apply.
    className,
    // Maximized must win over caller max-width / padding (e.g. ChatMessage `lg:max-w-5xl`).
    // Without this, fullScreen `max-w-none` loses to caller classes and RTL leaves a
    // large empty gutter on the inline-start side while the shell hugs the end.
    isMaximizedView &&
      '!inset-0 !h-dvh !max-h-dvh !w-full !max-w-none !translate-x-0 !translate-y-0 !rounded-none !gap-0 !p-2 sm:!p-3',
  );

  // Always render DialogTitle for accessibility (Radix UI requirement)
  // Hide it visually when hideDialogHeader is true
  const titleContent = title || 'Dialog';

  const handleOpenChange = React.useCallback(
    (open: boolean) => {
      if (!open) {
        if (closeDisabled) {
          return;
        }
        onClose();
      }
    },
    [closeDisabled, onClose],
  );

  // Unmount when closed so DialogContent stack depth stays correct for nested dialogs.
  // Back-button intercept lives on Dialog root (same onOpenChange → onClose path,
  // including FormModal unsaved confirmation).
  if (!isOpen) {
    return null;
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        {...props}
        className={modalClasses}
        overlayClassName={overlayClassName}
        hideCloseButton={hideCloseButton}
        closeDisabled={closeDisabled}
        // Maximized must use the true fullscreen flex layout. Leaving
        // `responsiveFullScreen` on keeps `lg:grid` + shrink-to-fit width, which
        // makes the body look like a narrow/compact column inside a large shell.
        fullScreen={isMaximizedView}
        responsiveFullScreen={responsiveFullScreen && !isMaximizedView}
        // Explicitly mark that this dialog intentionally has no description
        // when `description` is undefined, to satisfy accessibility checks
        // expecting either a Description or aria-describedby={undefined}.
        aria-describedby={description ? (props as any)["aria-describedby"] : undefined}
        onInteractOutside={(e) => {
          const target =
            e.detail?.originalEvent?.target instanceof Element
              ? e.detail.originalEvent.target
              : e.target;
          if (
            target instanceof Element &&
            target.closest(
              '[data-radix-select-content], [data-radix-popper-content-wrapper], [data-radix-popover-content], [role="listbox"], [data-sticky-draggable-surface]',
            )
          ) {
            // Portaled Select / Popover / sticky panels live outside DialogContent; don't treat as outside dismiss.
            e.preventDefault();
            return;
          }
          if (!closeOnOutsideClick) {
            e.preventDefault();
          }
        }}
        onPointerDownOutside={(e) => {
          const target =
            e.detail?.originalEvent?.target instanceof Element
              ? e.detail.originalEvent.target
              : e.target;
          if (
            target instanceof Element &&
            target.closest(
              '[data-radix-select-content], [data-radix-popper-content-wrapper], [data-radix-popover-content], [role="listbox"], [data-sticky-draggable-surface]',
            )
          ) {
            e.preventDefault();
            return;
          }
          if (!closeOnOutsideClick) {
            e.preventDefault();
          }
        }}
        onFocusOutside={(e) => {
          const focused =
            e.detail?.originalEvent?.target instanceof Element
              ? e.detail.originalEvent.target
              : e.target;
          if (
            focused instanceof Element &&
            focused.closest('[data-sticky-draggable-surface]')
          ) {
            // Sticky list/float is portaled to body; keep focus so response fields stay editable.
            e.preventDefault();
          }
        }}
        // Keep elevation last so caller rest props cannot clobber nesting z-index.
        elevated={elevatedResolved}
        elevatedStack={elevatedStack}
      >
        {hideDialogHeader ? (
          // Visually hidden title for accessibility (no layout impact)
          <DialogTitle className="sr-only absolute w-0 h-0 overflow-hidden pointer-events-none">
            {titleContent}
          </DialogTitle>
        ) : (title || description || headerIcon || headerActions || enableMaximize || (enableCopy && copyContent !== undefined && copyContent !== null) || headerBadges.length > 0) && (
          <DialogHeader className={cn(
            FORM_MODAL_HEADER,
            // Keep header→body flush (DialogHeader used to ship mb-2; cn does not twMerge).
            '!mb-0',
            // Clear absolute close / maximize so the header border sits below the buttons
            // (short headers previously drew border-b through the maximize control).
            enableMaximize || showEndActionCluster
              ? 'min-h-12 !pt-2 !pb-3'
              : description
                ? 'max-sm:!pb-1 !pb-1.5'
                : '!pb-1',
            // Extra end padding clears the absolute close / maximize / header-action cluster.
            pinHeaderActionsBesideClose
              ? enableMaximize
                ? 'pe-40 sm:pe-44'
                : dialogCloseHidden
                  ? 'pe-14 sm:pe-16'
                  : 'pe-28 sm:pe-32'
              : enableMaximize
                ? 'pe-24 sm:pe-28'
                : dialogCloseHidden
                  ? 'pe-3 sm:pe-4'
                  : 'pe-12 sm:pe-14',
          )}>
            <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <div className="flex w-full min-w-0 flex-1 items-center gap-2 pe-1 text-start sm:gap-2.5 sm:pe-0">
                {headerIcon ? (
                  <div className="shrink-0 self-center">{headerIcon}</div>
                ) : null}
                <div
                  className={cn(
                    'flex min-w-0 flex-1 flex-col',
                    description ? 'max-sm:gap-0 gap-1' : 'gap-0',
                  )}
                >
                  {title && (
                    <DialogTitle className={FORM_MODAL_HEADER_TITLE}>
                      {title}
                    </DialogTitle>
                  )}
                  {description && (
                    <DialogDescription className={FORM_MODAL_HEADER_DESCRIPTION}>
                      {description}
                    </DialogDescription>
                  )}
                </div>
              </div>
              {!isMaximizedView &&
                ((enableCopy && copyContent !== undefined && copyContent !== null) ||
                  headerBadges.length > 0) && (
                <div className="flex max-w-full min-w-0 flex-wrap items-center justify-start gap-1.5 sm:ms-auto sm:max-w-[min(100%,28rem)] sm:justify-end sm:gap-2">
                  {headerBadges.length > 0 && (
                    <>
                      {headerBadges.filter(Boolean).map((badge) => (
                        <Badge key={badge.id} size="sm" color={badge.color || 'cyan'}>
                          {badge.icon && <IconRenderer iconName={badge.icon} className="h-3 w-3 me-1" />}
                          {badge.label}
                        </Badge>
                      ))}
                    </>
                  )}
                  {enableCopy && copyContent !== undefined && copyContent !== null && (
                    <CopyContent content={copyContent} className="h-8 w-8" />
                  )}
                </div>
              )}
            </div>
          </DialogHeader>
        )}
        {/* Maximize (+ optional header actions) sit beside Dialog close — same top/end rhythm. */}
        {showEndActionCluster ? (
          <div
            className={cn(
              // Match Dialog close (`top-3`) and keep controls fully above the header border.
              'pointer-events-auto absolute top-3 z-[60] flex h-8 items-center gap-1.5',
              // When the Dialog X is hidden, park actions on the end edge (not inset for a missing close).
              dialogCloseHidden ? 'end-3' : 'end-12 sm:end-[3.25rem]',
            )}
          >
            {headerActions}
            {enableMaximize ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="hidden h-8 w-8 shrink-0 lg:inline-flex"
                onClick={() => setIsMaximized((prev) => !prev)}
                aria-label={isMaximized ? 'Restore dialog size' : 'Maximize dialog'}
                title={isMaximized ? 'Restore dialog size' : 'Maximize dialog'}
              >
                {isMaximized ? (
                  <Minimize2 className="h-4 w-4" aria-hidden />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden />
                )}
              </Button>
            ) : null}
          </div>
        ) : null}
        {actions && (
          <div className={cn('shrink-0 border-b bg-transparent px-4 py-1.5 sm:px-6 sm:py-2', DIALOG_SECTION_DIVIDER_CLASSES)}>
            {actions}
          </div>
        )}
        <div
          data-scroll-container={fillBodyHeight ? undefined : 'form-modal-body'}
          className={cn(
            'min-h-0 flex-1',
            fillBodyHeight
              ? 'flex w-full min-w-0 flex-col items-stretch justify-start overflow-x-auto overflow-y-hidden'
              : 'overflow-x-auto overflow-y-auto',
            hideDialogHeader
              ? cn('w-full px-1 pt-0 md:px-2', showCloseButton ? 'pb-2' : 'pb-0')
              : cn('w-full px-1 pt-0 md:px-2', showCloseButton ? 'pb-2' : 'pb-0'),
            bodyClassName,
          )}
        >
          {children}
        </div>
        {dialogExtras}
        {showCloseButton ? (
          <div
            data-gradian-modal-footer="true"
            className={cn(
              'flex w-full flex-wrap items-center justify-end gap-2 px-6 pb-4 pt-2 border-t shrink-0',
              DIALOG_SECTION_DIVIDER_CLASSES,
            )}
          >
            {footerStart ? (
              <div className="order-first min-w-0 basis-full text-start sm:order-none sm:me-auto sm:basis-auto sm:flex-1">
                {footerStart}
              </div>
            ) : null}
            <Button
              variant="outline"
              className="rounded-full px-5"
              onClick={onClose}
              disabled={closeDisabled}
            >
              {closeButtonLabel}
            </Button>
            {footerLeftActions && (
              <div className="flex items-center gap-2">
                {footerLeftActions}
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

Modal.displayName = 'Modal';
