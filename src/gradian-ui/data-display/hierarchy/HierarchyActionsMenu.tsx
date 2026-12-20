'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { MoreVertical, Plus, Pencil, Trash2, ArrowRightLeft, MessageCircle, Eye, LayoutGrid, History, Printer, Network, Lock, FlaskConical, Loader2, RotateCcw, Shield, Filter, Presentation, Sparkles, Paperclip, Share2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/gradian-ui/shared/utils';
import { schemaPermissionsAllowedSet } from '@/gradian-ui/shared/utils/schema-permissions';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage, isRTL, resolveDisplayLabel } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { processFlowTranslationKeys } from '@/gradian-ui/shared/translations/process-flow';
import type { QuickAction } from '@/gradian-ui/schema-manager/types/form-schema';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import { toast } from '@/components/ui/sonner';
import { BookmarkToggleButton } from '@/gradian-ui/bookmarks/components/BookmarkToggleButton';
import { ConfirmationMessage } from '@/gradian-ui/form-builder/form-elements/components/ConfirmationMessage';
import { useBookmarkMutations } from '@/domains/bookmarks/hooks/use-bookmarks';
import type { BookmarkKey, BookmarkLabelMetadata } from '@/domains/bookmarks/types';
import { isFieldMoreInfoQuickActionId } from '@/gradian-ui/data-display/utils/field-more-info-actions.util';
import { sharePageUrl } from '@/gradian-ui/layout/components/ShareButton';

const FIELD_MORE_INFO_ITEM_COLOR =
  'text-sky-700 dark:text-sky-300';
const FIELD_MORE_INFO_ICON_COLOR =
  'me-2.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-300';

/** Action keys; order in arrays controls display order. */
export type ActionKey =
  | 'view'
  | 'print'
  | 'share'
  | 'addChild'
  | 'addChildWithAi'
  | 'changeParent'
  | 'discussions'
  | 'auditTrail'
  | 'edit'
  | 'delete';

/** Inline actions that show a spinner and stay locked while work is in flight. */
export type BusyActionKey = 'view' | 'edit' | 'delete';

const DEFAULT_MENU_ORDER: ActionKey[] = [
  'view',
  'print',
  'share',
  'addChild',
  'addChildWithAi',
  'changeParent',
  'discussions',
  'auditTrail',
  'edit',
  'delete',
];

/**
 * Shared row/card actions menu (ellipsis). Use for table rows, cards, and hierarchy nodes.
 * Same actions everywhere: View, Print, Discussions, Edit, Delete. In hierarchy context, also
 * supports Add child and Change parent when provided.
 */
export interface HierarchyActionsMenuProps {
  onView?: () => void;
  /** When set, View is a real link so Ctrl/Cmd/middle-click open in a new tab. */
  viewHref?: string;
  /** When set, Print is rendered as a link to the schema print page. */
  printHref?: string;
  onPrint?: () => void;
  /**
   * Share this record (Web Share API / copy link).
   * When omitted, uses `shareUrl` or absolute `viewHref` via built-in share.
   */
  onShare?: () => void;
  /** Explicit URL to share; falls back to `viewHref` when omitted. */
  shareUrl?: string;
  onAddChild?: () => void;
  /** Hierarchy: open Bulk AI generator under this node (“Add subset with AI”). */
  onAddChildWithAi?: () => void;
  onEdit?: () => void;
  /** When set, Edit is a real link so Ctrl/Cmd/middle-click open in a new tab. */
  editHref?: string;
  onDelete?: () => void;
  onChangeParent?: () => void;
  onDiscussions?: () => void;
  onAuditTrail?: () => void;
  hasParent?: boolean;
  /** When set, shows a badge on the trigger with the count (e.g. discussion count). */
  discussionCount?: number;
  /** When true, stops click/mouseDown propagation (e.g. to avoid row/card selection). @default true */
  stopPropagation?: boolean;
  /**
   * Actions to show as separate icon buttons (in this order). The rest stay in the ellipsis menu.
   * E.g. outOfEllipsis={['view', 'edit']} shows View and Edit as buttons, others in menu.
   */
  outOfEllipsis?: ActionKey[];
  /**
   * Order of items inside the ellipsis menu. Only used for actions that are not in outOfEllipsis.
   * Delete is always rendered last (after extras). Default: view, print, addChild, changeParent, discussions, auditTrail, edit, delete.
   */
  menuOrder?: ActionKey[];
  /**
   * When set (non-empty), only show actions whose key is in this array (e.g. from schema.permissions).
   * Matching is case-insensitive (e.g. VIEW / view).
   * Omit or empty = show all actions the handler allows.
   */
  permissions?: string[];
  /** When true, use larger button size (squircleSizeOverrideBig). @default false */
  showBig?: boolean;
  /** When set, adds "Chart column mapping" as an item inside the ellipsis menu. */
  onColumnMapping?: () => void;
  columnMappingLabel?: string;
  /** When set, adds "Filter" after Column mapping (before Delete) in the ellipsis menu. */
  onFilter?: () => void;
  filterLabel?: string;
  /** When set, opens graph navigator (Graph Analysis) in a new tab from the ellipsis menu. */
  graphAnalysisHref?: string;
  /** When set, opens graph navigator dialog in-app (preferred over graphAnalysisHref). */
  onGraphAnalysis?: () => void;
  /** When true, shows a disabled Graph Analysis row with lock icon and feature tooltip. */
  graphAnalysisLocked?: boolean;
  graphAnalysisLabel?: string;
  /** When set, opens timesheet analysis dialog (after Graph Analysis). */
  onTimesheetAnalysis?: () => void;
  timesheetAnalysisLabel?: string;
  /** When set, opens whiteboards list dialog for the entity. */
  onWhiteboards?: () => void;
  whiteboardsLabel?: string;
  /** When true, shows a disabled Delete row with lock icon and tooltip. */
  deleteLocked?: boolean;
  deleteLockedTooltip?: string;
  /** When set (e.g. dashboard chart card), overrides the default "Edit" label. */
  editLabel?: string;
  /** Use transparent trigger style (no border/background), e.g. KPI header controls. */
  plainTrigger?: boolean;
  /** Use minimal non-square icon buttons (transparent/ghost-like). */
  minimalButtons?: boolean;
  /** Schema-configured quick actions rendered at the top of the ellipsis menu. */
  ellipsisQuickActions?: QuickAction[];
  onEllipsisQuickAction?: (action: QuickAction) => void;
  /** When set, shows bookmark toggle at top of ellipsis menu (record detail URLs). */
  bookmarkHref?: string;
  bookmarkKey?: BookmarkKey;
  bookmarkLabel?: string;
  bookmarkMetadata?: BookmarkLabelMetadata | null;
  /** Form modal: Content types & business rules simulator entry inside the main ellipsis. */
  onContentTypesBusinessRules?: () => void;
  contentTypesBusinessRulesLabel?: string;
  /** System admin: re-enqueue local demo process-flow outbox for this record. */
  onRequeueProcess?: () => void | Promise<void>;
  requeueProcessLabel?: string;
  /**
   * Process-flow admin: open editable form bypassing assignee lock (ellipsis only).
   * Shown only when provided (caller gates on BUILDER / process-flow admin).
   */
  onEditAdmin?: () => void;
  editAdminLabel?: string;
  /** Per-record security dialog (allowRowLevelSecurity schemas). */
  onRecordSecurity?: () => void;
  recordSecurityLabel?: string;
  /** Partition attachments dialog for schemaId + instanceId. */
  onAttachments?: () => void;
  attachmentsLabel?: string;
  /**
   * Parent-controlled loading for inline view/edit/delete (extends lock beyond the local click guard).
   * While true, the matching button shows a spinner and ignores further clicks.
   */
  actionLoading?: Partial<Record<BusyActionKey, boolean>>;
  /** Controlled open state for the ellipsis dropdown (e.g. context-menu hosts). */
  ellipsisOpen?: boolean;
  onEllipsisOpenChange?: (open: boolean) => void;
  /** Hide the visible ⋮ trigger (use with controlled `ellipsisOpen` for context menus). */
  hideEllipsisTrigger?: boolean;
  /**
   * `ellipsis` (default): icon buttons + overflow menu.
   * `section`: card listing every available action with translated label, icon, and color.
   */
  variant?: 'ellipsis' | 'section';
  /** Optional className for the section card when `variant="section"`. */
  sectionClassName?: string;
  /**
   * Section card title when `variant="section"`.
   * Defaults to translated DETAIL_LABEL_ACTIONS / LABEL_ACTIONS.
   */
  sectionTitle?: string;
  /** Lucide icon name for the section header. @default MoreVertical */
  sectionIcon?: string;
  /** Tailwind text/bg accent for the section header icon chip. */
  sectionColorClassName?: string;
}

