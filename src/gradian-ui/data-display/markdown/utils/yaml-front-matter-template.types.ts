import type { YamlFrontMatterData } from './parse-yaml-front-matter';
import type { YamlFrontMatterColor } from './yaml-front-matter-color.tokens';

export type YamlFrontMatterComponentType = 'badge' | 'indicator' | 'text' | 'url';

export type {
  YamlFrontMatterColor,
  TailwindPaletteColor,
  YamlFrontMatterSemanticColor,
} from './yaml-front-matter-color.tokens';

export { TAILWIND_PALETTE_COLORS, YAML_FRONT_MATTER_SEMANTIC_COLORS } from './yaml-front-matter-color.tokens';

export type YamlFrontMatterValueFormat =
  | 'scalar'
  | 'date'
  | 'duration'
  | 'test-type'
  | 'suite-title'
  | 'uppercase'
  | 'mono';

export type YamlFrontMatterSectionLayout = 'inline' | 'grid-4' | 'rows' | 'cards';

/**
 * Declarative field spec for YAML front matter rendering.
 * Omit `value` to read from `data[key]`; set `value: null` explicitly to use data.
 */
export interface YamlFrontMatterFieldTemplate {
  /** Front matter data key */
  key: string;
  /** Row/column label; defaults to formatted key */
  label?: string;
  /** Static override; when omitted, uses data[key] */
  value?: unknown;
  component: YamlFrontMatterComponentType;
  /** Lucide icon name (PascalCase), e.g. "Hash", "CheckCircle2" */
  icon?: string | null;
  /** Visual color token */
  color?: YamlFrontMatterColor;
  format?: YamlFrontMatterValueFormat;
  /** Decimal places for `duration` format (seconds fractional part). */
  precision?: number;
  /** For url fields */
  linkLabel?: string;
  hideWhenEmpty?: boolean;
}

export interface YamlFrontMatterSectionTemplate {
  id: string;
  layout: YamlFrontMatterSectionLayout;
  fields: YamlFrontMatterFieldTemplate[];
}

export interface YamlFrontMatterTitleTemplate {
  primaryKey: string;
  fallbackKey?: string;
  secondaryKey?: string;
  secondaryFormat?: YamlFrontMatterValueFormat;
}

export interface YamlFrontMatterSubtitleTemplate {
  key: string;
  format?: YamlFrontMatterValueFormat;
  icon?: string | null;
}

/** Default rendering for keys not declared in a panel template (matches Path row style). */
export const DEFAULT_UNKNOWN_FIELD_TEMPLATE: Omit<
  YamlFrontMatterFieldTemplate,
  'key' | 'label' | 'value'
> = {
  component: 'text',
  format: 'mono',
  hideWhenEmpty: true,
};

export interface YamlFrontMatterPanelTemplate {
  id: string;
  match: (data: YamlFrontMatterData) => boolean;
  title?: YamlFrontMatterTitleTemplate;
  subtitle?: YamlFrontMatterSubtitleTemplate;
  sections: YamlFrontMatterSectionTemplate[];
  /** Keys owned by this template; remaining keys render as generic text rows */
  knownKeys?: string[];
  /** Override defaults for unknown keys; merged with DEFAULT_UNKNOWN_FIELD_TEMPLATE */
  unknownFieldDefaults?: Partial<Omit<YamlFrontMatterFieldTemplate, 'key' | 'label' | 'value'>>;
}

export interface ResolvedYamlFrontMatterField {
  template: YamlFrontMatterFieldTemplate;
  label: string;
  rawValue: unknown;
  displayValue: string;
  isEmpty: boolean;
}
