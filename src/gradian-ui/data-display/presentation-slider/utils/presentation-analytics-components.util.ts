import type {
  DashboardComponentConfig,
  LocalizedLabel,
} from '@/gradian-ui/data-display/types/dashboard-schema';
import type {
  PresentationAnalyticsSlide,
  PresentationSlideAnalysis,
} from '../types/presentation-deck.types';

/**
 * Merge slide.components with legacy `analysis` as an inline insight tile (grid, not overlay).
 */
export function buildPresentationAnalyticsComponents(
  slide: PresentationAnalyticsSlide
): DashboardComponentConfig[] {
  const components = [...(slide.components ?? [])];
  const analysis = slide.analysis;
  if (!analysis) return components;

  const hasInlineAnalysis = components.some(
    (c) =>
      c.componentType === 'insight' &&
      (c.id === `${slide.id}-analysis` || c.insightTitle != null || c.insightBody != null)
  );
  if (hasInlineAnalysis) return components;

  components.push(analysisToInsightComponent(slide.id, analysis));
  return components;
}

function analysisTitleToLabel(title: PresentationSlideAnalysis['title']): LocalizedLabel {
  if (Array.isArray(title)) return title;
  if (typeof title === 'string' && title.trim()) return [{ en: title.trim() }];
  return [{ en: 'Insight' }];
}

export function analysisToInsightComponent(
  slideId: string,
  analysis: PresentationSlideAnalysis
): DashboardComponentConfig {
  return {
    id: `${slideId}-analysis`,
    label: analysisTitleToLabel(analysis.title),
    componentType: 'insight',
    colSpan: 2,
    insightTitle: analysis.title,
    insightBody: analysis.body,
  };
}
