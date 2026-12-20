'use client';

import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useCallback } from 'react';
import { cn } from '@/gradian-ui/shared/utils';
import { useMap } from './Map';

export type MapControlsProps = {
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  className?: string;
  /** When set, shows a reset button that restores the map's initial viewport. */
  onReset?: () => void;
};

const positionClasses = {
  'top-left': 'top-3 left-3',
  'top-right': 'top-3 right-3',
  'bottom-left': 'bottom-3 left-3',
  'bottom-right': 'bottom-12 right-3',
};

const controlSurfaceCls = cn(
  'border border-slate-300/90 bg-slate-100 text-slate-900 shadow-md',
  'dark:border-slate-500 dark:bg-slate-800 dark:text-slate-50',
);

const controlButtonCls = cn(
  'flex size-9 items-center justify-center text-slate-900 transition-colors',
  'hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-inset',
  'dark:text-slate-50 dark:hover:bg-slate-700',
);

export function MapControls({ position = 'bottom-right', className, onReset }: MapControlsProps) {
  const { map } = useMap();

  const handleZoomIn = useCallback(() => {
    map?.zoomTo(map.getZoom() + 1, { duration: 300 });
  }, [map]);

  const handleZoomOut = useCallback(() => {
    map?.zoomTo(map.getZoom() - 1, { duration: 300 });
  }, [map]);

  return (
    <div
      className={cn(
        'pointer-events-auto absolute z-30 flex flex-col gap-2',
        positionClasses[position],
        className,
      )}
    >
      <div
        className={cn(
          'flex flex-col overflow-hidden rounded-xl',
          controlSurfaceCls,
          '[&>button:not(:last-child)]:border-b [&>button:not(:last-child)]:border-slate-300/90',
          'dark:[&>button:not(:last-child)]:border-slate-500',
        )}
      >
        <button type="button" aria-label="Zoom in" onClick={handleZoomIn} className={controlButtonCls}>
          <Plus className="size-5" strokeWidth={2.5} aria-hidden />
        </button>
        <button type="button" aria-label="Zoom out" onClick={handleZoomOut} className={controlButtonCls}>
          <Minus className="size-5" strokeWidth={2.5} aria-hidden />
        </button>
      </div>
      {onReset ? (
        <button
          type="button"
          aria-label="Reset view"
          onClick={onReset}
          className={cn('overflow-hidden rounded-xl', controlSurfaceCls, controlButtonCls)}
        >
          <RotateCcw className="size-4" strokeWidth={2.5} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
