'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { AlertTriangle, Info, Loader2, X, XCircle } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';
import { useDialogBackHandler } from '@/gradian-ui/shared/contexts/DialogContext';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { SwipeButton } from './SwipeButton';
import { triggerNotification } from '@/gradian-ui/shared/haptic-utils';
import { matchesHardConfirmationPhrase } from '../utils/confirmation-hard-confirm.util';

/**
 * Title/message can be a plain string or inline translations:
 * - string: "Delete Item"
 * - array: [{"en": "Delete Item"}, {"fa": "حذف آیتم"}]
 * - object: {"en": "Delete Item", "fa": "حذف آیتم"}
 */
export type TranslatableText = string | Array<Record<string, string>> | Record<string, string>;

function resolveTranslatable(
  value: TranslatableText | undefined,
  lang: string,
  defaultLang: string,
  fallback: string
): string {
  if (value == null) return fallback;
  if (typeof value === 'string') return value;
  const merged: Record<string, string> = {};
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (entry && typeof entry === 'object') {
        for (const [l, v] of Object.entries(entry)) {
          if (v != null && String(v).trim() !== '') merged[l] = String(v).trim();
        }
      }
    }
  } else if (typeof value === 'object') {
    for (const [l, v] of Object.entries(value)) {
      if (v != null && String(v).trim() !== '') merged[l] = String(v).trim();
    }
  }
  if (merged[lang]) return merged[lang];
  if (merged[defaultLang]) return merged[defaultLang];
  const first = Object.values(merged).find(Boolean);
  return first ?? fallback;
}

function isTranslatableMessage(
  message: string | React.ReactNode | TranslatableText
): message is TranslatableText {
  if (typeof message === 'string') return true;
  if (React.isValidElement(message)) return false;
  if (Array.isArray(message)) {
    return message.length > 0 && message.every(
      (item) => typeof item === 'object' && item !== null && !React.isValidElement(item) && Object.values(item).every((v) => typeof v === 'string')
    );
  }
  if (typeof message === 'object' && message !== null) {
    return Object.values(message).every((v) => typeof v === 'string');
  }
  return false;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return value != null && typeof (value as { then?: unknown }).then === 'function';
}

export interface ConfirmationButton {
  label: string;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'gradient';
  icon?: string; // Icon name for IconRenderer
  /** Prefer returning a Promise for async work so the dialog can unlock on failure. */
  action: () => void | Promise<void>;
  disabled?: boolean;
  /**
   * When true, show a spinner on this button and lock the dialog.
   * Destructive actions also auto-lock on click until the dialog closes (or a returned Promise settles).
   */
  loading?: boolean;
  className?: string;
}

export interface ConfirmationMessageProps {
  /**
   * Whether the dialog is open
   */
  isOpen: boolean;
  /**
   * Callback when dialog state changes
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Title: plain string or inline translations (array of {lang: text} or object {lang: text})
   */
  title: TranslatableText;
  /**
   * Optional subtitle: plain string or inline translations
   */
  subtitle?: TranslatableText;
  /**
   * Main message: plain string, React node, or inline translations
   */
  message: string | React.ReactNode | TranslatableText;
  /**
   * Array of buttons. Default: [{ label: 'Cancel', variant: 'outline', action: closes dialog }]
   */
  buttons?: ConfirmationButton[];
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Semantic tone — drives quiet icon + surface tint (info ≈ default). */
  variant?: 'default' | 'info' | 'warning' | 'destructive';
  /**
   * When true, renders a swipe-to-confirm control instead of footer buttons.
   * The primary action is taken from the last button in the buttons array.
   */
  showSwipe?: boolean;
  /**
   * Radix `Dialog` modal mode. Defaults to `false` so this layer can open on top of another
   * dialog/drawer without nested focus-trap deadlocks (a common cause of a frozen “loading” UI).
   * Set to `true` when this is the only blocking layer and outside interaction must be fully trapped.
   */
  radixModal?: boolean;
  /**
   * Optional gap utility class for footer actions (e.g. "gap-1").
   * Defaults to "gap-2".
   */
  buttonsGapClassName?: string;
  /**
   * Render above elevated drawers / portaled sticky panels.
   * Omit to inherit from the nearest elevated Dialog host (e.g. FormModal / timeline).
   * Pass `false` only to force the base (non-elevated) layer.
   */
  elevated?: boolean;
  /** Stack tier when elevated (4 = above AiAgentDialog / nested elevated modals). Omit to inherit host+1. */
  elevatedStack?: 1 | 2 | 3 | 4;
  /** Optional overlay classes (merged after the default frost barrier). */
  overlayClassName?: string;
  /**
   * When set, user must type this exact string (trimmed) before the primary confirm action is enabled.
   */
  hardConfirmationMessage?: string;
}

