// Form Elements Types

import React from 'react';
import { BaseComponentProps, FormFieldConfig, ValidationRule } from '../../../shared/types';
import { NormalizedOption } from '../utils/option-normalizer';
import { SortType } from '@/gradian-ui/shared/utils/sort-utils';

export interface FormElementProps {
  config: any;
  value?: any;
  onChange?: (value: any) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  error?: string;
  touched?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  className?: string;
}

export interface TextInputProps extends FormElementProps {
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  canCopy?: boolean;
  showAvatar?: boolean;
  allowTranslation?: boolean;
  language?: string;
  defaultLanguage?: string;
}

export type NameCaseStyle = 'kebab' | 'camel' | 'snake' | 'kebab-camel' | 'kebab-camel-snake';

export interface ApiKeyInputProps extends TextInputProps {
  formData?: Record<string, unknown>;
}

export interface PasswordInputProps extends TextInputProps {
  formData?: Record<string, unknown>;
}

export interface NameInputProps extends TextInputProps {
  forbiddenSymbolsMessage?: string;
  isCustomizable?: boolean;
  customMode?: boolean;
  defaultCustomMode?: boolean;
  onCustomModeChange?: (isCustom: boolean) => void;
  customizeDisabled?: boolean;
  helperText?: string;
  /** Case style for auto-generated names from the source label (default: kebab-camel-snake). */
  defaultCase?: NameCaseStyle;
  /**
   * Template for the label source, e.g. `{{formData.fieldLabel}}`.
   * When set (or when `config.defaultValue` is a template), the name is derived from the resolved value.
   */
  sourceValue?: string;
  /** Direct label text when not using form context templates. */
  sourceLabel?: string;
  /** Form values for resolving `sourceValue` / `config.defaultValue` templates. */
  formData?: Record<string, unknown>;
  formSchema?: unknown;
}

export interface SearchInputProps extends FormElementProps {
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  autoFocus?: boolean;
  onClear?: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  /** When true, replaces the search icon with a minimal spinner. */
  loading?: boolean;
  /** Form-builder-only; stripped before rendering the DOM input. */
  canCopy?: boolean;
}

export interface NumberInputProps extends FormElementProps {
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  canCopy?: boolean;
  enableCalculatorInput?: boolean;
}

/** `default`: linear numeric range using `step`. `twoPowers`: positions are exponents; value is 2^n (e.g. min 1, max 10 → 2 … 1024). */
export type SliderStepType = 'default' | 'twoPowers';

export interface SliderProps extends FormElementProps {
  min?: number;
  max?: number;
  step?: number;
  /** How step positions map to values. */
  stepType?: SliderStepType;
  /** When true, renders two thumbs for range selection. */
  doubleSided?: boolean;
  /** Renders tick marks at each step on the track (passed through to the UI slider). */
  showMarkers?: boolean;
}

/** Re-export allocation slider value types for form consumers. */
export type {
  AllocationSliderItem,
  AllocationSliderValue,
  AllocationOptionSeed,
} from '../utils/allocation-slider.utils';

export interface SelectInputProps extends FormElementProps {
  options: Array<{ label: string; value: any; disabled?: boolean; icon?: string; color?: string }>;
  multiple?: boolean;
  searchable?: boolean;
  clearable?: boolean;
}

export interface TextareaProps extends FormElementProps {
  rows?: number;
  cols?: number;
  resize?: 'none' | 'both' | 'horizontal' | 'vertical';
  maxLength?: number;
  canCopy?: boolean;
  allowTranslation?: boolean;
  language?: string;
  defaultLanguage?: string;
  aiAgentId?: string;
  enableVoiceInput?: boolean;
  loadingTextSwitches?: string | string[];
  /** Extra classes for the field label (label row sits above the textarea with actions on the end). */
  labelClassName?: string;
  onKeyDown?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onKeyUp?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onClick?: (event: React.MouseEvent<HTMLTextAreaElement>) => void;
  onSelect?: (event: React.SyntheticEvent<HTMLTextAreaElement>) => void;
  autoFocus?: boolean;
  /** Text direction. Defaults to the UI language. Use `auto` for mixed LTR/RTL body text. */
  dir?: 'ltr' | 'rtl' | 'auto';
}

export interface CheckboxProps extends FormElementProps {
  checked?: boolean;
  indeterminate?: boolean;
}

export interface SwitchProps extends FormElementProps {
  checked?: boolean;
  compact?: boolean;
}

export interface ToggleProps extends FormElementProps {
  pressed?: boolean;
  onLabel?: string;
  offLabel?: string;
}

export interface ToggleGroupOption {
  id: string;
  label: string;
  icon?: string;
  color?: string;
  disabled?: boolean;
}

export interface ToggleGroupProps extends FormElementProps {
  value?: string | string[] | null;
  defaultValue?: string | string[];
  type?: 'single' | 'multiple' | 'multi';
  options?: ToggleGroupOption[];
  orientation?: 'horizontal' | 'vertical';
  size?: 'sm' | 'md' | 'lg';
  selectionBehavior?: 'force' | 'default';
  onNormalizedChange?: (selection: NormalizedOption[]) => void;
  /**
   * URL to fetch options from (overrides options prop if provided)
   */
  sourceUrl?: string;
  /**
   * Query parameters to append to sourceUrl
   */
  queryParams?: Record<string, string | number | boolean | string[] | Array<{ fieldId: string; op?: string; value: unknown }>>;
  /**
   * Transform function to convert API response to option format
   */
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  /**
   * Sort order for options: 'ASC' (ascending), 'DESC' (descending), or null (no sorting, default)
   */
  sortType?: SortType;
}

