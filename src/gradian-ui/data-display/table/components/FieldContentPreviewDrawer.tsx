'use client';

import React, { useState } from 'react';
import {
  resolveInheritedElevatedStack,
  useDialogElevatedHost,
  useDialogStackSize,
} from '@/components/ui/dialog';
import { DrawerDialog } from '@/gradian-ui/data-display/components/DrawerDialog';
import { MarkdownViewer } from '@/gradian-ui/data-display/markdown/components/MarkdownViewer';
import { MARKDOWN_READ_ONLY_EMBED_DEFER_PROPS } from '@/gradian-ui/data-display/markdown/utils/markdown-read-only-preview-props';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { cn } from '@/lib/utils';
import {
  TABLE_CELL_LINK_CLASSES,
  TABLE_CELL_VALUE_INLINE_CLASSES,
} from '@/gradian-ui/shared/configs/ui-config';

export type FieldContentPreviewMode = 'markdown' | 'plain' | 'json';

export interface FieldContentPreviewDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  content: string;
  /** How to render the body. Defaults to markdown (prompt-viewer style). */
  mode?: FieldContentPreviewMode;
  description?: React.ReactNode;
  /**
   * Stack above modal layers when opened from inside a dialog/drawer.
   * When omitted, auto-elevates if any dialog is open (or an elevated host exists).
   * Pass `false` to force the base drawer tier.
   */
  elevated?: boolean;
}

/**
 * Bottom content drawer matching PromptPreviewSheet: blurred overlay, centered
 * sheet, bordered body card, copy action. Used for long table description /
 * textarea / markdown cell previews.
 */
export function FieldContentPreviewDrawer({
  open,
  onOpenChange,
  title,
  content,
  mode = 'markdown',
  description,
  elevated,
}: FieldContentPreviewDrawerProps) {
  const dialogStackSize = useDialogStackSize();
  const elevatedHost = useDialogElevatedHost();
  // Base drawer is z-126; nested FormModal / RepeatingSectionDialog sit at 201+.
  // Elevate automatically whenever a dialog is already open (or host is elevated).
  const previewElevation = resolveInheritedElevatedStack({
    elevated:
      elevated === false
        ? false
        : elevated === true || dialogStackSize > 0
          ? true
          : undefined,
    host: elevatedHost,
  });

  const body = (() => {
    if (mode === 'json') {
      return (
        <CodeViewer
          code={content}
          programmingLanguage="json"
          title={typeof title === 'string' ? title : 'JSON'}
          initialLineNumbers={20}
        />
      );
    }

    if (mode === 'plain') {
      return (
        <pre
          dir="auto"
          className={cn(
            'whitespace-pre-wrap font-sans text-xs leading-relaxed',
            TABLE_CELL_VALUE_INLINE_CLASSES,
            'text-slate-700 dark:text-slate-300',
          )}
        >
          {content}
        </pre>
      );
    }

    // Description / textarea cells use markdown mode. Force text-xs — prose-sm
    // still reads large (Paragraph uses leading-7; Estedad looks bigger at 14px).
    return (
      <div
        className={cn(
          'max-w-none text-xs leading-relaxed text-slate-700 dark:text-slate-300',
          '[&_article]:max-w-none [&_article]:!text-xs [&_article]:!leading-relaxed',
          '[&_p]:!mb-2 [&_p]:!text-xs [&_p]:!leading-relaxed',
          '[&_li]:!text-xs [&_li]:!leading-relaxed',
          '[&_h1]:!text-sm [&_h2]:!text-sm [&_h3]:!text-xs [&_h4]:!text-xs',
        )}
        dir="auto"
      >
        <MarkdownViewer
          content={content}
          showToggle={false}
          isEditable={false}
          showEndLine={false}
          proseSize="sm"
          {...MARKDOWN_READ_ONLY_EMBED_DEFER_PROPS}
        />
      </div>
    );
  })();

  return (
    <DrawerDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      alwaysDrawer
      drawerDirection="bottom"
      drawerHeight="auto"
      drawerClassName="!mx-auto !w-[min(100%,42rem)] !max-w-2xl"
      overlayClassName="bg-black/55 backdrop-blur-xl supports-[backdrop-filter]:bg-black/30"
      bodyClassName="px-4 pb-4 pt-2 sm:px-5 sm:pb-5"
      bodyScrollable
      noDragOnContent
      showCloseButton={false}
      elevated={previewElevation.elevated}
      elevatedStack={previewElevation.elevatedStack}
      headerActions={<CopyContent content={content} />}
    >
      <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
        {body}
      </div>
    </DrawerDialog>
  );
}

export interface FieldContentPreviewTriggerProps {
  /** Truncated preview shown in the cell. */
  preview: React.ReactNode;
  /** Full content opened in the drawer. */
  content: string;
  title: string;
  mode?: FieldContentPreviewMode;
  className?: string;
  /** Native title / tooltip (usually full text). */
  titleAttr?: string;
  /** Multi-line clamp in the cell (default single-line truncate). */
  clampLines?: 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * Truncated cell button that opens {@link FieldContentPreviewDrawer}.
 */
export function FieldContentPreviewTrigger({
  preview,
  content,
  title,
  mode = 'markdown',
  className,
  titleAttr,
  clampLines,
}: FieldContentPreviewTriggerProps) {
  const [open, setOpen] = useState(false);
  const clampClass =
    clampLines === 2
      ? 'line-clamp-2 whitespace-normal'
      : clampLines === 3
        ? 'line-clamp-3 whitespace-normal'
        : clampLines === 4
          ? 'line-clamp-4 whitespace-normal'
          : clampLines === 5
            ? 'line-clamp-5 whitespace-normal'
            : clampLines === 6
              ? 'line-clamp-6 whitespace-normal'
              : 'truncate';

  return (
    <>
      <button
        type="button"
        dir="auto"
        data-inhibit-dynamic-card-view
        className={cn(TABLE_CELL_LINK_CLASSES, 'max-w-full text-start', clampClass, className)}
        title={titleAttr ?? (typeof preview === 'string' ? preview : content)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
        }}
      >
        {preview}
      </button>
      <FieldContentPreviewDrawer
        open={open}
        onOpenChange={setOpen}
        title={title}
        content={content}
        mode={mode}
      />
    </>
  );
}