const actionMeta: Record<
  ActionKey,
  { handler: (p: HierarchyActionsMenuProps) => (() => void) | undefined; Icon: React.ComponentType<{ className?: string }>; isDestructive?: boolean }
> = {
  view: { handler: (p) => p.onView ?? (p.viewHref ? () => {} : undefined), Icon: Eye },
  print: { handler: (p) => p.onPrint ?? (p.printHref ? () => {} : undefined), Icon: Printer },
  share: { handler: (p) => p.onShare, Icon: Share2 },
  addChild: { handler: (p) => p.onAddChild, Icon: Plus },
  addChildWithAi: { handler: (p) => p.onAddChildWithAi, Icon: Sparkles },
  changeParent: { handler: (p) => p.onChangeParent, Icon: ArrowRightLeft },
  discussions: { handler: (p) => p.onDiscussions, Icon: MessageCircle },
  auditTrail: { handler: (p) => p.onAuditTrail, Icon: History },
  edit: { handler: (p) => p.onEdit ?? (p.editHref ? () => {} : undefined), Icon: Pencil },
  delete: { handler: (p) => p.onDelete, Icon: Trash2, isDestructive: true },
};

export const HierarchyActionsMenu: React.FC<HierarchyActionsMenuProps> = React.memo(({
  onView,
  viewHref,
  printHref,
  onPrint,
  onShare,
  shareUrl,
  onAddChild,
  onAddChildWithAi,
  onEdit,
  editHref,
  onDelete,
  onChangeParent,
  onDiscussions,
  onAuditTrail,
  hasParent = false,
  discussionCount,
  stopPropagation = true,
  outOfEllipsis,
  menuOrder = DEFAULT_MENU_ORDER,
  permissions,
  showBig = false,
  onColumnMapping,
  columnMappingLabel,
  onFilter,
  filterLabel,
  graphAnalysisHref,
  onGraphAnalysis,
  graphAnalysisLocked = false,
  graphAnalysisLabel,
  onTimesheetAnalysis,
  timesheetAnalysisLabel,
  onWhiteboards,
  whiteboardsLabel,
  deleteLocked = false,
  deleteLockedTooltip,
  editLabel,
  plainTrigger = false,
  minimalButtons = false,
  ellipsisQuickActions,
  onEllipsisQuickAction,
  bookmarkHref,
  bookmarkKey,
  bookmarkLabel,
  bookmarkMetadata,
  onContentTypesBusinessRules,
  contentTypesBusinessRulesLabel,
  onRequeueProcess,
  requeueProcessLabel,
  onEditAdmin,
  editAdminLabel,
  onRecordSecurity,
  recordSecurityLabel,
  onAttachments,
  attachmentsLabel,
  actionLoading,
  ellipsisOpen: ellipsisOpenProp,
  onEllipsisOpenChange,
  hideEllipsisTrigger = false,
  variant = 'ellipsis',
  sectionClassName,
  sectionTitle,
  sectionIcon = 'MoreVertical',
  sectionColorClassName = 'bg-violet-50 text-violet-600 ring-violet-200/80 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-800/60',
}) => {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const menuDir = isRTL(language) ? ('rtl' as const) : ('ltr' as const);

  const shareLabel = getT(TRANSLATION_KEYS.ACTION_SHARE, language, defaultLang);
  const shareTitle = getT(TRANSLATION_KEYS.TITLE_SHARE_THIS_PAGE, language, defaultLang);
  const shareText = getT(TRANSLATION_KEYS.TEXT_CHECK_OUT_THIS_PAGE, language, defaultLang);
  const resolvedShareUrl = (shareUrl?.trim() || viewHref?.trim() || '') || undefined;

  const handleBuiltinShare = React.useCallback(() => {
    if (!resolvedShareUrl) return;
    void sharePageUrl({
      url: resolvedShareUrl,
      title: shareTitle,
      text: shareText,
      label: shareLabel,
    });
  }, [resolvedShareUrl, shareLabel, shareText, shareTitle]);

  const effectiveOnShare = onShare ?? (resolvedShareUrl ? handleBuiltinShare : undefined);

  const props = {
    onView,
    viewHref,
    printHref,
    onPrint,
    onShare: effectiveOnShare,
    shareUrl: resolvedShareUrl,
    onAddChild,
    onAddChildWithAi,
    onEdit,
    editHref,
    onDelete,
    onChangeParent,
    onDiscussions,
    onAuditTrail,
    hasParent,
  };

  const [ellipsisOpenUncontrolled, setEllipsisOpenUncontrolled] = React.useState(false);
  const ellipsisOpen =
    typeof ellipsisOpenProp === 'boolean' ? ellipsisOpenProp : ellipsisOpenUncontrolled;
  const [pendingAction, setPendingAction] = React.useState<BusyActionKey | null>(null);
  const pendingClearTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (pendingClearTimerRef.current != null) {
        window.clearTimeout(pendingClearTimerRef.current);
      }
    };
  }, []);

  const isActionBusy = React.useCallback(
    (key: BusyActionKey) => pendingAction === key || actionLoading?.[key] === true,
    [pendingAction, actionLoading],
  );

  const anyInlineBusy =
    pendingAction != null ||
    actionLoading?.view === true ||
    actionLoading?.edit === true ||
    actionLoading?.delete === true;

  const runBusyAction = React.useCallback(
    async (key: BusyActionKey, handler: () => void | Promise<void>) => {
      if (anyInlineBusy) return;
      setPendingAction(key);
      try {
        await Promise.resolve(handler());
      } finally {
        if (pendingClearTimerRef.current != null) {
          window.clearTimeout(pendingClearTimerRef.current);
        }
        // Keep locked briefly so rapid re-clicks cannot stack before parent loading kicks in.
        pendingClearTimerRef.current = window.setTimeout(() => {
          setPendingAction((current) => (current === key ? null : current));
          pendingClearTimerRef.current = null;
        }, 500);
      }
    },
    [anyInlineBusy],
  );

  const closeEllipsisMenu = React.useCallback(() => {
    if (typeof ellipsisOpenProp !== 'boolean') setEllipsisOpenUncontrolled(false);
    onEllipsisOpenChange?.(false);
  }, [ellipsisOpenProp, onEllipsisOpenChange]);

  const handleEllipsisOpenChange = React.useCallback(
    (open: boolean) => {
      if (typeof ellipsisOpenProp !== 'boolean') setEllipsisOpenUncontrolled(open);
      onEllipsisOpenChange?.(open);
    },
    [ellipsisOpenProp, onEllipsisOpenChange],
  );

  /**
   * Plain left-click: SPA navigate (prefer onView when provided).
   * Ctrl/Cmd/Shift/Alt or non-primary button: keep native <a> behavior (new tab).
   */
  const handleViewNavigate = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
      }
      if (!viewHref) return;
      if (anyInlineBusy) {
        e.preventDefault();
        return;
      }
      // Modifier / middle-click: let the browser open viewHref in a new tab.
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        closeEllipsisMenu();
        return;
      }
      e.preventDefault();
      closeEllipsisMenu();
      void runBusyAction('view', () => {
        if (onView) {
          onView();
          return;
        }
        router.push(viewHref);
      });
    },
    [viewHref, onView, router, stopPropagation, closeEllipsisMenu, anyInlineBusy, runBusyAction]
  );

  const handleViewLinkMouseDown = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) e.stopPropagation();
      // Do not preventDefault on middle-click — that blocks native "open in new tab" on <a>.
    },
    [stopPropagation]
  );

  /**
   * Plain left-click: SPA navigate (prefer onEdit when provided).
   * Ctrl/Cmd/Shift/Alt or non-primary button: keep native <a> behavior (new tab).
   */
  const handleEditNavigate = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
      }
      if (!editHref) return;
      if (anyInlineBusy) {
        e.preventDefault();
        return;
      }
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        closeEllipsisMenu();
        return;
      }
      e.preventDefault();
      closeEllipsisMenu();
      void runBusyAction('edit', () => {
        if (onEdit) {
          onEdit();
          return;
        }
        router.push(editHref);
      });
    },
    [editHref, onEdit, router, stopPropagation, closeEllipsisMenu, anyInlineBusy, runBusyAction]
  );

  const handleEditLinkMouseDown = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) e.stopPropagation();
    },
    [stopPropagation]
  );

  /**
   * Run menu actions after Radix has closed the dropdown. Opening a Dialog (or
   * other overlay) synchronously from `DropdownMenuItem` leaves the menu portal
   * (z-10050) above the dialog; the tail of the same pointer gesture is then
   * treated as an outside dismiss and the dialog flashes closed.
   */
  const deferMenuAction = React.useCallback((fn: () => void) => {
    window.setTimeout(fn, 0);
  }, []);

  const runEllipsisMenuAction = React.useCallback(
    (fn: () => void) => {
      closeEllipsisMenu();
      deferMenuAction(fn);
    },
    [closeEllipsisMenu, deferMenuAction],
  );

  const { toggleBookmark } = useBookmarkMutations();
  const [unbookmarkConfirmOpen, setUnbookmarkConfirmOpen] = React.useState(false);
  const [unbookmarkPending, setUnbookmarkPending] = React.useState(false);
  const [requeueConfirmOpen, setRequeueConfirmOpen] = React.useState(false);
  const [requeuePending, setRequeuePending] = React.useState(false);

  const handleBookmarkRemoveRequest = React.useCallback(() => {
    runEllipsisMenuAction(() => setUnbookmarkConfirmOpen(true));
  }, [runEllipsisMenuAction]);

  const handleRequeueProcessRequest = React.useCallback(() => {
    runEllipsisMenuAction(() => setRequeueConfirmOpen(true));
  }, [runEllipsisMenuAction]);

  const performRequeueProcess = React.useCallback(async () => {
    if (!onRequeueProcess) return;
    setRequeuePending(true);
    try {
      await onRequeueProcess();
      setRequeueConfirmOpen(false);
    } finally {
      setRequeuePending(false);
    }
  }, [onRequeueProcess]);

  const performUnbookmark = React.useCallback(async () => {
    if (!bookmarkHref || !bookmarkKey || !bookmarkLabel) return;
    setUnbookmarkPending(true);
    const toastUpdating = getT(TRANSLATION_KEYS.BOOKMARK_TOAST_UPDATING, language, defaultLang);
    const toastRemoved = getT(TRANSLATION_KEYS.BOOKMARK_TOAST_REMOVED, language, defaultLang);
    const toastId = toast.loading(toastUpdating);
    try {
      await toggleBookmark({
        fullUrl: bookmarkHref,
        bookmarkKey,
        label: bookmarkLabel,
        labelMetadata: bookmarkMetadata ?? {},
      });
      toast.success(toastRemoved, { id: toastId });
      setUnbookmarkConfirmOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Bookmark failed', { id: toastId });
    } finally {
      setUnbookmarkPending(false);
    }
  }, [
    bookmarkHref,
    bookmarkKey,
    bookmarkLabel,
    bookmarkMetadata,
    toggleBookmark,
    language,
    defaultLang,
  ]);

  const handlePrintNavigate = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
      }
      if (!printHref) return;
      closeEllipsisMenu();
      e.preventDefault();
      window.open(printHref, '_blank', 'noopener,noreferrer');
    },
    [printHref, stopPropagation, closeEllipsisMenu]
  );

  const hasGraphAnalysis = Boolean(onGraphAnalysis || graphAnalysisHref || graphAnalysisLocked);
  const hasDeleteLocked = deleteLocked && !onDelete;

  const graphAnalysisMenuLabel =
    graphAnalysisLabel ?? getT(TRANSLATION_KEYS.GRAPH_ANALYSIS_MENU_ITEM, language, defaultLang);
  const timesheetAnalysisMenuLabel =
    timesheetAnalysisLabel ??
    getT(TRANSLATION_KEYS.TIMESHEET_ANALYSIS_MENU_ITEM, language, defaultLang);
  const whiteboardsMenuLabel =
    whiteboardsLabel ?? getT(TRANSLATION_KEYS.WHITEBOARDS_MENU_ITEM, language, defaultLang);
  const graphAnalysisLockedTooltip = getT(
    TRANSLATION_KEYS.GRAPH_ANALYSIS_FEATURE_LOCKED_TOOLTIP,
    language,
    defaultLang,
  );

  const handleGraphAnalysisNavigate = React.useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (stopPropagation) {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
      }
      if (!graphAnalysisHref) return;
      closeEllipsisMenu();
      e.preventDefault();
      window.open(graphAnalysisHref, '_blank', 'noopener,noreferrer');
    },
    [graphAnalysisHref, stopPropagation, closeEllipsisMenu]
  );

  const labels: Record<ActionKey, string> = {
    view: getT(TRANSLATION_KEYS.BUTTON_VIEW, language, defaultLang),
    print: getT(TRANSLATION_KEYS.BUTTON_PRINT, language, defaultLang),
    share: shareLabel,
    addChild: getT(TRANSLATION_KEYS.ACTION_ADD_CHILD, language, defaultLang),
    addChildWithAi: getT(TRANSLATION_KEYS.ACTION_ADD_CHILD_WITH_AI, language, defaultLang),
    changeParent: getT(TRANSLATION_KEYS.ACTION_CHANGE_PARENT, language, defaultLang),
    discussions: getT(TRANSLATION_KEYS.DISCUSSION_TITLE_DIALOG, language, defaultLang),
    auditTrail: getT(TRANSLATION_KEYS.AUDIT_TRAIL_MENU_ITEM, language, defaultLang),
    edit: editLabel ?? getT(TRANSLATION_KEYS.BUTTON_EDIT, language, defaultLang),
    delete: getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang),
  };

  const allowedSet = React.useMemo(() => schemaPermissionsAllowedSet(permissions), [permissions]);
  const isAllowed = (key: ActionKey) => {
    if (allowedSet == null) return true;
    if (allowedSet.has(key)) return true;
    // Hierarchy convenience: edit permission implies hierarchy edit actions.
    if ((key === 'addChild' || key === 'addChildWithAi' || key === 'changeParent') && allowedSet.has('edit')) return true;
    // Schemas often declare coarse permissions (e.g. ['view', 'edit']) without listing delete,
    // discussions, or auditTrail. Treat those as implied so row overflow menus still appear.
    if (key === 'delete' && allowedSet.has('edit')) return true;
    if (
      (key === 'discussions' || key === 'auditTrail' || key === 'print' || key === 'share') &&
      (allowedSet.has('view') || allowedSet.has('edit'))
    )
      return true;
    return false;
  };

  /** Only keys that actually render as inline buttons; must match what excludes items from the overflow menu. */
  const outKeys = (outOfEllipsis ?? []).filter((key) => {
    if (!isAllowed(key)) return false;
    if (actionMeta[key].handler(props)) return true;
    // Keep view/edit/delete slots while spinning even if the parent cleared the handler mid-load.
    if ((key === 'view' || key === 'edit' || key === 'delete') && isActionBusy(key)) return true;
    return false;
  });
  const outSet = new Set(outKeys);
  const inKeys = menuOrder.filter((key) => {
    if (!isAllowed(key)) return false;
    if (key === 'delete' && hasDeleteLocked) return true;
    const h = actionMeta[key].handler(props);
    return h != null && !outSet.has(key);
  });

  const ellipsisQuickActionItems = ellipsisQuickActions ?? [];

  const hasBookmarkAction = Boolean(bookmarkHref && bookmarkKey && bookmarkLabel);

  const hasAnyAction =
    outKeys.length > 0 ||
    inKeys.length > 0 ||
    ellipsisQuickActionItems.length > 0 ||
    hasBookmarkAction ||
    Boolean(onColumnMapping) ||
    Boolean(onFilter) ||
    hasGraphAnalysis ||
    hasDeleteLocked ||
    Boolean(onContentTypesBusinessRules) ||
    Boolean(onRequeueProcess) ||
    Boolean(onEditAdmin);
  if (!hasAnyAction) {
    return null;
  }

  const count = discussionCount != null && discussionCount > 0 ? Math.min(discussionCount, 99) : 0;

  const menuContentClasses = cn(
    'overflow-hidden rounded-xl border p-1.5 shadow-lg',
    'min-w-48 w-max max-w-[min(18rem,calc(100vw-1.5rem))]',
    'data-[state=open]:animate-in data-[state=closed]:animate-out',
    'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
    'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
    'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2',
    'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-100 dark:text-slate-900',
  );

  /** Menu row hover — solid chip wash + press (clearer than faint aurora). */
  const auroraItemHover =
    'hover:bg-slate-100 hover:text-slate-900 focus:bg-slate-100 focus:text-slate-900 ' +
    'dark:hover:bg-white/10 dark:hover:text-white dark:focus:bg-white/10 dark:focus:text-white';

  const itemClasses = cn(
    'relative flex cursor-pointer select-none items-center rounded-lg px-2.5 py-1.5 !text-xs outline-none',
    'transition-[background-color,color] duration-150 ease-out',
    'text-slate-800 dark:text-slate-200',
    auroraItemHover,
  );

  const triggerProps = stopPropagation
    ? {
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
        onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      }
    : {};

  const iconButtonSize = '!h-10 !min-h-10 !w-10 !min-w-10';
  const iconButtonSizeBig = '!h-10 !min-h-10 !w-10 !min-w-10';
  const sizeClass = showBig ? iconButtonSizeBig : iconButtonSize;
  const iconButtonMotion =
    'transition-[background-color,border-color,color,box-shadow] duration-150 ease-out ' +
    'active:bg-slate-200/80 dark:active:bg-white/15 motion-reduce:transition-colors';

  const auroraButtonHover =
    'hover:border-slate-300/90 hover:bg-slate-100 hover:!text-slate-900 hover:shadow-sm ' +
    'dark:hover:border-white/20 dark:hover:bg-white/12 dark:hover:!text-white';

  const baseButtonClass = cn(
    sizeClass,
    'rounded-full gap-0! items-center justify-center [&_svg]:block',
    'text-slate-500 dark:text-slate-300',
    iconButtonMotion,
    auroraButtonHover,
  );
  const destructiveButtonClass = cn(
    sizeClass,
    'rounded-full gap-0! items-center justify-center [&_svg]:block',
    iconButtonMotion,
    'hover:bg-red-50 hover:border-red-200 hover:!text-red-600 hover:shadow-sm',
    'dark:hover:bg-red-500/15 dark:hover:border-red-500/40 dark:hover:!text-red-400',
  );
  const minimalButtonClass = cn(
    'h-7! min-h-7! w-7! min-w-7! rounded-full p-0 gap-0! items-center justify-center [&_svg]:block bg-transparent',
    'text-slate-500 dark:text-slate-300 border-0 shadow-none',
    iconButtonMotion,
    'hover:bg-white hover:text-slate-900 hover:shadow-sm',
    'dark:hover:bg-white/15 dark:hover:text-zinc-50',
  );
  const minimalDestructiveButtonClass = cn(
    'h-7! min-h-7! w-7! min-w-7! rounded-full p-0 gap-0! items-center justify-center [&_svg]:block bg-transparent',
    'text-slate-500 dark:text-slate-300 border-0 shadow-none',
    iconButtonMotion,
    'hover:bg-red-50 hover:text-red-600 hover:shadow-sm',
    'dark:hover:bg-red-500/15 dark:hover:text-red-400',
  );

  const wrapProps = stopPropagation
    ? { onClick: (e: React.MouseEvent) => e.stopPropagation(), onMouseDown: (e: React.MouseEvent) => e.stopPropagation() }
    : {};

  const outButtons = outKeys.map((key) => {
    const meta = actionMeta[key];
    const handler = meta.handler(props);
    const busyKey = key === 'view' || key === 'edit' || key === 'delete' ? key : null;
    const busy = busyKey ? isActionBusy(busyKey) : false;
    // Keep the button mounted while busy so the spinner stays visible even if the
    // parent temporarily clears onEdit/onView/onDelete during load.
    if (!handler && !busy) return null;
    const Icon = meta.Icon;
    const lockedByOther = Boolean(busyKey && anyInlineBusy && !busy);
    const buttonClass = cn(
      'relative',
      minimalButtons
        ? (meta.isDestructive ? minimalDestructiveButtonClass : minimalButtonClass)
        : (meta.isDestructive ? destructiveButtonClass : baseButtonClass),
      (busy || lockedByOther) && 'opacity-70 cursor-wait',
    );
    const iconClass = cn(minimalButtons ? 'h-3.5 w-3.5' : 'h-4 w-4', 'block shrink-0');
    const spinnerClass = cn(
      iconClass,
      'animate-spin',
      meta.isDestructive ? 'text-red-500' : 'text-violet-500',
    );
    if (key === 'view' && viewHref) {
      // Real <a> so Ctrl/Cmd/middle-click use native "open in new tab".
      if (busy || lockedByOther) {
        return (
          <Button
            key={key}
            type="button"
            variant={minimalButtons ? 'ghost' : 'square'}
            size="icon"
            className={buttonClass}
            aria-label={labels[key]}
            disabled
            aria-busy={busy}
          >
            {busy ? (
              <Loader2 className={spinnerClass} aria-hidden />
            ) : (
              <Icon className={iconClass} />
            )}
          </Button>
        );
      }
      return (
        <Button
          key={key}
          asChild
          variant={minimalButtons ? 'ghost' : 'square'}
          size="icon"
          className={buttonClass}
        >
          <a
            href={viewHref}
            aria-label={labels[key]}
            onClick={handleViewNavigate}
            onMouseDown={handleViewLinkMouseDown}
          >
            <Icon className={iconClass} />
          </a>
        </Button>
      );
    }
    if (key === 'edit' && editHref) {
      if (busy || lockedByOther) {
        return (
          <Button
            key={key}
            type="button"
            variant={minimalButtons ? 'ghost' : 'square'}
            size="icon"
            className={buttonClass}
            aria-label={labels[key]}
            disabled
            aria-busy={busy}
          >
            {busy ? (
              <Loader2 className={spinnerClass} aria-hidden />
            ) : (
              <Icon className={iconClass} />
            )}
          </Button>
        );
      }
      return (
        <Button
          key={key}
          asChild
          variant={minimalButtons ? 'ghost' : 'square'}
          size="icon"
          className={buttonClass}
        >
          <a
            href={editHref}
            aria-label={labels[key]}
            onClick={handleEditNavigate}
            onMouseDown={handleEditLinkMouseDown}
          >
            <Icon className={iconClass} />
          </a>
        </Button>
      );
    }
    if (busyKey) {
      return (
        <Button
          key={key}
          type="button"
          variant={minimalButtons ? 'ghost' : 'square'}
          size="icon"
          className={buttonClass}
          disabled={busy || lockedByOther}
          aria-busy={busy}
          aria-label={labels[key]}
          onClick={() => {
            if (!handler || busy || lockedByOther) return;
            void runBusyAction(busyKey, handler);
          }}
        >
          {busy ? (
            <Loader2 className={spinnerClass} aria-hidden />
          ) : (
            <Icon className={iconClass} />
          )}
        </Button>
      );
    }
    return (
      <Button
        key={key}
        type="button"
        variant={minimalButtons ? 'ghost' : 'square'}
        size="icon"
        className={buttonClass}
        onClick={handler}
        aria-label={labels[key]}
      >
        <Icon className={iconClass} />
      </Button>
    );
  });

  const ellipsisMenu =
    inKeys.length > 0 ||
    ellipsisQuickActionItems.length > 0 ||
    hasBookmarkAction ||
    onColumnMapping ||
    onFilter ||
    hasGraphAnalysis ||
    onContentTypesBusinessRules ||
    onRequeueProcess ||
    onEditAdmin ? (
      <DropdownMenu modal={false} open={ellipsisOpen} onOpenChange={handleEllipsisOpenChange}>
        <DropdownMenuTrigger asChild>
          {hideEllipsisTrigger ? (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="pointer-events-none block h-px w-px overflow-hidden opacity-0"
            />
          ) : plainTrigger || minimalButtons ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className={cn(
                'relative overflow-visible gap-0! items-center justify-center bg-transparent p-0 text-slate-500 dark:text-slate-300',
                iconButtonMotion,
                'hover:bg-white hover:text-slate-900 hover:shadow-sm',
                'dark:hover:bg-white/15 dark:hover:text-zinc-50',
                'transition-[background-color,color,background-image] duration-200',
                'hover:bg-gradient-to-br hover:from-violet-50/90 hover:via-fuchsia-50/40 hover:to-orange-50/35 hover:text-violet-800',
                'dark:hover:from-violet-500/20 dark:hover:via-violet-500/10 dark:hover:to-orange-400/12 dark:hover:text-orange-100',
                minimalButtons && 'h-7! min-h-7! w-7! min-w-7! rounded-full',
                count > 0 && 'me-0.5 mt-0.5',
              )}
              {...triggerProps}
            >
              <MoreVertical className={cn(minimalButtons ? 'h-3.5 w-3.5' : 'h-4 w-4', 'block shrink-0')} />
              {count > 0 && (
                <span
                  className={cn(
                    'pointer-events-none absolute flex items-center justify-center rounded-full font-bold tabular-nums leading-none',
                    'bg-violet-600 text-white shadow-md ring-2 ring-white dark:ring-slate-900',
                    minimalButtons
                      ? '-top-1 -end-1 min-h-[18px] min-w-[18px] px-1 text-[10px]'
                      : '-top-1.5 -end-1.5 min-h-5 min-w-5 px-1.5 text-[11px]',
                  )}
                >
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              variant="square"
              size="icon"
              className={cn(
                'relative overflow-visible gap-0! items-center justify-center',
                baseButtonClass,
                count > 0 && 'me-0.5 mt-0.5',
              )}
              {...triggerProps}
            >
              <MoreVertical className="block h-4 w-4 shrink-0" />
              {count > 0 && (
                <span className="pointer-events-none absolute -top-1.5 -end-1.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-violet-600 px-1.5 text-[11px] font-bold tabular-nums leading-none text-white shadow-md ring-2 ring-white dark:ring-slate-900">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </Button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={hideEllipsisTrigger ? 'start' : 'end'}
          side={hideEllipsisTrigger ? 'right' : 'bottom'}
          sideOffset={hideEllipsisTrigger ? 0 : 10}
          collisionPadding={16}
          avoidCollisions
          dir={menuDir}
          className={menuContentClasses}
        >
          {(() => {
            const items: React.ReactNode[] = [];

            if (hasBookmarkAction && bookmarkHref && bookmarkKey && bookmarkLabel) {
              items.push(
                <DropdownMenuItem
                  key="bookmark-toggle"
                  onSelect={(e) => e.preventDefault()}
                  className={cn(itemClasses, 'p-0 focus:bg-transparent')}
                >
                  <BookmarkToggleButton
                    fullUrl={bookmarkHref}
                    bookmarkKey={bookmarkKey}
                    label={bookmarkLabel}
                    labelMetadata={bookmarkMetadata}
                    variant="menu-item"
                    showTooltip={false}
                    forceShow
                    className="w-full rounded-none"
                    onInteract={closeEllipsisMenu}
                    onRemoveRequest={handleBookmarkRemoveRequest}
                  />
                </DropdownMenuItem>,
              );
              if (ellipsisQuickActionItems.length > 0 || inKeys.length > 0) {
                items.push(<DropdownMenuSeparator key="bookmark-separator" />);
              }
            }

            for (const action of ellipsisQuickActionItems) {
              const label = resolveDisplayLabel(action.label, language, defaultLang);
              const isFieldMoreInfo = isFieldMoreInfoQuickActionId(action.id);
              items.push(
                <DropdownMenuItem
                  key={`qa-${action.id}`}
                  onSelect={() => {
                    if (onEllipsisQuickAction) {
                      runEllipsisMenuAction(() => onEllipsisQuickAction(action));
                    } else {
                      closeEllipsisMenu();
                    }
                  }}
                  className={cn(itemClasses, isFieldMoreInfo && FIELD_MORE_INFO_ITEM_COLOR)}
                >
                  {action.icon ? (
                    <IconRenderer
                      iconName={action.icon}
                      className={
                        isFieldMoreInfo
                          ? FIELD_MORE_INFO_ICON_COLOR
                          : 'me-2.5 h-3.5 w-3.5'
                      }
                    />
                  ) : null}
                  <span>{label}</span>
                </DropdownMenuItem>,
              );
            }

            if (ellipsisQuickActionItems.length > 0 && inKeys.length > 0) {
              items.push(<DropdownMenuSeparator key="qa-separator" />);
            }

            // Keep delete for the end of the menu (after extras like graph / whiteboards).
            const keysBeforeDelete = inKeys.filter((key) => key !== 'delete');
            const showDeleteInMenu = inKeys.includes('delete') || hasDeleteLocked;

            for (const key of keysBeforeDelete) {
              const meta = actionMeta[key];
              const handler = meta.handler(props);
              if (!handler) continue;
              const Icon = meta.Icon;
              const itemClassName = cn(
                itemClasses,
                meta.isDestructive && 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 focus:bg-red-50 dark:focus:bg-red-500/10'
              );

              if (key === 'view' && viewHref) {
                items.push(
                  <DropdownMenuItem key={key} asChild onSelect={closeEllipsisMenu}>
                    <a
                      href={viewHref}
                      className={itemClassName}
                      onClick={handleViewNavigate}
                      onMouseDown={handleViewLinkMouseDown}
                    >
                      <Icon className="me-2.5 h-3.5 w-3.5" />
                      <span>{labels[key]}</span>
                    </a>
                  </DropdownMenuItem>
                );
                continue;
              }

              if (key === 'edit' && editHref) {
                items.push(
                  <DropdownMenuItem key={key} asChild onSelect={closeEllipsisMenu}>
                    <a
                      href={editHref}
                      className={itemClassName}
                      onClick={handleEditNavigate}
                      onMouseDown={handleEditLinkMouseDown}
                    >
                      <Icon className="me-2.5 h-3.5 w-3.5" />
                      <span>{labels[key]}</span>
                    </a>
                  </DropdownMenuItem>
                );
                continue;
              }

              if (key === 'print' && printHref) {
                items.push(
                  <DropdownMenuItem key={key} asChild onSelect={closeEllipsisMenu}>
                    <a
                      href={printHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={itemClassName}
                      onClick={handlePrintNavigate}
                      onMouseDown={(e) => stopPropagation && e.stopPropagation()}
                    >
                      <Icon className="me-2.5 h-3.5 w-3.5" />
                      <span>{labels[key]}</span>
                    </a>
                  </DropdownMenuItem>
                );
                continue;
              }

              if (key === 'discussions') {
                items.push(
                  <DropdownMenuItem
                    key={key}
                    onSelect={() => runEllipsisMenuAction(handler)}
                    className={itemClassName}
                  >
                    <Icon className="me-2.5 h-3.5 w-3.5" />
                    <span className="flex-1">{labels[key]}</span>
                    {count > 0 ? (
                      <span className="ms-2 min-w-5 h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-400/30 tabular-nums">
                        {count > 99 ? '99+' : count}
                      </span>
                    ) : null}
                  </DropdownMenuItem>
                );
                continue;
              }

              items.push(
                <DropdownMenuItem
                  key={key}
                  onSelect={() => runEllipsisMenuAction(handler)}
                  className={itemClassName}
                >
                  <Icon className="me-2.5 h-3.5 w-3.5" />
                  <span>{labels[key]}</span>
                </DropdownMenuItem>
              );
            }

            if (onColumnMapping || onFilter) {
              if (onColumnMapping) {
                items.push(
                  <DropdownMenuItem
                    key="column-mapping"
                    onSelect={() => runEllipsisMenuAction(() => onColumnMapping())}
                    className={itemClasses}
                  >
                    <LayoutGrid className="me-2.5 h-3.5 w-3.5" />
                    <span>{columnMappingLabel ?? getT(TRANSLATION_KEYS.CHART_COLUMN_MAPPING_MENU_ITEM, language, defaultLang)}</span>
                  </DropdownMenuItem>
                );
              }
              if (onFilter) {
                items.push(
                  <DropdownMenuItem
                    key="tile-filter"
                    onSelect={() => runEllipsisMenuAction(() => onFilter())}
                    className={itemClasses}
                  >
                    <Filter className="me-2.5 h-3.5 w-3.5" />
                    <span>{filterLabel ?? getT(TRANSLATION_KEYS.CHART_TILE_FILTER_MENU_ITEM, language, defaultLang)}</span>
                  </DropdownMenuItem>
                );
              }
            }

            if (onGraphAnalysis) {
              items.push(
                <DropdownMenuItem
                  key="graph-analysis"
                  onSelect={() => runEllipsisMenuAction(onGraphAnalysis)}
                  className={itemClasses}
                >
                  <Network className="me-2.5 h-3.5 w-3.5" />
                  <span>{graphAnalysisMenuLabel}</span>
                </DropdownMenuItem>
              );
            } else if (graphAnalysisHref) {
              items.push(
                <DropdownMenuItem key="graph-analysis" asChild onSelect={closeEllipsisMenu}>
                  <a
                    href={graphAnalysisHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={itemClasses}
                    onClick={handleGraphAnalysisNavigate}
                    onMouseDown={(e) => stopPropagation && e.stopPropagation()}
                  >
                    <Network className="me-2.5 h-3.5 w-3.5" />
                    <span>{graphAnalysisMenuLabel}</span>
                  </a>
                </DropdownMenuItem>
              );
            } else if (graphAnalysisLocked) {
              items.push(
                <TooltipProvider key="graph-analysis-locked-tooltip" delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuItem
                        onSelect={(e) => e.preventDefault()}
                        className={cn(
                          itemClasses,
                          'cursor-default opacity-60 hover:bg-transparent focus:bg-transparent dark:hover:bg-transparent dark:focus:bg-transparent',
                        )}
                      >
                        <Network className="me-2.5 h-3.5 w-3.5" />
                        <span className="flex-1">{graphAnalysisMenuLabel}</span>
                        <Lock className="ms-2 h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                      </DropdownMenuItem>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="max-w-xs text-start">
                      {graphAnalysisLockedTooltip}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            }

            if (onTimesheetAnalysis) {
              items.push(
                <DropdownMenuItem
                  key="timesheet-analysis"
                  onSelect={() => runEllipsisMenuAction(onTimesheetAnalysis)}
                  className={itemClasses}
                >
                  <Clock className="me-2.5 h-3.5 w-3.5" />
                  <span>{timesheetAnalysisMenuLabel}</span>
                </DropdownMenuItem>
              );
            }

            if (onWhiteboards) {
              items.push(
                <DropdownMenuItem
                  key="whiteboards"
                  onSelect={() => runEllipsisMenuAction(onWhiteboards)}
                  className={itemClasses}
                >
                  <Presentation className="me-2.5 h-3.5 w-3.5" />
                  <span>{whiteboardsMenuLabel}</span>
                </DropdownMenuItem>
              );
            }

            if (onAttachments) {
              items.push(
                <DropdownMenuItem
                  key="attachments"
                  onSelect={() => runEllipsisMenuAction(onAttachments)}
                  className={itemClasses}
                >
                  <Paperclip className="me-2.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-300" />
                  <span>
                    {attachmentsLabel ??
                      getT(TRANSLATION_KEYS.ATTACHMENTS_MENU_ITEM, language, defaultLang)}
                  </span>
                </DropdownMenuItem>,
              );
            }

            if (onContentTypesBusinessRules) {
              if (items.length > 0) {
                items.push(<DropdownMenuSeparator key="content-types-br-separator" />);
              }
              items.push(
                <DropdownMenuItem
                  key="content-types-business-rules"
                  onSelect={() => runEllipsisMenuAction(onContentTypesBusinessRules)}
                  className={itemClasses}
                >
                  <FlaskConical className="me-2.5 h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                  <span>
                    {contentTypesBusinessRulesLabel ??
                      getT(
                        TRANSLATION_KEYS.FORM_MENU_CONTENT_TYPES_AND_BUSINESS_RULES,
                        language,
                        defaultLang,
                      )}
                  </span>
                </DropdownMenuItem>,
              );
            }

            if (onRecordSecurity) {
              if (items.length > 0) {
                items.push(<DropdownMenuSeparator key="record-security-separator" />);
              }
              items.push(
                <DropdownMenuItem
                  key="record-security"
                  onSelect={() => runEllipsisMenuAction(onRecordSecurity)}
                  className={itemClasses}
                >
                  <Shield className="me-2.5 h-3.5 w-3.5 text-violet-600 dark:text-violet-300" />
                  <span>
                    {recordSecurityLabel ??
                      getT(TRANSLATION_KEYS.WHITEBOARD_SECURITY, language, defaultLang)}
                  </span>
                </DropdownMenuItem>,
              );
            }

            if (onEditAdmin) {
              if (items.length > 0) {
                items.push(<DropdownMenuSeparator key="edit-admin-separator" />);
              }
              items.push(
                <DropdownMenuItem
                  key="edit-admin"
                  onSelect={() => runEllipsisMenuAction(onEditAdmin)}
                  className={cn(itemClasses, 'text-amber-700 dark:text-amber-300')}
                >
                  <Shield className="me-2.5 h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                  <span>
                    {editAdminLabel ??
                      getT(
                        processFlowTranslationKeys.PROCESS_FLOW_EDIT_ADMIN,
                        language,
                        defaultLang,
                      )}
                  </span>
                </DropdownMenuItem>,
              );
            }

            if (onRequeueProcess) {
              if (items.length > 0) {
                items.push(<DropdownMenuSeparator key="requeue-process-separator" />);
              }
              items.push(
                <DropdownMenuItem
                  key="requeue-process"
                  onSelect={handleRequeueProcessRequest}
                  className={cn(itemClasses, 'text-cyan-700 dark:text-cyan-300')}
                >
                  <RotateCcw className="me-2.5 h-3.5 w-3.5 text-cyan-600 dark:text-cyan-300" />
                  <span>
                    {requeueProcessLabel ??
                      getT(
                        processFlowTranslationKeys.PROCESS_FLOW_REQUEUE_MENU,
                        language,
                        defaultLang,
                      )}
                  </span>
                </DropdownMenuItem>,
              );
            }

            if (showDeleteInMenu) {
              if (items.length > 0) {
                items.push(<DropdownMenuSeparator key="delete-separator" />);
              }
              if (hasDeleteLocked) {
                const deleteTooltip =
                  deleteLockedTooltip ??
                  getT(TRANSLATION_KEYS.BUTTON_DELETE, language, defaultLang);
                items.push(
                  <Tooltip key="delete-locked">
                    <TooltipTrigger asChild>
                      <DropdownMenuItem
                        onSelect={(e) => e.preventDefault()}
                        className={cn(
                          itemClasses,
                          'cursor-default text-red-600/70 dark:text-red-400/70 opacity-60 hover:bg-transparent focus:bg-transparent dark:hover:bg-transparent dark:focus:bg-transparent',
                        )}
                      >
                        <Trash2 className="me-2.5 h-3.5 w-3.5" />
                        <span className="flex-1">{labels.delete}</span>
                        <Lock className="ms-2 h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                      </DropdownMenuItem>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="max-w-xs text-start">
                      {deleteTooltip}
                    </TooltipContent>
                  </Tooltip>,
                );
              } else {
                const handler = actionMeta.delete.handler(props);
                if (handler) {
                  const deleteBusy = isActionBusy('delete');
                  items.push(
                    <DropdownMenuItem
                      key="delete"
                      disabled={deleteBusy || anyInlineBusy}
                      onSelect={(e) => {
                        if (deleteBusy || anyInlineBusy) {
                          e.preventDefault();
                          return;
                        }
                        closeEllipsisMenu();
                        deferMenuAction(() => {
                          void runBusyAction('delete', handler);
                        });
                      }}
                      className={cn(
                        itemClasses,
                        'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 focus:bg-red-50 dark:focus:bg-red-500/10',
                        (deleteBusy || anyInlineBusy) && 'opacity-70 cursor-wait',
                      )}
                    >
                      {deleteBusy ? (
                        <Loader2 className="me-2.5 h-3.5 w-3.5 animate-spin text-red-500" aria-hidden />
                      ) : (
                        <Trash2 className="me-2.5 h-3.5 w-3.5" />
                      )}
                      <span>{labels.delete}</span>
                    </DropdownMenuItem>,
                  );
                }
              }
            }

            return items;
          })()}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const bookmarkUnbookmarkDialog =
    hasBookmarkAction && bookmarkHref && bookmarkKey && bookmarkLabel ? (
      <ConfirmationMessage
        isOpen={unbookmarkConfirmOpen}
        onOpenChange={setUnbookmarkConfirmOpen}
        title={getT(TRANSLATION_KEYS.BOOKMARK_CONFIRM_UNBOOKMARK_TITLE, language, defaultLang)}
        message={getT(TRANSLATION_KEYS.BOOKMARK_CONFIRM_UNBOOKMARK_MESSAGE, language, defaultLang)}
        variant="warning"
        buttons={[
          {
            label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
            variant: 'outline',
            action: () => {
              if (unbookmarkPending) return;
              setUnbookmarkConfirmOpen(false);
            },
            disabled: unbookmarkPending,
          },
          {
            label: getT(TRANSLATION_KEYS.BOOKMARK_REMOVE, language, defaultLang),
            variant: 'destructive',
            icon: 'BookmarkX',
            action: () => performUnbookmark(),
            disabled: unbookmarkPending,
            loading: unbookmarkPending,
          },
        ]}
      />
    ) : null;

  const requeueProcessDialog = onRequeueProcess ? (
    <ConfirmationMessage
      isOpen={requeueConfirmOpen}
      onOpenChange={setRequeueConfirmOpen}
      title={getT(processFlowTranslationKeys.PROCESS_FLOW_REQUEUE_CONFIRM_TITLE, language, defaultLang)}
      message={getT(processFlowTranslationKeys.PROCESS_FLOW_REQUEUE_CONFIRM_MESSAGE, language, defaultLang)}
      variant="warning"
      buttons={[
        {
          label: getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang),
          variant: 'outline',
          action: () => {
            if (requeuePending) return;
            setRequeueConfirmOpen(false);
          },
          disabled: requeuePending,
        },
        {
          label: getT(processFlowTranslationKeys.PROCESS_FLOW_REQUEUE_CONFIRM_ACTION, language, defaultLang),
          variant: 'default',
          icon: 'RotateCcw',
          action: () => performRequeueProcess(),
          disabled: requeuePending,
          loading: requeuePending,
        },
      ]}
    />
  ) : null;

  const actionsRowClass = cn('flex items-center', minimalButtons ? 'gap-2' : 'gap-1');

  if (variant === 'section') {
    type SectionRow = {
      id: string;
      label: string;
      Icon: React.ComponentType<{ className?: string }>;
      colorClass: string;
      onClick?: () => void;
      href?: string;
      targetBlank?: boolean;
      disabled?: boolean;
      locked?: boolean;
      badgeCount?: number;
    };

    const rows: SectionRow[] = [];

    const pushKey = (key: ActionKey) => {
      if (!isAllowed(key)) return;
      const meta = actionMeta[key];
      const handler = meta.handler(props);
      if (!handler && !(key === 'delete' && hasDeleteLocked)) return;
      const colorClass = meta.isDestructive
        ? 'text-red-600 dark:text-red-400'
        : 'text-slate-800 dark:text-slate-200';
      if (key === 'view' && viewHref) {
        rows.push({
          id: key,
          label: labels[key],
          Icon: meta.Icon,
          colorClass,
          href: viewHref,
          onClick: () => handler?.(),
        });
        return;
      }
      if (key === 'edit' && editHref) {
        rows.push({
          id: key,
          label: labels[key],
          Icon: meta.Icon,
          colorClass,
          href: editHref,
          onClick: () => handler?.(),
        });
        return;
      }
      if (key === 'print' && printHref) {
        rows.push({
          id: key,
          label: labels[key],
          Icon: meta.Icon,
          colorClass,
          href: printHref,
          targetBlank: true,
          onClick: () => {
            window.open(printHref, '_blank', 'noopener,noreferrer');
          },
        });
        return;
      }
      if (key === 'delete' && hasDeleteLocked) {
        rows.push({
          id: key,
          label: labels[key],
          Icon: meta.Icon,
          colorClass: 'text-red-600/70 dark:text-red-400/70',
          locked: true,
          disabled: true,
        });
        return;
      }
      if (!handler) return;
      rows.push({
        id: key,
        label: labels[key],
        Icon: meta.Icon,
        colorClass,
        onClick: () => {
          if (key === 'view' || key === 'edit' || key === 'delete') {
            void runBusyAction(key, handler);
          } else {
            handler();
          }
        },
        badgeCount: key === 'discussions' && count > 0 ? count : undefined,
      });
    };

    // Section lists every available action (ignore outOfEllipsis split).
    for (const key of menuOrder) {
      pushKey(key);
    }

    for (const action of ellipsisQuickActionItems) {
      const label = resolveDisplayLabel(action.label, language, defaultLang);
      const isFieldMoreInfo = isFieldMoreInfoQuickActionId(action.id);
      rows.push({
        id: `qa-${action.id}`,
        label,
        Icon: ({ className }) =>
          action.icon ? (
            <IconRenderer iconName={action.icon} className={className} />
          ) : (
            <MoreVertical className={className} />
          ),
        colorClass: isFieldMoreInfo
          ? FIELD_MORE_INFO_ITEM_COLOR
          : 'text-slate-800 dark:text-slate-200',
        onClick: onEllipsisQuickAction
          ? () => onEllipsisQuickAction(action)
          : undefined,
      });
    }

    if (onColumnMapping) {
      rows.push({
        id: 'column-mapping',
        label:
          columnMappingLabel ??
          getT(TRANSLATION_KEYS.CHART_COLUMN_MAPPING_MENU_ITEM, language, defaultLang),
        Icon: LayoutGrid,
        colorClass: 'text-slate-800 dark:text-slate-200',
        onClick: onColumnMapping,
      });
    }
    if (onFilter) {
      rows.push({
        id: 'tile-filter',
        label:
          filterLabel ??
          getT(TRANSLATION_KEYS.CHART_TILE_FILTER_MENU_ITEM, language, defaultLang),
        Icon: Filter,
        colorClass: 'text-slate-800 dark:text-slate-200',
        onClick: onFilter,
      });
    }
    if (onGraphAnalysis || graphAnalysisHref || graphAnalysisLocked) {
      rows.push({
        id: 'graph-analysis',
        label: graphAnalysisMenuLabel,
        Icon: Network,
        colorClass: graphAnalysisLocked
          ? 'text-slate-500 dark:text-slate-400'
          : 'text-slate-800 dark:text-slate-200',
        locked: graphAnalysisLocked,
        disabled: graphAnalysisLocked,
        href: !graphAnalysisLocked && !onGraphAnalysis ? graphAnalysisHref : undefined,
        targetBlank: Boolean(graphAnalysisHref && !onGraphAnalysis),
        onClick: onGraphAnalysis,
      });
    }
    if (onTimesheetAnalysis) {
      rows.push({
        id: 'timesheet-analysis',
        label: timesheetAnalysisMenuLabel,
        Icon: Clock,
        colorClass: 'text-slate-800 dark:text-slate-200',
        onClick: onTimesheetAnalysis,
      });
    }
    if (onWhiteboards) {
      rows.push({
        id: 'whiteboards',
        label: whiteboardsMenuLabel,
        Icon: Presentation,
        colorClass: 'text-slate-800 dark:text-slate-200',
        onClick: onWhiteboards,
      });
    }
    if (onAttachments) {
      rows.push({
        id: 'attachments',
        label:
          attachmentsLabel ??
          getT(TRANSLATION_KEYS.ATTACHMENTS_MENU_ITEM, language, defaultLang),
        Icon: Paperclip,
        colorClass: 'text-sky-700 dark:text-sky-300',
        onClick: onAttachments,
      });
    }
    if (onContentTypesBusinessRules) {
      rows.push({
        id: 'content-types-business-rules',
        label:
          contentTypesBusinessRulesLabel ??
          getT(
            TRANSLATION_KEYS.FORM_MENU_CONTENT_TYPES_AND_BUSINESS_RULES,
            language,
            defaultLang,
          ),
        Icon: FlaskConical,
        colorClass: 'text-violet-700 dark:text-violet-300',
        onClick: onContentTypesBusinessRules,
      });
    }
    if (onRecordSecurity) {
      rows.push({
        id: 'record-security',
        label:
          recordSecurityLabel ??
          getT(TRANSLATION_KEYS.WHITEBOARD_SECURITY, language, defaultLang),
        Icon: Shield,
        colorClass: 'text-violet-700 dark:text-violet-300',
        onClick: onRecordSecurity,
      });
    }
    if (onEditAdmin) {
      rows.push({
        id: 'edit-admin',
        label:
          editAdminLabel ??
          getT(processFlowTranslationKeys.PROCESS_FLOW_EDIT_ADMIN, language, defaultLang),
        Icon: Shield,
        colorClass: 'text-amber-700 dark:text-amber-300',
        onClick: onEditAdmin,
      });
    }
    if (onRequeueProcess) {
      rows.push({
        id: 'requeue-process',
        label:
          requeueProcessLabel ??
          getT(processFlowTranslationKeys.PROCESS_FLOW_REQUEUE_MENU, language, defaultLang),
        Icon: RotateCcw,
        colorClass: 'text-cyan-700 dark:text-cyan-300',
        onClick: () => setRequeueConfirmOpen(true),
      });
    }

    const resolvedSectionTitle =
      sectionTitle?.trim() ||
      getT(TRANSLATION_KEYS.DETAIL_LABEL_ACTIONS, language, defaultLang) ||
      getT(TRANSLATION_KEYS.LABEL_ACTIONS, language, defaultLang);

    const hasBookmarkRow = Boolean(
      hasBookmarkAction && bookmarkHref && bookmarkKey && bookmarkLabel,
    );

    if (rows.length === 0 && !hasBookmarkRow) {
      return null;
    }

    return (
      <>
        <div
          className={cn(
            'overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/95 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.18)] dark:border-white/[0.08] dark:bg-[#141416] dark:shadow-none',
            sectionClassName,
          )}
          {...wrapProps}
        >
          <div className="flex items-center gap-2.5 border-b border-slate-200/70 bg-slate-50/80 px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
            <span
              className={cn(
                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1',
                sectionColorClassName,
              )}
            >
              <IconRenderer iconName={sectionIcon} className="h-4 w-4" />
            </span>
            <h3 className="font-pitch-display text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
              {resolvedSectionTitle}
            </h3>
          </div>
          <div className="space-y-0.5 p-1.5">
            {hasBookmarkRow ? (
              <BookmarkToggleButton
                fullUrl={bookmarkHref!}
                bookmarkKey={bookmarkKey!}
                label={bookmarkLabel!}
                labelMetadata={bookmarkMetadata}
                variant="menu-item"
                showTooltip={false}
                forceShow
                className="w-full rounded-lg"
                onRemoveRequest={handleBookmarkRemoveRequest}
              />
            ) : null}
            {rows.map((row) => {
              const Icon = row.Icon;
              const content = (
                <>
                  <Icon className={cn('me-2.5 h-3.5 w-3.5 shrink-0', row.colorClass)} />
                  <span className={cn('flex-1 truncate text-start', row.colorClass)}>{row.label}</span>
                  {row.badgeCount != null && row.badgeCount > 0 ? (
                    <span className="ms-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500/15 px-1.5 text-[11px] font-semibold tabular-nums text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-400/30">
                      {row.badgeCount > 99 ? '99+' : row.badgeCount}
                    </span>
                  ) : null}
                  {row.locked ? (
                    <Lock className="ms-2 h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                  ) : null}
                </>
              );
              const rowClass = cn(
                'flex w-full items-center rounded-lg px-2.5 py-2 text-xs font-medium transition-[background-color,color,background-image] duration-200',
                !row.disabled && auroraItemHover,
                row.disabled && 'cursor-default opacity-60 hover:bg-transparent dark:hover:bg-transparent',
              );
              if (row.href && !row.disabled) {
                return (
                  <a
                    key={row.id}
                    href={row.href}
                    target={row.targetBlank ? '_blank' : undefined}
                    rel={row.targetBlank ? 'noopener noreferrer' : undefined}
                    className={rowClass}
                    onClick={(e) => {
                      if (stopPropagation) e.stopPropagation();
                      row.onClick?.();
                      if (row.targetBlank) e.preventDefault();
                    }}
                  >
                    {content}
                  </a>
                );
              }
              return (
                <button
                  key={row.id}
                  type="button"
                  disabled={row.disabled}
                  className={rowClass}
                  onClick={() => {
                    if (row.disabled) return;
                    row.onClick?.();
                  }}
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>
        {bookmarkUnbookmarkDialog}
        {requeueProcessDialog}
      </>
    );
  }

  if (outButtons.length > 0 && ellipsisMenu) {
    return (
      <>
        <div className={actionsRowClass} {...wrapProps}>
          {outButtons}
          {ellipsisMenu}
        </div>
        {bookmarkUnbookmarkDialog}
        {requeueProcessDialog}
      </>
    );
  }
  if (outButtons.length > 0) {
    return (
      <>
        <div className={actionsRowClass} {...wrapProps}>{outButtons}</div>
        {bookmarkUnbookmarkDialog}
        {requeueProcessDialog}
      </>
    );
  }
  return (
    <>
      {ellipsisMenu}
      {bookmarkUnbookmarkDialog}
      {requeueProcessDialog}
    </>
  );
});

HierarchyActionsMenu.displayName = 'HierarchyActionsMenu';

/** Alias for use in table/card views; same component as HierarchyActionsMenu. */
export const ItemActionsMenu = HierarchyActionsMenu;

