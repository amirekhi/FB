'use client';

import React, { useState } from 'react';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { MermaidMarkdownToolbar } from './MermaidMarkdownToolbar';
import { cn } from '@/gradian-ui/shared/utils';

export interface MermaidMarkdownExpandableProps {
  source: string;
  title?: string;
  className?: string;
  toolbarChildren?: React.ReactNode;
  children: React.ReactNode;
  /** Modal body; defaults to `children`. Use for taller graph viewer in fullscreen. */
  renderModalContent?: () => React.ReactNode;
}

/** Mermaid block with toolbar maximize → shared Modal (with built-in maximize + copy). */
export function MermaidMarkdownExpandable({
  source,
  title = 'Mermaid',
  className,
  toolbarChildren,
  children,
  renderModalContent,
}: MermaidMarkdownExpandableProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div
        data-gradian-diagram-chrome=""
        className={cn(
          'rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex flex-col',
          className,
        )}
      >
        <MermaidMarkdownToolbar
          source={source}
          onMaximize={() => setIsOpen(true)}
        >
          {toolbarChildren}
        </MermaidMarkdownToolbar>
        {children}
      </div>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={title}
        enableMaximize
        enableCopy
        copyContent={source}
        fillBodyHeight
        showCloseButton={false}
        hideCloseButton={false}
        closeOnOutsideClick
        // Above AiAgentDialog (elevated stack 3) when maximized from agent responses.
        elevated
        elevatedStack={4}
        className="lg:max-w-[96vw] lg:max-h-[92dvh]"
      >
        <div className="h-full min-h-[50dvh] w-full overflow-auto px-2 py-2">
          {isOpen ? (renderModalContent ? renderModalContent() : children) : null}
        </div>
      </Modal>
    </>
  );
}
