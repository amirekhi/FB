export type GraphToolbarViewMode =
  | 'freeform'
  | 'embedded'
  | 'readOnly'
  | 'navigator'
  | 'test-manifest';

export type GraphToolbarFeature =
  | 'sidebar'
  | 'undo_redo'
  | 'selection_tools'
  | 'change_layout'
  | 'refresh_layout'
  | 'relayout'
  | 'legend'
  | 'export_png'
  | 'reset'
  | 'save'
  | 'view_mode'
  | 'edit_mode'
  | 'node_badges'
  | 'rules'
  | 'json'
  | 'mermaid'
  | 'linked_schema_badges'
  | 'expand_all'
  | 'collapse_all'
  | 'search';

export interface GraphToolbarFeatureConfig {
  viewMode: GraphToolbarViewMode;
  enabledFeatures: GraphToolbarFeature[];
}

export const GRAPH_TOOLBAR_FEATURE_CONFIG: GraphToolbarFeatureConfig[] = [
  {
    viewMode: 'freeform',
    enabledFeatures: [
      'sidebar',
      'undo_redo',
      'selection_tools',
      'change_layout',
      'refresh_layout',
      'legend',
      'export_png',
      'reset',
      'save',
      'view_mode',
      'node_badges',
      'rules',
      'json',
      'mermaid',
      'linked_schema_badges',
    ],
  },
  {
    viewMode: 'embedded',
    enabledFeatures: [
      'sidebar',
      'undo_redo',
      'selection_tools',
      'change_layout',
      'refresh_layout',
      'legend',
      'export_png',
      'reset',
      'save',
      'node_badges',
      'rules',
      'json',
      'mermaid',
      'linked_schema_badges',
    ],
  },
  {
    viewMode: 'readOnly',
    enabledFeatures: [
      'change_layout',
      'refresh_layout',
      'legend',
      'export_png',
      'node_badges',
      'edit_mode',
      'linked_schema_badges',
    ],
  },
  {
    viewMode: 'navigator',
    enabledFeatures: [
      'expand_all',
      'collapse_all',
      'change_layout',
      'refresh_layout',
      'relayout',
      'reset',
      'search',
      'export_png',
      'legend',
    ],
  },
  {
    viewMode: 'test-manifest',
    enabledFeatures: [
      'expand_all',
      'collapse_all',
      'change_layout',
      'refresh_layout',
      'relayout',
      'reset',
      'search',
      'export_png',
    ],
  },
];

export function getDefaultFeaturesForViewMode(viewMode: GraphToolbarViewMode): GraphToolbarFeature[] {
  const entry = GRAPH_TOOLBAR_FEATURE_CONFIG.find((c) => c.viewMode === viewMode);
  return entry?.enabledFeatures ?? [];
}

export function resolveEnabledFeatures(
  toolbarViewMode: GraphToolbarViewMode | undefined,
  override?: GraphToolbarFeature[],
): GraphToolbarFeature[] {
  if (override && override.length > 0) return override;
  if (toolbarViewMode) return getDefaultFeaturesForViewMode(toolbarViewMode);
  return getDefaultFeaturesForViewMode('freeform');
}

export function isFeatureEnabled(features: GraphToolbarFeature[], feature: GraphToolbarFeature): boolean {
  return features.includes(feature);
}

export function resolveToolbarViewModeFromDesigner(
  designerViewMode: 'freeform' | 'embedded',
  readOnly: boolean,
): GraphToolbarViewMode {
  if (readOnly) return 'readOnly';
  return designerViewMode === 'embedded' ? 'embedded' : 'freeform';
}

export function resolveToolbarViewModeFromNavigation(
  mode: 'entity-relations' | 'test-manifest' | undefined,
): GraphToolbarViewMode {
  return mode === 'test-manifest' ? 'test-manifest' : 'navigator';
}
