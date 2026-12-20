"use client"

import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  DIALOG_SECTION_DIVIDER_CLASSES,
  DIALOG_SURFACE_CLASSES,
} from "@/gradian-ui/shared/configs/ui-config"
import { useBackButtonClose } from "@/gradian-ui/shared/utils/layout-utils"

type DialogProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root> & {
  /**
   * When true (default), mobile/browser Back closes this dialog instead of
   * navigating away. Set false when a parent already owns the history layer.
   */
  enableHistoryIntercept?: boolean
}

const DialogOpenContext = React.createContext(false)

const Dialog = ({
  open: openProp,
  defaultOpen,
  onOpenChange,
  modal: modalProp = true,
  enableHistoryIntercept = true,
  ...props
}: DialogProps) => {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false)
  const open = openProp ?? internalOpen

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) {
        setInternalOpen(next)
      }
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )

  // Close via Back using the same onOpenChange path as the X / backdrop
  // (preserves unsaved-confirm and confirm-on-close flows).
  useBackButtonClose(open, handleOpenChange, { enableHistoryIntercept })

  return (
    <DialogOpenContext.Provider value={open}>
      <DialogPrimitive.Root
        open={openProp}
        defaultOpen={defaultOpen}
        modal={modalProp}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </DialogOpenContext.Provider>
  )
}

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogClose = DialogPrimitive.Close

// ---------------------------------------------------------------------------
// Dialog stack tracking
// ---------------------------------------------------------------------------
// Each open dialog registers itself in this module-level stack on mount and
// removes itself on unmount. The position in the stack is used to compute a
// z-index so that a dialog opened ON TOP of another dialog correctly renders
// its overlay above the previous dialog's content.
//
// Without this, every dialog uses the same z-index, so a newly opened dialog's
// overlay gets rendered BEHIND the previous dialog's content (because content
// z-index is higher than overlay z-index by design). Stack-aware z-index makes
// each level render fully above the previous one (overlay + content).
//
// Z-index layout per depth:
//   depth 0 -> overlay 200, content 201
//   depth 1 -> overlay 220, content 221
//   depth 2 -> overlay 240, content 241  ... and so on.
//
// A step of 20 leaves headroom; portaled overlays (Popover, DropdownMenu, Select,
// Tooltip) use z-10150 so they stay above nested elevated DialogContent
// (stack 4 + several nested depths).
export const DIALOG_Z_BASE_OVERLAY = 200
export const DIALOG_Z_BASE_CONTENT = 201
export const DIALOG_Z_STEP = 20
/** Above elevated drawers (z-10051); matches Select and other portaled layers inside drawers. */
export const DIALOG_ELEVATED_Z_OVERLAY = 10052
export const DIALOG_ELEVATED_Z_CONTENT = 10053
/** Above a first elevated drawer when opening a second layer (e.g. graph from process steps). */
export const DIALOG_ELEVATED_STACK2_Z_OVERLAY = 10056
export const DIALOG_ELEVATED_STACK2_Z_CONTENT = 10057
/** Above graph + step detail when step detail opens from the graph viewer. */
export const DIALOG_ELEVATED_STACK3_Z_OVERLAY = 10060
export const DIALOG_ELEVATED_STACK3_Z_CONTENT = 10061
/** Above AI Agent (stack 3) for nested dialogs such as Preload RAG results. */
export const DIALOG_ELEVATED_STACK4_Z_OVERLAY = 10064
export const DIALOG_ELEVATED_STACK4_Z_CONTENT = 10065
/** Portaled Select / DropdownMenu / Tooltip / popover content above nested elevated dialogs. */
export const DIALOG_PORTAL_OVERLAY_Z = 10150

export type ElevatedStackTier = 1 | 2 | 3 | 4

export type DialogElevatedHost = {
  elevated: true
  elevatedStack: ElevatedStackTier
}

const DialogElevatedHostContext = React.createContext<DialogElevatedHost | null>(null)

/** Nearest elevated ancestor dialog (for nested maximize / lightbox stacking). */
export function useDialogElevatedHost(): DialogElevatedHost | null {
  return React.useContext(DialogElevatedHostContext)
}

/** Publish elevated host for nested Dialogs (e.g. pickers opened from an elevated drawer). */
export function DialogElevatedHostProvider({
  value,
  children,
}: {
  value: DialogElevatedHost | null
  children: React.ReactNode
}) {
  return (
    <DialogElevatedHostContext.Provider value={value}>
      {children}
    </DialogElevatedHostContext.Provider>
  )
}

