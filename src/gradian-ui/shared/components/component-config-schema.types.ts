/** Shared types for embedded `configSchema` in `data/component-registry.json` and the field editor UI. */

export interface ComponentConfigSchema {
  fields: ComponentConfigField[];
}

export interface ComponentConfigField {
  name: string;
  label: string;
  type: 'boolean' | 'number' | 'string' | 'select' | 'date' | 'color';
  /** When true, string fields use TranslationDialog via TextInput `allowTranslation`. */
  translatable?: boolean;
  description?: string;
  defaultValue?: any;
  options?: Array<{ value: any; label: string }>;
  min?: number;
  max?: number;
  step?: number;
}
