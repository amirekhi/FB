import { isRTL } from '@/gradian-ui/shared/utils/translation-utils';

export function isDashboardChartTitleRtl(language?: string): boolean {
  return isRTL(language ?? '');
}

/**
 * Title row: icon+title on inline-start, controls on inline-end.
 * Works with page `dir` (RTL flips start/end visually).
 */
export function dashboardChartTitleOrderClass(_language?: string): { title: string; actions: string } {
  return { title: 'order-1 justify-self-start', actions: 'order-2 justify-self-end' };
}

export function dashboardChartTitleRowClass(language?: string, presentation = false): string {
  if (presentation) return 'justify-center text-center';
  void language;
  return 'justify-start text-start';
}

export function dashboardChartTitleTextClass(language?: string, presentation = false): string {
  if (presentation) return 'text-center';
  void language;
  return 'text-start';
}

/** Presentation slides: pin toolbox to inline-end (opposite title on start). */
export function dashboardChartPresentationActionsPinClass(_language?: string): string {
  return 'absolute end-0 top-0 z-10';
}

/** Reserve horizontal space so centered presentation titles avoid corner toolboxes. */
export function dashboardChartPresentationTitleInsetClass(): string {
  return 'px-14';
}