/**
 * Inherit elevation from an elevated host dialog when props are omitted.
 * Explicit `elevated={false}` opts out. Explicit `elevatedStack` always wins.
 */
export function resolveInheritedElevatedStack(opts: {
  elevated?: boolean
  elevatedStack?: ElevatedStackTier
  host: DialogElevatedHost | null
}): { elevated: boolean; elevatedStack: ElevatedStackTier } {
  if (opts.elevated === false) {
    return { elevated: false, elevatedStack: 1 }
  }

  const hostElevated = Boolean(opts.host?.elevated)
  const elevated = opts.elevated ?? hostElevated
  if (!elevated) {
    return { elevated: false, elevatedStack: 1 }
  }

  if (opts.elevatedStack != null) {
    return { elevated: true, elevatedStack: opts.elevatedStack }
  }

  if (hostElevated && opts.host) {
    const next = Math.min(4, opts.host.elevatedStack + 1) as ElevatedStackTier
    return { elevated: true, elevatedStack: next }
  }

  return { elevated: true, elevatedStack: 1 }
}

export function resolveElevatedDialogZIndex(
  elevated: boolean,
  elevatedStack: ElevatedStackTier,
  stackDepth: number,
): { overlay: number; content: number } {
  const bump = Math.max(0, stackDepth) * DIALOG_Z_STEP
  if (!elevated) {
    return {
      overlay: DIALOG_Z_BASE_OVERLAY + bump,
      content: DIALOG_Z_BASE_CONTENT + bump,
    }
  }
  let baseOverlay = DIALOG_ELEVATED_Z_OVERLAY
  let baseContent = DIALOG_ELEVATED_Z_CONTENT
  if (elevatedStack >= 4) {
    baseOverlay = DIALOG_ELEVATED_STACK4_Z_OVERLAY
    baseContent = DIALOG_ELEVATED_STACK4_Z_CONTENT
  } else if (elevatedStack >= 3) {
    baseOverlay = DIALOG_ELEVATED_STACK3_Z_OVERLAY
    baseContent = DIALOG_ELEVATED_STACK3_Z_CONTENT
  } else if (elevatedStack >= 2) {
    baseOverlay = DIALOG_ELEVATED_STACK2_Z_OVERLAY
    baseContent = DIALOG_ELEVATED_STACK2_Z_CONTENT
  }
  // Always add open-stack depth so a nested maximize/lightbox paints above its host
  // even when both use the same elevated tier.
  return { overlay: baseOverlay + bump, content: baseContent + bump }
}

const dialogStack: string[] = []
const dialogStackListeners = new Set<() => void>()

function notifyDialogStackChange() {
  // Snapshot to avoid issues if a listener mutates the set during iteration.
  Array.from(dialogStackListeners).forEach((listener) => {
    try {
      listener()
    } catch {
      // Listeners should never throw; swallow defensively.
    }
  })
}

/**
 * Returns the depth of the current dialog within the open-dialog stack.
 *
 * The dialog registers itself on mount and unregisters on unmount. The depth
 * is recomputed whenever any dialog is added or removed so that closing a
 * lower dialog correctly shifts the upper ones down (rare, but possible).
 */
function useDialogStackDepth(active: boolean): number {
  // Stable per-instance id without impure calls during render (react-hooks/purity).
  const reactTreeId = React.useId().replace(/:/g, "")
  const stackInstanceId = `dlg_${reactTreeId}`

  const [depth, setDepth] = React.useState<number>(0)

  React.useEffect(() => {
    if (!active) {
      setDepth(0)
      return
    }

    const id = stackInstanceId
    dialogStack.push(id)

    const recompute = () => {
      const idx = dialogStack.indexOf(id)
      if (idx >= 0) {
        setDepth((prev) => (prev === idx ? prev : idx))
      }
    }

    recompute()
    dialogStackListeners.add(recompute)
    notifyDialogStackChange()

    return () => {
      const idx = dialogStack.indexOf(id)
      if (idx >= 0) dialogStack.splice(idx, 1)
      dialogStackListeners.delete(recompute)
      notifyDialogStackChange()
    }
  }, [active, stackInstanceId])

  return depth
}

