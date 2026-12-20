import { formatToToon } from '@/gradian-ui/shared/utils/text-utils';
import type { DashboardDateCalendarType } from '@/gradian-ui/data-display/types/dashboard-schema';
import { getDateHierarchyEnglishLabel } from '@/gradian-ui/analytics/charts/shared/utils/date-hierarchy-presets';

export type DashboardChartAiContextParams = {
  dashboardTitle: string;
  dashboardSubtitle?: string;
  /** Localized `component.label` / KPI `label` (tile title). */
  tileLabel: string;
  /** Localized `component.description` / KPI `description` when set. */
  tileDescription?: string;
  /** UI language from the language store (e.g. `fa` → Shamsi display in the chart UI). */
  uiLanguage?: string;
  /**
   * Calendar used for chart *display* (Chart Setting or language store).
   * Dataset YAML for AI always uses Gregorian ISO dates; this flag describes the UI calendar.
   */
  dateCalendarType?: DashboardDateCalendarType;
  dateHierarchyId?: string;
  /** When chart type supports it: vertical “today” line on the category date axis (`config.showTodayLine`). */
  showTodayLine?: boolean;
};

/**
 * Two TOON blocks: (1) dashboard title/subtitle from schema, (2) this tile's label + description.
 * Separating them keeps "component label and description" explicit for the model.
 */
export function buildDashboardChartAiContextToon(params: DashboardChartAiContextParams): string {
  const dashboard_title = params.dashboardTitle.trim();
  const dashboard_subtitle = (params.dashboardSubtitle ?? '').trim();
  const component_label = params.tileLabel.trim();
  const component_description = (params.tileDescription ?? '').trim();

  const toonDashboard = formatToToon(
    'dashboard',
    [{ dashboard_title, dashboard_subtitle }],
    ['dashboard_title', 'dashboard_subtitle']
  );
  const toonComponent = formatToToon(
    'component',
    [{ component_label, component_description }],
    ['component_label', 'component_description']
  );

  const cal = params.dateCalendarType;
  const hierId = params.dateHierarchyId?.trim();
  const showToday = params.showTodayLine;
  const uiLanguage = params.uiLanguage?.trim();
  const dateAxisRow: Record<string, string | boolean> = {};
  if (uiLanguage) dateAxisRow.ui_language = uiLanguage;
  if (cal === 'gregorian' || cal === 'shamsi') dateAxisRow.calendar = cal;
  if (hierId) dateAxisRow.date_hierarchy = getDateHierarchyEnglishLabel(hierId);
  if (showToday !== undefined) dateAxisRow.show_today_line = showToday;
  const dateAxisColumns = Object.keys(dateAxisRow);
  const toonDateAxis =
    dateAxisColumns.length > 0
      ? formatToToon('chart_date_axis', [dateAxisRow], dateAxisColumns)
      : '';

  const parts: string[] = [
    'Use the context for agent based on this dashboard and component:',
  ];

  if (toonDashboard) {
    parts.push('', '**Dashboard**:', '```text', toonDashboard, '```');
  }
  if (toonComponent) {
    parts.push(
      '',
      '**Component (tile)**:',
      '```text',
      toonComponent,
      '```'
    );
  }
  if (toonDateAxis) {
    parts.push(
      '',
      '**Chart dates** (dataset YAML uses Gregorian ISO; calendar below is UI display only — shamsi = Jalali / Persian):',
      '```text',
      toonDateAxis,
      '```'
    );
  }

  return parts.join('\n');
}

export type DashboardOverallAiSelectionRow = {
  kind: 'indicator' | 'component';
  label: string;
  /** Set for tab components (localized tab title). */
  tabName?: string;
};

/**
 * TOON block listing which dashboard tiles the user selected for bulk AI analysis.
 */
export function buildDashboardOverallAiContextToon(params: {
  dashboardTitle: string;
  dashboardSubtitle?: string;
  selections: DashboardOverallAiSelectionRow[];
  uiLanguage?: string;
  dateCalendarType?: DashboardDateCalendarType;
}): string {
  const dashboard_title = params.dashboardTitle.trim();
  const dashboard_subtitle = (params.dashboardSubtitle ?? '').trim();

  const toonDashboard = formatToToon(
    'dashboard',
    [{ dashboard_title, dashboard_subtitle }],
    ['dashboard_title', 'dashboard_subtitle']
  );

  const rows = params.selections.map((s) => ({
    kind: s.kind,
    label: s.label.trim(),
    tab: (s.tabName ?? '').trim(),
  }));
  const toonSelections = formatToToon('selected_tiles', rows, ['kind', 'label', 'tab']);

  const parts: string[] = [
    'Bulk dashboard analysis: use the preloaded dataset routes and embedded JSON below.',
  ];

  if (toonDashboard) {
    parts.push('', '**Dashboard**:', '```text', toonDashboard, '```');
  }
  if (toonSelections) {
    parts.push('', '**Selected tiles**:', '```text', toonSelections, '```');
  }

  const cal = params.dateCalendarType;
  const uiLanguage = params.uiLanguage?.trim();
  if (uiLanguage || cal === 'gregorian' || cal === 'shamsi') {
    const row: Record<string, string> = {};
    if (uiLanguage) row.ui_language = uiLanguage;
    if (cal === 'gregorian' || cal === 'shamsi') row.calendar = cal;
    const toonCal = formatToToon('chart_date_axis', [row], Object.keys(row));
    if (toonCal) {
      parts.push(
        '',
        '**Dates**: dataset YAML uses Gregorian ISO; calendar below is UI display only (Shamsi/Jalali when calendar is shamsi):',
        '```text',
        toonCal,
        '```',
      );
    }
  }

  return parts.join('\n');
}
