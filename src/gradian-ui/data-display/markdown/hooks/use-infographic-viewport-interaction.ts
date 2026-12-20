'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export const INFOGRAPHIC_ZOOM_MIN = 25;
export const INFOGRAPHIC_ZOOM_MAX = 200;

export type InfographicPan = { x: number; y: number };

type UseInfographicViewportInteractionOptions = {
  enabled: boolean;
  editable?: boolean;
  userZoom: number;
  onUserZoomChange?: (zoom: number) => void;
  viewResetToken?: number;
};

function clampZoom(value: number): number {
  return Math.min(INFOGRAPHIC_ZOOM_MAX, Math.max(INFOGRAPHIC_ZOOM_MIN, value));
}

function distanceBetweenTouches(touches: TouchList): number {
  if (touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

function touchCenter(touches: TouchList): { x: number; y: number } {
  if (touches.length < 2) {
    return { x: touches[0]?.clientX ?? 0, y: touches[0]?.clientY ?? 0 };
  }
  return {
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2,
  };
}

function shouldStartPan(
  editable: boolean,
  target: EventTarget | null,
  button: number,
  shiftKey: boolean,
): boolean {
  if (button === 1 || button === 2) return true;
  if (button !== 0) return false;
  if (shiftKey) return true;
  if (!editable) return true;
  const el = target as Element | null;
  return !el?.closest('svg');
}

export function useInfographicViewportInteraction({
  enabled,
  editable = false,
  userZoom,
  onUserZoomChange,
  viewResetToken = 0,
}: UseInfographicViewportInteractionOptions) {
  const [pan, setPan] = useState<InfographicPan>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panRef = useRef(pan);
  const zoomRef = useRef(userZoom);
  const pinchRef = useRef<{ distance: number; zoom: number; center: { x: number; y: number }; pan: InfographicPan } | null>(
    null,
  );
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  useEffect(() => {
    zoomRef.current = userZoom;
  }, [userZoom]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
    pinchRef.current = null;
    dragRef.current = null;
    setIsPanning(false);
  }, [viewResetToken]);

  const setZoom = useCallback(
    (next: number) => {
      const clamped = clampZoom(next);
      onUserZoomChange?.(clamped);
    },
    [onUserZoomChange],
  );

  const bindViewport = useCallback(
    (viewport: HTMLDivElement | null) => {
      if (!viewport || !enabled) return;

      const onPointerDown = (event: PointerEvent) => {
        if (!shouldStartPan(editable, event.target, event.button, event.shiftKey)) return;

        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        };
        setIsPanning(true);
        viewport.setPointerCapture(event.pointerId);
      };

      const onPointerMove = (event: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;

        setPan({
          x: drag.panX + event.clientX - drag.startX,
          y: drag.panY + event.clientY - drag.startY,
        });
      };

      const endDrag = (event: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;

        dragRef.current = null;
        setIsPanning(false);
        if (viewport.hasPointerCapture(event.pointerId)) {
          viewport.releasePointerCapture(event.pointerId);
        }
      };

      const onTouchStart = (event: TouchEvent) => {
        if (event.touches.length === 2) {
          dragRef.current = null;
          setIsPanning(false);
          pinchRef.current = {
            distance: distanceBetweenTouches(event.touches),
            zoom: zoomRef.current,
            center: touchCenter(event.touches),
            pan: { ...panRef.current },
          };
        }
      };

      const onTouchMove = (event: TouchEvent) => {
        if (event.touches.length !== 2 || !pinchRef.current) return;
        event.preventDefault();

        const pinch = pinchRef.current;
        const nextDistance = distanceBetweenTouches(event.touches);
        if (!pinch.distance) return;

        const center = touchCenter(event.touches);
        const scale = nextDistance / pinch.distance;
        const nextZoom = clampZoom(pinch.zoom * scale);
        const zoomRatio = nextZoom / zoomRef.current;

        setZoom(nextZoom);
        setPan({
          x: pinch.pan.x + (center.x - pinch.center.x) + (center.x - viewport.clientWidth / 2) * (zoomRatio - 1) * 0.15,
          y: pinch.pan.y + (center.y - pinch.center.y) + (center.y - viewport.clientHeight / 2) * (zoomRatio - 1) * 0.15,
        });
      };

      const onTouchEnd = (event: TouchEvent) => {
        if (event.touches.length < 2) {
          pinchRef.current = null;
        }
      };

      viewport.addEventListener('pointerdown', onPointerDown);
      viewport.addEventListener('pointermove', onPointerMove);
      viewport.addEventListener('pointerup', endDrag);
      viewport.addEventListener('pointercancel', endDrag);
      viewport.addEventListener('touchstart', onTouchStart, { passive: true });
      viewport.addEventListener('touchmove', onTouchMove, { passive: false });
      viewport.addEventListener('touchend', onTouchEnd);
      viewport.addEventListener('touchcancel', onTouchEnd);

      return () => {
        viewport.removeEventListener('pointerdown', onPointerDown);
        viewport.removeEventListener('pointermove', onPointerMove);
        viewport.removeEventListener('pointerup', endDrag);
        viewport.removeEventListener('pointercancel', endDrag);
        viewport.removeEventListener('touchstart', onTouchStart);
        viewport.removeEventListener('touchmove', onTouchMove);
        viewport.removeEventListener('touchend', onTouchEnd);
        viewport.removeEventListener('touchcancel', onTouchEnd);
      };
    },
    [enabled, editable, setZoom],
  );

  return {
    pan,
    isPanning,
    bindViewport,
  };
}
