/** Custom event fired when dashboard layout changes (page resize, sidebar toggle, grid reflow). */
export const DASHBOARD_ECHARTS_RESIZE_EVENT = 'gradian-dashboard-echarts-resize';

export function notifyDashboardEchartsResize(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(DASHBOARD_ECHARTS_RESIZE_EVENT));
}

/**
 * Subscribe to layout resize signals for dashboard ECharts instances.
 * Coalesces window resize, visualViewport resize, and explicit dashboard notifications.
 */
export function subscribeDashboardEchartsResize(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let rafId: number | null = null;
  let trailingId: number | undefined;

  const schedule = () => {
    if (rafId != null) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      handler();
    });
  };

  // Trailing call: after resize events stop, fire one more handler so
  // CSS grid / flex reflow that settles after the last event is picked up.
  const scheduleTrailing = () => {
    schedule();
    if (trailingId != null) window.clearTimeout(trailingId);
    trailingId = window.setTimeout(() => {
      trailingId = undefined;
      handler();
    }, window.innerWidth < 768 ? 500 : 300);
  };

  window.addEventListener('resize', scheduleTrailing);
  window.addEventListener(DASHBOARD_ECHARTS_RESIZE_EVENT, schedule);
  window.visualViewport?.addEventListener('resize', scheduleTrailing);

  return () => {
    window.removeEventListener('resize', scheduleTrailing);
    window.removeEventListener(DASHBOARD_ECHARTS_RESIZE_EVENT, schedule);
    window.visualViewport?.removeEventListener('resize', scheduleTrailing);
    if (rafId != null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (trailingId != null) {
      window.clearTimeout(trailingId);
      trailingId = undefined;
    }
  };
}

/** Debounced notifier for ResizeObserver / high-frequency layout callbacks. */
export function createDebouncedDashboardEchartsResize(debounceMs = 80): {
  schedule: () => void;
  cancel: () => void;
} {
  if (typeof window === 'undefined') {
    return { schedule: () => {}, cancel: () => {} };
  }

  let timeoutId: number | undefined;
  const schedule = () => {
    if (timeoutId) window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => {
      timeoutId = undefined;
      notifyDashboardEchartsResize();
    }, debounceMs);
  };
  const cancel = () => {
    if (timeoutId) window.clearTimeout(timeoutId);
    timeoutId = undefined;
  };
  return { schedule, cancel };
}