/** Number of open dialogs; updates when the stack changes (does not register a dialog). */
export function useDialogStackSize(): number {
  const [size, setSize] = React.useState(() => dialogStack.length)

  React.useEffect(() => {
    const listener = () => {
      setSize((prev) => {
        const next = dialogStack.length
        return prev === next ? prev : next
      })
    }
    dialogStackListeners.add(listener)
    listener()
    return () => {
      dialogStackListeners.delete(listener)
    }
  }, [])

  return size
}

/**
 * Baseline open-dialog count for a host dialog, captured after the host itself
 * has registered on the stack (deferred past mount / paint).
 *
 * Do not use raw `dialogStackSize > 1` to detect nested dialogs — hosts are often
 * already nested under SchemaBuilder (stack ≥ 2), which would permanently block
 * Escape / X close.
 */
export function useDialogStackBaseline(isHostOpen: boolean): number {
  const [baseline, setBaseline] = React.useState(0)
  const openGenerationRef = React.useRef(0)

  React.useEffect(() => {
    if (!isHostOpen) {
      openGenerationRef.current += 1
      setBaseline(0)
      return
    }

    const gen = ++openGenerationRef.current
    const capture = () => {
      if (openGenerationRef.current !== gen) return
      // Live module stack includes this host after DialogContent mounts.
      setBaseline(dialogStack.length)
    }

    capture()
    const timeoutId = window.setTimeout(capture, 0)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      capture()
      raf2 = requestAnimationFrame(capture)
    })

    return () => {
      window.clearTimeout(timeoutId)
      cancelAnimationFrame(raf1)
      if (raf2) cancelAnimationFrame(raf2)
    }
  }, [isHostOpen])

  return baseline
}

/**
 * True when another dialog opened on top of the host after the host baseline settled.
 * @param isHostOpen - whether the host dialog is currently open / mounted
 * @param extraAbove - additional local nested UI (e.g. formula builder) not on the dialog stack
 */
export function useIsCoveredByNestedDialog(
  isHostOpen: boolean,
  extraAbove = false,
): boolean {
  const dialogStackSize = useDialogStackSize()
  const baseline = useDialogStackBaseline(isHostOpen)
  return (
    extraAbove || (baseline > 0 && dialogStackSize > baseline)
  )
}

/** Content z-index of the topmost dialog in the stack. */
export function getTopDialogContentZIndex(stackSize: number): number {
  const depth = Math.max(0, stackSize - 1)
  return DIALOG_Z_BASE_CONTENT + depth * DIALOG_Z_STEP
}

/** Content z-index for a dialog at the given stack depth. */
export function getDialogContentZIndex(depth: number): number {
  return DIALOG_Z_BASE_CONTENT + depth * DIALOG_Z_STEP
}

const DialogHostDepthContext = React.createContext<number | null>(null)

/** Stack depth of the nearest ancestor `DialogContent`, if any. */
export function useDialogHostDepth(): number | null {
  return React.useContext(DialogHostDepthContext)
}

