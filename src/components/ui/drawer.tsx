"use client";

import * as React from "react";
import { Drawer as VaulDrawer } from "vaul";

import { cn } from "@/lib/utils";
import {
  DIALOG_PORTAL_OVERLAY_Z,
  DialogElevatedHostProvider,
  type DialogElevatedHost,
  type ElevatedStackTier,
} from "@/components/ui/dialog";
import { useBackButtonClose } from "@/gradian-ui/shared/utils/layout-utils";

type DrawerProps = React.ComponentProps<typeof VaulDrawer.Root> & {
  nested?: boolean;
  /** When true (default), mobile/browser Back closes this drawer instead of navigating away. */
  enableHistoryIntercept?: boolean;
};

const Drawer = ({
  shouldScaleBackground = false,
  nested = false,
  open: openProp,
  defaultOpen,
  onOpenChange,
  enableHistoryIntercept = true,
  ...props
}: DrawerProps) => {
  const Root = nested ? VaulDrawer.NestedRoot : VaulDrawer.Root;
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false);
  const open = openProp ?? internalOpen;

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) {
        setInternalOpen(next);
      }
      onOpenChange?.(next);
    },
    [openProp, onOpenChange],
  );

  useBackButtonClose(Boolean(open), handleOpenChange, { enableHistoryIntercept });

  return (
    <Root
      shouldScaleBackground={shouldScaleBackground}
      open={openProp}
      defaultOpen={defaultOpen}
      onOpenChange={handleOpenChange}
      {...props}
    />
  );
};
Drawer.displayName = "Drawer";

const DrawerTrigger = VaulDrawer.Trigger as typeof VaulDrawer.Trigger & {
  displayName?: string;
};
DrawerTrigger.displayName = "DrawerTrigger";

const DrawerPortal = VaulDrawer.Portal as typeof VaulDrawer.Portal & {
  displayName?: string;
};
DrawerPortal.displayName = "DrawerPortal";

const DrawerClose = VaulDrawer.Close as typeof VaulDrawer.Close & {
  displayName?: string;
};
DrawerClose.displayName = "DrawerClose";

const DrawerOverlay = React.forwardRef<
  React.ElementRef<typeof VaulDrawer.Overlay>,
  React.ComponentPropsWithoutRef<typeof VaulDrawer.Overlay> & {
    /** When true, stack above Dialog content (matches Popover/Select z-10050). */
    elevated?: boolean;
  }
>(({ className, elevated, ...props }, ref) => (
  <VaulDrawer.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 bg-black/50 duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      elevated ? "z-10050" : "z-[125]",
      className
    )}
    {...props}
  />
));
DrawerOverlay.displayName = VaulDrawer.Overlay.displayName;

interface DrawerContentProps
  extends React.ComponentPropsWithoutRef<typeof VaulDrawer.Content> {
  /** When true, stack above Dialog content (matches Popover/Select z-10050). */
  elevated?: boolean;
  /** 2+ = above another elevated drawer layer; 4 = above AI agent dialog. */
  elevatedStack?: 1 | 2 | 3 | 4;
  overlayClassName?: string;
  overlayOnClick?: React.MouseEventHandler<HTMLDivElement>;
}

function resolveDrawerZIndex(elevated?: boolean, elevatedStack: 1 | 2 | 3 | 4 = 1) {
  if (!elevated) {
    return { overlay: 125, content: 126 };
  }
  // Match portaled popovers/selects so drawers opened from FormModal
  // (elevatedStack 2+) never paint behind the host dialog.
  if (elevatedStack >= 4) {
    return {
      overlay: DIALOG_PORTAL_OVERLAY_Z - 1,
      content: DIALOG_PORTAL_OVERLAY_Z,
    };
  }
  if (elevatedStack >= 3) {
    return { overlay: 10058, content: 10059 };
  }
  if (elevatedStack >= 2) {
    return { overlay: 10054, content: 10055 };
  }
  return { overlay: 10050, content: 10051 };
}

const DrawerContent = React.forwardRef<
  React.ElementRef<typeof VaulDrawer.Content>,
  DrawerContentProps
>(({ className, children, elevated, elevatedStack = 1, overlayClassName, overlayOnClick, style, ...props }, ref) => {
  const stack = (elevated ? elevatedStack : 1) as ElevatedStackTier;
  const z = resolveDrawerZIndex(elevated, stack);
  const elevatedHost: DialogElevatedHost | null = elevated
    ? { elevated: true, elevatedStack: stack }
    : null;

  const body = (
    <>
      <div data-drawer-handle className="mx-auto mt-4 h-2 w-[100px] rounded-full bg-slate-200 dark:bg-slate-700" />
      {children}
    </>
  );

  return (
  <DrawerPortal>
    <DrawerOverlay
      elevated={elevated}
      className={overlayClassName}
      style={{ zIndex: z.overlay }}
      onClick={overlayOnClick}
    />
      <VaulDrawer.Content
      ref={ref}
      className={cn(
        "fixed inset-x-0 bottom-0 mt-24 flex h-auto flex-col rounded-t-[1.75rem] border border-slate-200 bg-white outline-none duration-300 dark:border-slate-700 dark:bg-slate-900 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
        elevated ? "z-10051" : "z-[126]",
        className
      )}
      style={{ zIndex: z.content, ...style }}
      {...props}
    >
      {elevatedHost ? (
        <DialogElevatedHostProvider value={elevatedHost}>
          {body}
        </DialogElevatedHostProvider>
      ) : (
        body
      )}
    </VaulDrawer.Content>
  </DrawerPortal>
  );
});
DrawerContent.displayName = "DrawerContent";

const DrawerHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "grid gap-1.5 p-2 text-start",
      className
    )}
    {...props}
  />
);
DrawerHeader.displayName = "DrawerHeader";

const DrawerFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "mt-auto flex flex-col gap-2 p-4",
      className
    )}
    {...props}
  />
);
DrawerFooter.displayName = "DrawerFooter";

const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof VaulDrawer.Title>,
  React.ComponentPropsWithoutRef<typeof VaulDrawer.Title>
>(({ className, ...props }, ref) => (
  <VaulDrawer.Title
    ref={ref}
    className={cn(
      // leading-none clips Persian/Arabic descenders; match DialogTitle
      "text-lg font-semibold leading-snug tracking-tight",
      className
    )}
    {...props}
  />
));
DrawerTitle.displayName = VaulDrawer.Title.displayName;

const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof VaulDrawer.Description>,
  React.ComponentPropsWithoutRef<typeof VaulDrawer.Description>
>(({ className, ...props }, ref) => (
  <VaulDrawer.Description
    ref={ref}
    className={cn("text-sm leading-normal text-muted-foreground", className)}
    {...props}
  />
));
DrawerDescription.displayName = VaulDrawer.Description.displayName;

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
