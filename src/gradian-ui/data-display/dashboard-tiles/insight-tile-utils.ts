import { getLocalized, type DashboardComponentConfig, type LocalizedLabel } from '@/gradian-ui/data-display/types/dashboard-schema';

export function resolveInsightFieldText(
  value: string | LocalizedLabel | undefined,
  lang: string,
  fallbackLang: string
): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  return getLocalized(value, lang, fallbackLang).trim();
}

/** Static copy on `componentType: 'insight'` (inline card, no AI). */
export function componentHasStaticInsight(component: DashboardComponentConfig): boolean {
  const title = resolveInsightFieldText(component.insightTitle, 'en', 'en');
  const body = resolveInsightFieldText(component.insightBody, 'en', 'en');
  if (title || body) return true;
  return false;
}

export function resolveInsightStaticContent(
  component: DashboardComponentConfig,
  lang: string,
  fallbackLang: string
): { title: string; body: string } {
  return {
    title: resolveInsightFieldText(component.insightTitle, lang, fallbackLang),
    body: resolveInsightFieldText(component.insightBody, lang, fallbackLang),
  };
}
