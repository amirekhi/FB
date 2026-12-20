import {
  buildDashboardComponentRenderPath,
  parseDashboardComponentRenderPath,
} from '@/gradian-ui/analytics/analytics-embed/dashboard-component-render-url.util';

/**
 * Build a ```dashboard``` fenced block for insertion into the markdown editor.
 */
export function buildDashboardFenceMarkdown(input: string): string {
  const ref = parseDashboardComponentRenderPath(input);
  if (!ref) {
    throw new Error(
      'Provide /render/dashboard/{dashboardId}/{componentId} or a full URL to that path.',
    );
  }
  const path = buildDashboardComponentRenderPath(ref.dashboardId, ref.componentId);
  return `\n\`\`\`dashboard\n${path}\n\`\`\`\n`;
}
