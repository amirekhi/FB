'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Table2 } from 'lucide-react';
import { cn } from '@/gradian-ui/shared/utils';

type RepeatingSectionButtonProps = {
  sectionId: string;
  sectionTitle?: string | null;
  entityId: string;
  entityData: any;
  itemCount: number | null;
  /** True while this row+section dialog is open. */
  isActive?: boolean;
  onOpen: (params: {
    sectionId: string;
    sectionTitle?: string | null;
    entityData: any;
    entityId: string;
  }) => void;
};

/**
 * Reusable launcher button for opening repeating section dialog / related tables.
 * Stays disabled + spinning from click until the dialog is open (`isActive`),
 * and while that dialog remains open for this row.
 */
export function RepeatingSectionButton({
  sectionId,
  sectionTitle,
  entityId,
  entityData,
  itemCount,
  isActive = false,
  onOpen,
}: RepeatingSectionButtonProps) {
  const [pending, setPending] = useState(false);

  // Drop click-pending once open is acknowledged; keep busy via `isActive`.
  useEffect(() => {
    if (!isActive) return;
    setPending(false);
  }, [isActive]);

  // Safety: never leave a stuck spinner if open ack never arrives.
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPending(false), 8000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const busy = pending || isActive;

  return (
    <div className="inline-flex shrink-0 items-center justify-center overflow-visible py-0.5">
      <Button
        type="button"
        variant="square"
        size="icon"
        disabled={busy}
        aria-busy={busy}
        aria-label={busy ? 'Opening repeating section' : 'Open repeating section'}
        className={cn(
          itemCount !== null && 'w-auto min-w-10 px-2',
          busy && 'opacity-70 cursor-wait',
        )}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pending || isActive) return;
          setPending(true);
          onOpen({
            sectionId,
            sectionTitle: sectionTitle || sectionId,
            entityData,
            entityId,
          });
        }}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin text-violet-500" aria-hidden />
        ) : (
          <Table2 className="h-4 w-4" aria-hidden />
        )}
        {itemCount !== null && (
          <span className="text-xs font-medium ms-1.5">{itemCount}</span>
        )}
      </Button>
    </div>
  );
}