export interface RadioProps extends FormElementProps {
  options?: Array<{ id: string; label: string; disabled?: boolean }>;
  direction?: 'horizontal' | 'vertical';
  /**
   * URL to fetch options from (overrides options prop if provided)
   */
  sourceUrl?: string;
  /**
   * Query parameters to append to sourceUrl
   */
  queryParams?: Record<string, string | number | boolean | string[] | Array<{ fieldId: string; op?: string; value: unknown }>>;
  /**
   * Transform function to convert API response to option format
   */
  transform?: (data: any) => Array<{ id?: string; label?: string; name?: string; title?: string; icon?: string; color?: string; disabled?: boolean; value?: string }>;
  /**
   * Sort order for options: 'ASC' (ascending), 'DESC' (descending), or null (no sorting, default)
   */
  sortType?: SortType;
}

export interface DateInputProps extends FormElementProps {
  placeholder?: string;
  min?: string;
  max?: string;
  format?: string;
}

export interface FileInputProps extends FormElementProps {
  accept?: string;
  multiple?: boolean;
  maxFileSize?: number; // in bytes
  /** Large drop zone with drag-and-drop (also set via field validation / component config). */
  enableDragAndDrop?: boolean;
  onFileSelect?: (files: FileList) => void;
}

export interface FormElementConfig extends FormFieldConfig {
  component:
    | 'text'
    | 'email'
    | 'password'
    | 'number'
    | 'select'
    | 'textarea'
    | 'ai-response'
    | 'ai-response-summary'
    | 'json'
    | 'checkbox'
    | 'checkbox-list'
    | 'badge-selector'
    | 'radio'
    | 'date'
    | 'file'
    | 'image'
    | 'image-input'
    | 'picker'
    | 'color-picker'
    | 'shape-picker'
    | 'toggle'
    | 'toggle-group'
    | 'language-selector'
    | 'barcode-scanner';
  required?: boolean;
  /**
   * Generic bag of component-specific props that should be forwarded
   * to the rendered form element without changing the factory each time.
   * Use this only for non-sensitive, non-structural UI behavior.
   */
  extraProps?: Record<string, unknown>;
  metadata?: {
    allowMultiselect?: boolean;
    [key: string]: any;
  };
  layout?: {
    width?: string;
    order?: number;
    hidden?: boolean;
  };
  styling?: {
    variant?: 'default' | 'outlined' | 'filled';
    size?: 'sm' | 'md' | 'lg';
    color?: 'primary' | 'secondary' | 'success' | 'error' | 'warning';
  };
  behavior?: {
    autoFocus?: boolean;
    autoComplete?: string;
    readOnly?: boolean;
    disabled?: boolean;
  };
}

export interface FormElementValidation {
  rules: ValidationRule;
  message?: string;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
}

export interface FormElementState {
  value: any;
  error: string | null;
  touched: boolean;
  focused: boolean;
  dirty: boolean;
}

export interface FormElementRef {
  focus: () => void;
  blur: () => void;
  validate: () => boolean;
  reset: () => void;
  getValue: () => any;
  setValue: (value: any) => void;
}

export interface OTPInputProps extends Omit<FormElementProps, 'config'> {
  config?: any;
  resendDuration?: number;
  resendButtonLabel?: string;
  autoStartTimer?: boolean;
  onResend?: () => Promise<void> | void;
  maxLength?: number;
  separatorIndex?: number | null;
  label?: string;
  description?: string;
  children?: React.ReactNode;
}

// Badge Component Types
export interface BadgeProps extends BaseComponentProps {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  color?: string; // Tailwind color name for pastel styling (e.g., 'violet', 'emerald', 'yellow', 'cyan')
  tooltip?: string; // Tooltip text to display on hover
  /** Status-style indicator dot before the label, tinted to match `color` / variant. */
  showDot?: boolean;
  children: React.ReactNode;
}

// Button Component Types
export interface ButtonProps extends BaseComponentProps {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'outline' | 'ghost' | 'link';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement> | (() => void);
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
  href?: string;
  canOpenInNewTab?: boolean;
}

// Input Component Types
export interface InputProps extends BaseComponentProps {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onKeyPress?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  type?: string;
}

// Select Component Types
export interface SelectProps extends BaseComponentProps {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  value?: any;
  onValueChange?: (value: any) => void;
  disabled?: boolean;
  children?: React.ReactNode;
  /** For form libraries (e.g. react-hook-form) — forwarded to the trigger control. */
  onBlur?: () => void;
  onFocus?: () => void;
}

// Avatar Component Types
export interface AvatarProps extends BaseComponentProps {
  src?: string;
  alt?: string;
  /** Username for avatar URL template (NEXT_PUBLIC_URL_AVATAR). Used when src is not provided. */
  username?: string;
  /** Initials string or custom fallback content (e.g. schema icon). */
  fallback: React.ReactNode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

// Label Component Types
export interface LabelProps extends BaseComponentProps {
  htmlFor?: string;
  required?: boolean;
  error?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}