interface DialogOverlayProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> {
  /** Stack depth from the parent DialogContent (required — overlay must not register separately). */
  stackDepth: number
  /** When true, render above elevated drawers (z-10051). */
  elevated?: boolean
  /** Stack tier when elevated (2 = drawer, 3 = graph, 4 = above AI agent). */
  elevatedStack?: ElevatedStackTier
}

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  DialogOverlayProps
>(({ className, style, stackDepth, elevated, elevatedStack = 1, ...props }, ref) => {
  const { overlay: zIndex } = resolveElevatedDialogZIndex(Boolean(elevated), elevatedStack, stackDepth)

  return (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
        // Well above drawer (z-[125]/z-[126]) and Vaul so dialogs opened from inside a drawer appear on top.
        // Z-index is overridden inline based on stack depth so nested dialogs stack correctly.
        "fixed inset-0 z-200 bg-black/60 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        className
      )}
      {...props}
      style={{ ...style, zIndex }}
    />
  )
})
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  hideCloseButton?: boolean;
  /** Disables the top-right close control without using DialogPrimitive.Close (which would still dismiss). */
  closeDisabled?: boolean;
  overlayClassName?: string;
  /** Anchor dialog to the full viewport instead of centered modal layout. */
  fullScreen?: boolean;
  /** Full viewport below `lg`; centered modal from `lg` (1024px) and up. */
  responsiveFullScreen?: boolean;
  /** When true, render above elevated drawers (z-10051). Omit to inherit from elevated host. */
  elevated?: boolean;
  /** Stack tier when elevated (2 = drawer, 3 = graph, 4 = above AI agent). Omit to inherit host+1. */
  elevatedStack?: ElevatedStackTier;
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, hideCloseButton = false, closeDisabled = false, overlayClassName, fullScreen = false, responsiveFullScreen = false, elevated, elevatedStack, style, ...props }, ref) => {
  const open = React.useContext(DialogOpenContext)
  const stackDepth = useDialogStackDepth(open)
  const host = useDialogElevatedHost()
  const resolved = resolveInheritedElevatedStack({
    elevated,
    elevatedStack,
    host,
  })
  const { content: contentZ } = resolveElevatedDialogZIndex(
    resolved.elevated,
    resolved.elevatedStack,
    stackDepth,
  )
  const nextHost: DialogElevatedHost | null = resolved.elevated
    ? { elevated: true, elevatedStack: resolved.elevatedStack }
    : null

  const layoutClassName = fullScreen
    ? cn(
        'fixed inset-0 z-201 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-1 p-2 text-slate-900 outline-none ring-0 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom dark:text-slate-100 md:p-4 lg:p-6 focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 rounded-none',
        DIALOG_SURFACE_CLASSES,
      )
    : responsiveFullScreen
      ? cn(
          // Mobile / tablet: true edge-to-edge shell.
          'fixed inset-0 z-201 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 p-0 text-slate-900 outline-none ring-0 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom dark:text-slate-100 focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 rounded-none',
          // Desktop: centered floating modal.
          'lg:fixed lg:inset-auto lg:left-[50%] lg:top-[50%] lg:grid lg:h-auto lg:max-h-[96vh] lg:w-full lg:max-w-full lg:translate-x-[-50%] lg:translate-y-[-50%] lg:gap-1 lg:rounded-[1.75rem] lg:p-4',
          'lg:data-[state=closed]:slide-out-to-left-1/2 lg:data-[state=closed]:slide-out-to-top-[48%] lg:data-[state=open]:slide-in-from-left-1/2 lg:data-[state=open]:slide-in-from-top-[48%] lg:data-[state=closed]:zoom-out-95 lg:data-[state=open]:zoom-in-95',
          DIALOG_SURFACE_CLASSES,
        )
      : cn(
          'fixed left-[50%] top-[50%] z-201 grid max-w-full translate-x-[-50%] translate-y-[-50%] gap-1 text-slate-900 dark:text-slate-100 p-2 md:p-4 lg:p-6 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] rounded-[1.75rem] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0',
          DIALOG_SURFACE_CLASSES,
        )

  return (
    <DialogPortal>
      <DialogOverlay
        className={overlayClassName}
        stackDepth={stackDepth}
        elevated={resolved.elevated}
        elevatedStack={resolved.elevatedStack}
      />
      <DialogHostDepthContext.Provider value={stackDepth}>
      <DialogElevatedHostContext.Provider value={nextHost}>
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          layoutClassName,
          className
        )}
        // Silence Radix DescriptionWarning when no DialogDescription is mounted.
        // Callers that need a linked description should pass aria-describedby or
        // include <DialogDescription />; otherwise explicit undefined is intentional.
        aria-describedby={undefined}
        {...props}
        style={{ ...style, zIndex: contentZ }}
      >
        {children}
        {!hideCloseButton &&
          (closeDisabled ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="absolute end-3 top-3 z-[60] flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-full text-slate-500 opacity-40 ring-offset-background dark:text-slate-400"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </button>
          ) : (
            <DialogPrimitive.Close
              type="button"
              className="absolute end-3 top-3 z-[60] flex h-8 w-8 items-center justify-center rounded-full text-slate-500 opacity-80 ring-offset-background transition-colors hover:bg-slate-100 hover:text-slate-700 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          ))}
      </DialogPrimitive.Content>
      </DialogElevatedHostContext.Provider>
      </DialogHostDepthContext.Provider>
    </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col space-y-1.5 text-start border-b pb-2 mb-0 px-1 me-2",
      DIALOG_SECTION_DIVIDER_CLASSES,
      className
    )}
    {...props}
  />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, style, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-snug tracking-tight dialog-title-fix text-slate-900 dark:text-slate-100",
      className
    )}
    style={{
      ...style,
    }}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, style, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    // leading-normal keeps Persian/Arabic descenders inside the line box (text-sm alone is too tight)
    className={cn(
      "hidden md:block text-sm leading-normal text-slate-500 dark:text-slate-400",
      className,
    )}
    style={{
      color: '#6B7280', // text-slate-500 equivalent
      ...style,
    }}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
