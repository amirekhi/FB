'use client';

import React from 'react';
import { Download, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

export interface DiagramZoomToolbarProps {
  userZoom: number;
  onZoomChange: (value: number) => void;
  onResetZoom: () => void;
  onSavePng: () => void;
}

/** Shared zoom + PNG export controls for Mermaid and Infographic embeds. */
export function DiagramZoomToolbar({
  userZoom,
  onZoomChange,
  onResetZoom,
  onSavePng,
}: DiagramZoomToolbarProps) {
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onSavePng}
        className="h-7 w-7 p-0"
        title="Save as PNG"
        aria-label="Save as PNG"
      >
        <Download className="h-4 w-4" />
      </Button>
      <div className="h-5 w-px bg-slate-300 dark:bg-slate-600" />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onZoomChange(Math.max(userZoom - 10, 25))}
        disabled={userZoom <= 25}
        className="h-7 w-7 p-0"
        title="Zoom out"
        aria-label="Zoom out"
      >
        <ZoomOut className="h-4 w-4" />
      </Button>
      <Slider
        value={[userZoom]}
        onValueChange={(value) => onZoomChange(value[0])}
        min={25}
        max={200}
        step={5}
        className="w-24"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onZoomChange(Math.min(userZoom + 10, 200))}
        disabled={userZoom >= 200}
        className="h-7 w-7 p-0"
        title="Zoom in"
        aria-label="Zoom in"
      >
        <ZoomIn className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onResetZoom}
        className="h-7 w-7 p-0"
        title="Reset zoom"
        aria-label="Reset zoom"
      >
        <RotateCcw className="h-4 w-4" />
      </Button>
    </>
  );
}
