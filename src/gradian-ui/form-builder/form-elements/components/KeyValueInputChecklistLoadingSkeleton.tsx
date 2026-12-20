'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS,
  KEY_VALUE_REPEATING_FIELDS_GRID_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_CARD_CLASS,
  KEY_VALUE_REPEATING_INSTANCE_HEADER_CLASS,
} from '../utils/key-value-repeating-layout';

const FIELD_COUNT = 4;

/** Minimal loading placeholder for referenced checklist / data-entry fields */
export function KeyValueInputChecklistLoadingSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('space-y-3', className)}
      role="status"
      aria-busy="true"
      aria-label="Loading checklist"
    >
      <div
        className={cn(
          KEY_VALUE_REPEATING_INSTANCE_CARD_CLASS,
          'pointer-events-none shadow-none ring-violet-100/40 dark:ring-violet-900/25',
        )}
      >
        <div className={cn(KEY_VALUE_REPEATING_INSTANCE_HEADER_CLASS, 'gap-2.5')}>
          <Skeleton className="h-5 w-7 shrink-0 rounded-full" />
          <Skeleton className="h-3 max-w-[7rem] flex-1 rounded-md" />
        </div>
        <div className={KEY_VALUE_REPEATING_INSTANCE_BODY_CLASS}>
          <div className={KEY_VALUE_REPEATING_FIELDS_CONTAINER_CLASS}>
            <div className={KEY_VALUE_REPEATING_FIELDS_GRID_CLASS}>
              {Array.from({ length: FIELD_COUNT }).map((_, index) => (
                <div key={index} className="col-span-1 space-y-2">
                  <Skeleton className="h-3 w-[38%] max-w-[6.5rem] rounded-md" />
                  <Skeleton className="h-9 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
