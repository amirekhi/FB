import type React from 'react';

// Shared type definitions used across the Gradian UI layer.
// Additional domain-level types are available via the modules re-exported below.

export * from './common';
export * from './print-management';
export * from './acknowledgement.types';

export interface BaseComponentProps {
  id?: string;
  className?: string;
  children?: React.ReactNode;
  'data-testid'?: string;
}

export interface ComponentConfig {
  id: string;
  name: string;
  type: string;
  props?: Record<string, any>;
  children?: ComponentConfig[];
  metadata?: {
    description?: string;
    version?: string;
    author?: string;
    lastModified?: string;
  };
  [key: string]: any;
}

export interface ComponentHookData {
  data: any;
  loading: boolean;
  error: string | null;
  refetch?: () => void;
}

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  /**
   * Minimum count of substantive words (letters/digits). Spaces, tabs, and
   * punctuation alone do not count toward this minimum.
   */
  minWords?: number;
  /**
   * When true (or when minWords is set), reject copy-pasted repeated sentences
   * and punctuation/space padding used to inflate length.
   */
  rejectRepeatedContent?: boolean;
  /** Unique-token / total-token ratio floor (default 0.35 when rejectRepeatedContent). */
  minUniqueWordRatio?: number;
  /** Max share of raw length that may be non-word characters (default 0.45). */
  maxNonWordCharRatio?: number;
  /** Minimum numeric value; may be a number or `{{formData.*}}` template. */
  min?: number | string;
  /** Maximum numeric value; may be a number or `{{formData.*}}` template. */
  max?: number | string;
  /** Value must equal this bound; may be a number or `{{formData.*}}` template. */
  equal?: number | string;
  /** When set, `equal` runs only if this condition is truthy (e.g. `{{formData.purchasePartByPartDates}}`). */
  equalWhen?: number | string | boolean;
  /** Translatable error shown when min/max/equal validation fails (supports dynamic context). */
  caption?: string | Array<Record<string, string>>;
  pattern?: RegExp | string;
  validationDescription?: string;
  custom?: (value: any) => boolean | string | { isValid: boolean; error?: string };
}

export interface FormFieldConfig {
  name: string;
  label: string;
  type:
    | 'text'
    | 'email'
    | 'password'
    | 'number'
    | 'select'
    | 'textarea'
    | 'checkbox'
    | 'radio'
    | 'date'
    | 'file';
  placeholder?: string;
  validation?: ValidationRule;
  options?: Array<{ label: string; value: any }>;
  defaultValue?: any;
  metadata?: {
    allowMultiselect?: boolean;
    [key: string]: any;
  };
}

export interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
  metadata?: Record<string, any>;
}

export interface ChartConfig {
  title?: string;
  subtitle?: string;
  width?: number;
  height?: number;
  responsive?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  colors?: string[];
  showLegend?: boolean;
  showTooltip?: boolean;
  animation?: boolean;
}

export interface LayoutConfig {
  columns?: number;
  gap?: number;
  padding?: number;
  margin?: number;
  breakpoints?: {
    sm?: number;
    md?: number;
    lg?: number;
    xl?: number;
  };
}

export interface NotificationConfig {
  id?: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  duration?: number;
  dismissible?: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  children?: MenuItem[];
  badge?: string | number;
  disabled?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  lastname?: string;
  email: string;
  avatar?: string;
  role: string;
  permissions: string[];
}

export interface ThemeConfig {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  error: string;
  warning: string;
  success: string;
  info: string;
}
