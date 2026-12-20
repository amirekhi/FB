import { getComponentTypeConfigSchema } from './component-type-config-registry';
import type { ComponentConfigSchema as ComponentConfigSchemaType } from './component-config-schema.types';

export type { ComponentConfigField, ComponentConfigSchema } from './component-config-schema.types';

export type ComponentCategory =
  | 'form-elements'
  | 'data-display'
  | 'analytics'
  | 'layout'
  | 'shared'
  | '3d';

export interface ComponentMeta {
  id: string;
  label: string;
  color?: string;
  icon?: string; // lucide icon name compatible with IconRenderer
  category: ComponentCategory;
  description?: string;
  usecase?: string;
  directory: string; // relative path in repo
  /** Optional URL to a dedicated demo page (e.g. /ui/components/popup-picker) */
  demoUrl?: string;
  configSchema?: ComponentConfigSchemaType;
}

// Component-specific configuration types
export type ComponentConfigValue = 
  | NumberInputConfig
  | TextInputConfig
  | DateInputConfig
  | SelectConfig
  | SliderConfig
  | TextareaConfig
  | PhoneInputConfig
  | EmailInputConfig
  | URLInputConfig
  | CodeViewerConfig
  | FileInputConfig;

// NumberInput configuration
export interface NumberInputConfig {
  /** Default: true. Legacy alias: `useThousandSeparator`. */
  showThousandSeparator?: boolean;
  /** @deprecated Use `showThousandSeparator`. */
  useThousandSeparator?: boolean;
  decimalPoints?: number; // Number of decimal places (0-10, undefined = no limit)
  /** When true, always pad/round to exactly `decimalPoints` decimal places. */
  decimalPointIsMandatory?: boolean;
  min?: number;
  max?: number;
  step?: number | string;
  allowNegative?: boolean; // Default: true
}

// TextInput configuration
export interface TextInputConfig {
  maxLength?: number;
  minLength?: number;
  pattern?: string; // Regex pattern as string
  inputType?: 'text' | 'password' | 'search' | 'url' | 'tel';
  autoComplete?: string;
}

// DateInput configuration
export interface DateInputConfig {
  minDate?: string; // ISO date string
  maxDate?: string; // ISO date string
  format?: string; // Date format string
  showTime?: boolean; // For datetime inputs
  timeFormat?: '12h' | '24h';
}

// Select configuration
export interface SelectConfig {
  allowSearch?: boolean; // Default: false
  allowClear?: boolean; // Default: false
  multiple?: boolean; // Default: false
  maxSelections?: number; // For multiple select
}

// Slider configuration (see embedded configSchema in data/component-registry.json)
export interface SliderConfig {
  min?: number;
  max?: number;
  step?: number;
  /** `default`: linear; `twoPowers`: value is 2^n, min/max are exponent bounds */
  stepType?: 'default' | 'twoPowers';
  /** Tick marks at each step (UI slider `showMarkers`) */
  showMarkers?: boolean;
}

// Textarea configuration
export interface TextareaConfig {
  rows?: number; // Default: 4
  maxLength?: number;
  minLength?: number;
  autoResize?: boolean; // Default: false
}

// PhoneInput configuration
export interface PhoneInputConfig {
  countryCode?: string; // Default: 'US'
  format?: 'international' | 'national' | 'e164';
  allowExtensions?: boolean; // Default: false
}

// EmailInput configuration
export interface EmailInputConfig {
  allowMultiple?: boolean; // Default: false (comma-separated emails)
  validateDomain?: boolean; // Default: false
  allowedDomains?: string[]; // Whitelist of allowed domains
}

// URLInput configuration
export interface URLInputConfig {
  requireProtocol?: boolean; // Default: false (auto-add https:// if missing)
  allowedProtocols?: string[]; // Whitelist of allowed protocols (e.g., ['http', 'https'])
  label?: string; // Label for the link (default: "show more")
}

// CodeViewer configuration
export interface CodeViewerConfig {
  programmingLanguage?: 'bash' | 'sh' | 'shell' | 'json' | 'yaml' | 'yml' | 'html' | 'css' | 'scss' | 'js' | 'jsx' | 'ts' | 'tsx' | 'python' | 'go' | 'rust' | 'java' | 'c' | 'cpp' | 'sql' | string; // Default: 'ts'
  title?: string; // Default: 'Code Snippet'
}

// FileInput configuration (see embedded configSchema in data/component-registry.json)
export interface FileInputConfig {
  enableDragAndDrop?: boolean;
  accept?: string;
  multiple?: boolean;
  maxFileSize?: number;
}

// Load ALL components from JSON file (server-side only)
// Client-side should use the API route /api/ui/components
let ALL_COMPONENTS_CACHE: ComponentMeta[] = [];

// Try to load from JSON file (server-side only)
if (typeof window === 'undefined') {
  try {
    const fs = require('fs');
    const path = require('path');
    const dataPath = path.join(process.cwd(), 'data', 'component-registry.json');
    if (fs.existsSync(dataPath)) {
      const fileContents = fs.readFileSync(dataPath, 'utf8');
      ALL_COMPONENTS_CACHE = JSON.parse(fileContents);
    }
  } catch (error) {
    console.error('Could not load component-registry.json:', error);
    // No fallback - must have JSON file
    ALL_COMPONENTS_CACHE = [];
  }
}

// Export components by category (for backward compatibility)
export const FORM_ELEMENTS_COMPONENTS: ComponentMeta[] = ALL_COMPONENTS_CACHE.filter((comp: any) => comp.category === 'form-elements');
export const OTHER_COMPONENTS: ComponentMeta[] = ALL_COMPONENTS_CACHE.filter((comp: any) => comp.category !== 'form-elements');

// All components loaded from JSON
export const ALL_COMPONENTS: ComponentMeta[] = ALL_COMPONENTS_CACHE;

/**
 * Get component metadata by component ID
 */
export function getComponentMeta(componentId: string): ComponentMeta | undefined {
  return ALL_COMPONENTS.find(comp => comp.id === componentId);
}

/**
 * Component config schema loaded from component registry entries.
 */
export function getComponentConfigSchema(componentId: string): ComponentConfigSchemaType | undefined {
  const fromEmbeddedRegistry = getComponentTypeConfigSchema(componentId);
  if (fromEmbeddedRegistry?.fields?.length) return fromEmbeddedRegistry;
  const component = getComponentMeta(componentId);
  return component?.configSchema;
}

/**
 * Map field component type to component registry ID
 * Registry ids are now the canonical types; only legacy/aliases are mapped.
 */
export function mapComponentTypeToId(componentType: string): string {
  const aliasMap: Record<string, string> = {
    'phone': 'tel',
    'datetime': 'datetime-local',
    'multiselect': 'multi-select',
    'file-input': 'file',
    'multi-select-legacy': 'multi-select',
    'datetime-input': 'datetime-local',
    'datetime-picker-calendar': 'datetime-local',
    'tag-input': 'tag',
    'list-input': 'list',
    'key-value-input': 'key-value',
    'keyValue': 'key-value',
    'keyvalueinput': 'key-value',
    'language': 'language-selector',
    'signature': 'signature-pad',
    'cron': 'schedule',
    'cron-schedule': 'schedule',
  };
  return aliasMap[componentType] ?? componentType;
}