export const ConfirmationMessage: React.FC<ConfirmationMessageProps> = ({
  isOpen,
  onOpenChange,
  title: titleProp,
  subtitle: subtitleProp,
  message: messageProp,
  buttons,
  size = 'md',
  className,
  variant = 'default',
  showSwipe = false,
  radixModal = false,
  buttonsGapClassName = 'gap-2',
  elevated,
  elevatedStack,
  overlayClassName,
  hardConfirmationMessage,
}) => {
  const [hardConfirmInput, setHardConfirmInput] = React.useState('');
  const [actionPending, setActionPending] = React.useState(false);
  const [pendingButtonIndex, setPendingButtonIndex] = React.useState<number | null>(null);
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();

  const onOpenChangeRef = React.useRef(onOpenChange);
  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const notifyOpenChange = React.useCallback((open: boolean) => {
    onOpenChangeRef.current?.(open);
  }, []);

  const handleClose = React.useCallback(() => {
    if (actionPending) return;
    onOpenChangeRef.current?.(false);
  }, [actionPending]);

  /**
   * Radix fires spurious `onOpenChange(false)` when this layer opens above another
   * dialog. Only forward explicit closes (buttons, X, back handler) — not Radix dismiss.
   */
  const handleDialogOpenChange = React.useCallback((open: boolean) => {
    if (open) notifyOpenChange(true);
  }, [notifyOpenChange]);

  const dialogBackHandlerId = React.useId().replace(/:/g, '');
  useDialogBackHandler(isOpen, handleClose, 'dialog', `confirmation-message-${dialogBackHandlerId}`);

  React.useEffect(() => {
    if (!isOpen) {
      setHardConfirmInput('');
      setActionPending(false);
      setPendingButtonIndex(null);
    }
  }, [isOpen]);

  const canHardConfirm = matchesHardConfirmationPhrase(hardConfirmInput, hardConfirmationMessage);

  const title = resolveTranslatable(titleProp, language, defaultLang, typeof titleProp === 'string' ? titleProp : '');
  const subtitle = subtitleProp != null ? resolveTranslatable(subtitleProp, language, defaultLang, typeof subtitleProp === 'string' ? subtitleProp : '') : '';
  const resolvedMessage = isTranslatableMessage(messageProp)
    ? resolveTranslatable(messageProp, language, defaultLang, typeof messageProp === 'string' ? messageProp : '')
    : messageProp;

  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const hasCustomButtons = Boolean(buttons && buttons.length > 0);
  /** Last custom button when provided; avoid merging default cancel into an array read during render (react-hooks/refs). */
  const swipePrimaryFromProps = hasCustomButtons ? buttons![buttons!.length - 1] : null;
  const swipeLabel = swipePrimaryFromProps?.label ?? cancelLabel;

  const withHardConfirmDisabled = React.useCallback(
    (button: ConfirmationButton, index: number): ConfirmationButton => {
      if (!hardConfirmationMessage?.trim()) return button;
      const isPrimary = hasCustomButtons && index === buttons!.length - 1;
      if (!isPrimary) return button;
      return { ...button, disabled: button.disabled || !canHardConfirm };
    },
    [hardConfirmationMessage, hasCustomButtons, buttons, canHardConfirm],
  );

  const runButtonAction = React.useCallback(
    async (button: ConfirmationButton, index: number) => {
      const gated = withHardConfirmDisabled(button, index);
      if (actionPending || gated.disabled) return;

      const result = button.action();
      const thenable = isThenable(result);
      // Destructive / explicit loading: lock until dialog closes (covers fire-and-forget).
      // Promise-returning actions: also lock, then unlock after settle if dialog stays open.
      const lockDialog =
        thenable || button.loading === true || button.variant === 'destructive';

      if (lockDialog) {
        setActionPending(true);
        setPendingButtonIndex(index);
      }

      if (!thenable) {
        // Sync confirms often close via their own action (setIsOpen(false)). Unlock on the
        // next tick so a stuck lock cannot freeze the dialog if the caller leaves it open.
        queueMicrotask(() => {
          setActionPending(false);
          setPendingButtonIndex(null);
        });
        return;
      }

      try {
        await result;
        // Close after a successful async confirm so toasts aren't trapped under the overlay
        // and the dialog cannot stay open if the caller forgets to clear open state.
        notifyOpenChange(false);
      } catch {
        // Caller owns error UI; unlock so the user can retry or cancel.
      } finally {
        setActionPending(false);
        setPendingButtonIndex(null);
      }
    },
    [actionPending, withHardConfirmDisabled, notifyOpenChange],
  );

  const runSwipePrimaryAction = () => {
    if (actionPending) return;
    if (swipePrimaryFromProps) {
      const index = hasCustomButtons ? buttons!.length - 1 : 0;
      void runButtonAction(swipePrimaryFromProps, index);
      return;
    }
    handleClose();
  };

  const sizeClasses = {
    sm: 'w-[min(19rem,88vw)] max-w-sm lg:w-full lg:max-w-md',
    md: 'w-[min(21rem,88vw)] max-w-sm lg:w-full lg:max-w-md',
    lg: 'w-[min(24rem,90vw)] max-w-md lg:w-full lg:max-w-xl',
  };
  /** Compact centered confirm on mobile; restore size caps from lg up. */
  const responsiveSwipeSizeClasses = {
    sm: 'w-[min(19rem,88vw)] max-w-sm lg:w-auto lg:max-w-md',
    md: 'w-[min(21rem,88vw)] max-w-sm lg:w-auto lg:max-w-md',
    lg: 'w-[min(24rem,90vw)] max-w-md lg:w-auto lg:max-w-xl',
  };

  const mapButtonVariantToSwipeVariant = (
    buttonVariant?: ConfirmationButton['variant']
  ): 'default' | 'success' | 'warning' | 'error' => {
    if (buttonVariant === 'destructive') return 'error';
    if (buttonVariant === 'outline' || buttonVariant === 'secondary') return 'warning';
    return 'default';
  };
  const swipeVariant = mapButtonVariantToSwipeVariant(swipePrimaryFromProps?.variant);
  const VARIANT_TONE = {
    default: {
      // Fully opaque — never let parent dialog / page bleed through.
      shell: 'border-slate-200/80 !bg-white !opacity-100 dark:border-white/[0.08] dark:!bg-[#111113]',
      iconWrap: 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400',
      Icon: Info,
      swipeIcon: 'Save' as const,
    },
    info: {
      shell:
        'border-sky-200 !bg-sky-50 !opacity-100 dark:border-sky-400/30 dark:!bg-[#0f1720]',
      iconWrap: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200',
      Icon: Info,
      swipeIcon: 'Info' as const,
    },
    warning: {
      shell:
        'border-amber-200 !bg-amber-50 !opacity-100 dark:border-amber-400/30 dark:!bg-[#1a1610]',
      iconWrap: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-200',
      Icon: AlertTriangle,
      swipeIcon: 'AlertTriangle' as const,
    },
    destructive: {
      shell:
        'border-rose-200 !bg-rose-50 !opacity-100 dark:border-rose-400/30 dark:!bg-[#1a1114]',
      iconWrap: 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-200',
      Icon: XCircle,
      swipeIcon: 'RotateCcw' as const,
    },
  } as const;
  const tone = VARIANT_TONE[variant];
  const StatusIcon = tone.Icon;
  const swipeIcon = swipePrimaryFromProps?.icon ?? tone.swipeIcon;

  const blockOutsideDismiss = !radixModal;
  const externalLoading = Boolean(buttons?.some((b) => b.loading));
  const dialogLocked = actionPending || externalLoading;

  const softButtonClass = (buttonVariant?: ConfirmationButton['variant']) => {
    if (buttonVariant === 'destructive') {
      return 'h-9 rounded-full border-0 bg-rose-600 px-4 text-sm font-medium text-white shadow-none hover:bg-rose-700 focus-visible:ring-rose-500/30 dark:bg-rose-600 dark:hover:bg-rose-500';
    }
    if (buttonVariant === 'outline' || buttonVariant === 'secondary' || buttonVariant === 'ghost') {
      return 'h-9 rounded-full border-slate-200/80 bg-white px-4 text-sm font-medium text-slate-700 shadow-none hover:bg-slate-50 dark:border-white/10 dark:bg-[#18181b] dark:text-slate-200 dark:hover:bg-white/[0.06]';
    }
    return 'h-9 rounded-full px-4 text-sm font-medium shadow-none';
  };

  const renderActionButton = (button: ConfirmationButton, index: number) => {
    const gated = withHardConfirmDisabled(button, index);
    const isLoading =
      button.loading === true || pendingButtonIndex === index;
    const disabled = Boolean(gated.disabled || dialogLocked);
    return (
      <Button
        key={index}
        variant={button.variant || 'default'}
        onClick={() => void runButtonAction(button, index)}
        disabled={disabled}
        aria-busy={isLoading}
        className={cn(softButtonClass(button.variant), button.className)}
        type="button"
      >
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" aria-hidden />
        ) : button.icon ? (
          <IconRenderer iconName={button.icon} className="h-3.5 w-3.5 me-1.5" />
        ) : null}
        {button.label}
      </Button>
    );
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleDialogOpenChange}
      modal={radixModal}
      // Back is handled by useDialogBackHandler — this Dialog ignores
      // Radix onOpenChange(false) to avoid spurious dismiss over parent modals.
      enableHistoryIntercept={false}
    >
      <DialogContent
        className={cn(
          'min-w-0 overflow-hidden gap-0 !rounded-2xl border p-4 shadow-[0_24px_64px_-28px_rgba(15,23,42,0.45)] md:p-5',
          'dark:shadow-[0_24px_64px_-28px_rgba(0,0,0,0.65)]',
          tone.shell,
          showSwipe ? responsiveSwipeSizeClasses[size] : sizeClasses[size],
          className
        )}
        elevated={elevated}
        elevatedStack={elevatedStack}
        hideCloseButton
        overlayClassName={cn(
          // Non-modal confirms still need a hard barrier + frost over the parent dialog.
          // Important beats DialogOverlay's default `bg-black/60` (same specificity otherwise).
          'pointer-events-auto',
          '!bg-slate-950/45 !backdrop-blur-xl !backdrop-saturate-150',
          'supports-[backdrop-filter]:!bg-slate-950/35',
          'max-lg:!bg-slate-950/55 max-lg:!backdrop-blur-2xl max-lg:supports-[backdrop-filter]:!bg-slate-950/40',
          'dark:!bg-black/55 dark:supports-[backdrop-filter]:!bg-black/45',
          overlayClassName,
        )}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          if (dialogLocked) return;
          handleClose();
        }}
        onInteractOutside={blockOutsideDismiss ? (e) => e.preventDefault() : undefined}
        onPointerDownOutside={blockOutsideDismiss ? (e) => e.preventDefault() : undefined}
        {...(!subtitle ? { 'aria-describedby': undefined } : {})}
      >
        <button
          type="button"
          onClick={handleClose}
          disabled={dialogLocked}
          className="absolute end-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-black/[0.04] hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:pointer-events-none disabled:opacity-40 dark:text-slate-500 dark:hover:bg-white/[0.06] dark:hover:text-slate-200 dark:focus-visible:ring-white/20"
          aria-label={cancelLabel}
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <DialogHeader className="mb-0 space-y-1 border-0 pb-0 pe-8">
          <div className="flex items-start gap-2.5">
            <span
              className={cn(
                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                tone.iconWrap,
              )}
              aria-hidden
            >
              <StatusIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {title}
              </DialogTitle>
              {subtitle ? (
                <DialogDescription className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {subtitle}
                </DialogDescription>
              ) : null}
            </div>
          </div>
        </DialogHeader>

        <div className="min-w-0 max-w-full space-y-3 overflow-hidden pt-2.5 pb-4 text-slate-600 dark:text-slate-300">
          {typeof resolvedMessage === 'string' ? (
            <p className="max-w-full min-w-0 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-500 [overflow-wrap:anywhere] dark:text-slate-400">
              {resolvedMessage}
            </p>
          ) : (
            resolvedMessage
          )}
          {hardConfirmationMessage?.trim() ? (
            <div className="space-y-1.5">
              <Label htmlFor="hard-confirmation-input" className="text-xs text-slate-500">
                Type <span className="font-mono font-medium text-slate-700 dark:text-slate-200">{hardConfirmationMessage}</span> to confirm
              </Label>
              <Input
                id="hard-confirmation-input"
                value={hardConfirmInput}
                onChange={(e) => setHardConfirmInput(e.target.value)}
                className="h-9 rounded-xl font-mono text-sm"
                autoComplete="off"
                spellCheck={false}
                disabled={dialogLocked}
              />
            </div>
          ) : null}
        </div>

        <DialogFooter className={cn('gap-2 sm:gap-2', buttonsGapClassName)}>
          {showSwipe ? (
            <div className="w-full">
              {/* Mobile / tablet: same full-width swipe used by FormModal and other confirms */}
              <div className="flex w-full justify-center lg:hidden">
                <SwipeButton
                  config={{
                    variant: swipeVariant,
                    icon: dialogLocked ? 'Loader2' : swipeIcon,
                    text: swipeLabel,
                  }}
                  disabled={dialogLocked || swipePrimaryFromProps?.disabled || Boolean(
                    hardConfirmationMessage?.trim() && !canHardConfirm,
                  )}
                  className="w-full max-w-none"
                  onChange={(confirmed) => {
                    if (!confirmed || dialogLocked) return;
                    if (swipeVariant === 'success' || swipeVariant === 'default') triggerNotification('success');
                    else if (swipeVariant === 'warning') triggerNotification('warning');
                    else if (swipeVariant === 'error') triggerNotification('error');
                    runSwipePrimaryAction();
                  }}
                />
              </div>
              {/* Desktop: standard action buttons (same as other ConfirmationMessage usages) */}
              <div className={cn('hidden lg:flex w-full justify-end', buttonsGapClassName)}>
                {hasCustomButtons ? (
                  buttons!.map((button, index) => renderActionButton(button, index))
                ) : (
                  <Button
                    variant="outline"
                    onClick={handleClose}
                    type="button"
                    disabled={dialogLocked}
                    className={softButtonClass('outline')}
                  >
                    {cancelLabel}
                  </Button>
                )}
              </div>
            </div>
          ) : hasCustomButtons ? (
            buttons!.map((button, index) => renderActionButton(button, index))
          ) : (
            <Button
              variant="outline"
              onClick={handleClose}
              type="button"
              disabled={dialogLocked}
              className={softButtonClass('outline')}
            >
              {cancelLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

ConfirmationMessage.displayName = 'ConfirmationMessage';
