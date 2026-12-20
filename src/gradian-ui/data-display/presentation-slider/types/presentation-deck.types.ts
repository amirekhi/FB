import type {
  DashboardComponentConfig,
  DashboardDateCalendarType,
  DashboardKpiConfig,
  LocalizedLabel,
} from '@/gradian-ui/data-display/types/dashboard-schema';

export const PRESENTATION_DECK_VERSION = '1.0' as const;

export type PresentationThemePreset =
  | 'gamma'
  | 'editorial'
  | 'minimal'
  | 'bold-gradient'
  | 'violet'
  | 'blue'
  | 'cyan'
  | 'pastel';
export type PresentationGradientStyle = 'mesh' | 'radial' | 'linear' | 'aurora';
export type PresentationCardStyle = 'glass' | 'solid' | 'outline' | 'seamless';
export type PresentationVisualDensity = 'compact' | 'medium' | 'spacious';
export type PresentationLogoPosition =
  | 'none'
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'bottom-left';

export interface PresentationDeckTheme {
  preset?: PresentationThemePreset;
  brandColors?: string[];
  fontStyle?: string;
  visualDensity?: PresentationVisualDensity;
  autoLayout?: boolean;
  gradientStyle?: PresentationGradientStyle;
  cardStyle?: PresentationCardStyle;
  cardRoundness?: number;
  logoUrl?: string;
  /** Default: bottom-right */
  logoPosition?: PresentationLogoPosition;
}

export interface PresentationDeckMeta {
  id: string;
  title: string;
  subtitle?: string;
  audience?: string;
  tone?: string;
  language?: string;
  theme?: PresentationDeckTheme;
  updatedAt?: string;
  promptHistoryId?: string;
  /**
   * Dashboard default calendar for date axes when a chart omits category.calendarType.
   * Carried from dashboard schema so presentation matches the viewer.
   */
  defaultCalendar?: DashboardDateCalendarType;
  /** Schema modelRefs so presentation tiles can resolve semantic models like the viewer. */
  modelRefs?: string[];
}

export interface PresentationSlideAnalysis {
  title?: string | LocalizedLabel;
  body?: string | LocalizedLabel;
}

export interface PresentationSlideVisualImage {
  type: 'image';
  url?: string;
  prompt?: string;
  alt?: string;
  placement?: 'background' | 'side' | 'inline';
}

export interface PresentationSlideVisualGradient {
  type: 'gradient';
}

export interface PresentationSlideVisualNone {
  type: 'none';
}

export type PresentationSlideVisual =
  | PresentationSlideVisualImage
  | PresentationSlideVisualGradient
  | PresentationSlideVisualNone;

export interface PresentationBulletItem {
  label: string;
  detail?: string;
}

export interface PresentationSlideBase {
  id: string;
  type: string;
  title?: string;
  caption?: string;
  /** Optional lucide / registry icon name for thumbnail strip. */
  icon?: string;
  order?: number;
  layout?: {
    backgroundVariant?: number;
    layoutHint?: string;
  };
  speakerNotes?: string;
}

export interface PresentationCoverSlide extends PresentationSlideBase {
  type: 'cover';
  summary?: string;
  visual?: PresentationSlideVisual;
}

export interface PresentationSectionSlide extends PresentationSlideBase {
  type: 'section';
  headline?: string;
  description?: string;
  bullets?: string[] | PresentationBulletItem[];
}

export interface PresentationTableSlide extends PresentationSlideBase {
  type: 'table';
  summary?: string;
  table?: {
    columns: string[];
    rows: string[][];
  };
  insight?: string;
}

export interface PresentationImageTextSlide extends PresentationSlideBase {
  type: 'image-text';
  description?: string;
  bullets?: string[];
  visual?: PresentationSlideVisualImage;
}

export interface PresentationRecommendationSlide extends PresentationSlideBase {
  type: 'recommendation';
  bullets?: PresentationBulletItem[];
  callout?: string;
}

export interface PresentationAnalyticsSlide extends PresentationSlideBase {
  type: 'analytics';
  dataSourceUrl: string;
  columns?: 1 | 2 | 3 | 4;
  kpis?: DashboardKpiConfig[];
  components?: DashboardComponentConfig[];
  analysis?: PresentationSlideAnalysis;
}

export interface PresentationContentSlide extends PresentationSlideBase {
  type: 'content';
  body?: string;
  bullets?: string[] | PresentationBulletItem[];
}

export interface PresentationSyntaxSlideBase extends PresentationSlideBase {
  textSyntax: string;
}

export interface PresentationMermaidSlide extends PresentationSyntaxSlideBase {
  type: 'mermaid';
}

export interface PresentationInfographicSlide extends PresentationSyntaxSlideBase {
  type: 'infographic';
}

export type ComposedBlockType = 'heading' | 'text' | 'bullets' | 'image' | 'insight' | 'callout';

export interface PresentationComposedBlock {
  id: string;
  type: ComposedBlockType;
  title?: string;
  body?: string;
  url?: string;
  alt?: string;
  callout?: string;
  bullets?: PresentationBulletItem[] | string[];
}

export interface PresentationComposedSlide extends PresentationSlideBase {
  type: 'composed';
  blocks: PresentationComposedBlock[];
}

export type PresentationSlide =
  | PresentationCoverSlide
  | PresentationSectionSlide
  | PresentationTableSlide
  | PresentationImageTextSlide
  | PresentationRecommendationSlide
  | PresentationAnalyticsSlide
  | PresentationContentSlide
  | PresentationMermaidSlide
  | PresentationInfographicSlide
  | PresentationComposedSlide
  | (PresentationSlideBase & Record<string, unknown>);

export interface PresentationDeckDocument {
  version: typeof PRESENTATION_DECK_VERSION;
  deck: PresentationDeckMeta;
  slides: PresentationSlide[];
}

export interface PresentationDeckListItem {
  id: string;
  title: string;
  subtitle?: string;
  slideCount?: number;
  updatedAt?: string;
}
