'use client';

import React from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { getT } from '@/gradian-ui/shared/utils/translation-utils';
import { usePresentationSliderContext } from '../contexts/PresentationSliderContext';
import { PresentationSliderContent } from './PresentationSliderContent';
import { PresentationSliderToolbar } from './PresentationSliderToolbar';
import { PresentationSliderPageNavigation } from './PresentationSliderPageNavigation';
import {
  isSeamlessCardStyle,
  SEAMLESS_PRESENTATION_SURFACE_CLASS,
} from '../utils/deck-theme';

export function PresentationSliderDialog() {
  const {
    deck,
    isMaximized,
    setIsMaximized,
    requestExitMaximized,
    exitConfirmOpen,
    confirmExitMaximized,
    cancelExitMaximized,
    showToolbar,
    showPageNavigation,
    pageNavigationOpen,
    themeStyle,
    direction,
    lang,
    fallbackLang,
  } = usePresentationSliderContext();

  const showNav = showPageNavigation && pageNavigationOpen;
  const seamless = isSeamlessCardStyle(deck.deck.theme);

  return (
    <>
      <Dialog
        open={isMaximized}
        onOpenChange={(open) => {
          if (open) {
            setIsMaximized(true);
            return;
          }
          // Esc / dismiss — confirm before leaving presentation.
          requestExitMaximized();
        }}
      >
        <DialogContent
          hideCloseButton
          elevated
          elevatedStack={4}
          overlayClassName="bg-black/80 backdrop-blur-sm"
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            requestExitMaximized();
          }}
          onPointerDownOutside={(e) => {
            e.preventDefault();
          }}
          className={cn(
            '!fixed !inset-0 !left-0 !top-0 !m-0 !flex !h-[100dvh] !max-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 flex-col overflow-hidden rounded-none border-0 shadow-none data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-top-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100',
            seamless
              ? cn(
                  'gap-0 p-0 text-slate-900 dark:text-slate-50',
                  SEAMLESS_PRESENTATION_SURFACE_CLASS,
                )
              : 'gap-5 p-2 text-white sm:p-4',
          )}
          style={{
            ...themeStyle,
            display: 'flex',
            flexDirection: 'column',
            position: 'fixed',
            inset: 0,
            margin: 0,
            width: '100vw',
            height: '100dvh',
            maxHeight: '100dvh',
            transform: 'none',
            top: 0,
            left: 0,
          }}
          dir={direction}
        >
          <DialogTitle className="sr-only">{deck.deck.title}</DialogTitle>
          {showToolbar ? (
            <div className={cn(seamless && 'px-2 pt-1 sm:px-3 sm:pt-1.5')}>
              <PresentationSliderToolbar allowFullscreen={false} />
            </div>
          ) : null}
          <div
            className={cn(
              'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl',
              seamless && 'mx-2 sm:mx-3',
            )}
          >
            <PresentationSliderContent />
          </div>
          {showNav ? (
            <div className={cn(seamless ? 'px-2 pb-2 pt-2 sm:px-3 sm:pb-3 sm:pt-3' : 'pt-1')}>
              <PresentationSliderPageNavigation />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmationMessage
        isOpen={exitConfirmOpen}
        onOpenChange={(open) => {
          if (!open) cancelExitMaximized();
        }}
        elevated
        elevatedStack={4}
        variant="warning"
        showSwipe
        overlayClassName={cn(
          // Frost the live presentation behind exit confirm (stronger than default dialog dim).
          '!bg-slate-950/45 !backdrop-blur-xl dark:!bg-black/60',
          'max-lg:!bg-slate-950/55 max-lg:!backdrop-blur-2xl',
        )}
        title={getT(TRANSLATION_KEYS.DASHBOARD_PRESENTATION_EXIT_TITLE, lang, fallbackLang)}
        message={getT(TRANSLATION_KEYS.DASHBOARD_PRESENTATION_EXIT_MESSAGE, lang, fallbackLang)}
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, lang, fallbackLang),
            variant: 'outline',
            action: cancelExitMaximized,
          },
          {
            label: getT(TRANSLATION_KEYS.BUTTON_EXIT, lang, fallbackLang),
            variant: 'default',
            icon: 'LogOut',
            action: confirmExitMaximized,
          },
        ]}
      />
    </>
  );
}
