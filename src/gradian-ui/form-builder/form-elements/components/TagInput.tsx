'use client';

// Tag Input Component
// Tag input that displays entered values as badges

import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  KeyboardEvent,
  ClipboardEvent,
} from 'react';
import { TextInputProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import {
  baseInputClasses,
  errorTextClasses,
  getLabelClasses,
} from '../utils/field-styles';
import { FONT_SIZE_FOR_TEXTS } from '@/gradian-ui/shared/configs/ui-config';
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  normalizeTagToken,
  parseTagsFromPaste,
  shouldBulkParseTags,
} from './tag-input-paste.util';

export interface TagInputProps extends Omit<TextInputProps, 'value' | 'onChange'> {
  value?: string[] | string;
  onChange?: (value: string[]) => void;
  validateEmail?: boolean; // If true, validate each tag as an email
  separator?: string; // Character(s) that separate tags (default: comma, space, enter)
  maxTags?: number; // Maximum number of tags allowed
}

export const TagInput = forwardRef<FormElementRef, TagInputProps>(
  (
    {
      config,
      value = [],
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      placeholder,
      className,
      touched,
      validateEmail = false,
      separator,
      maxTags,
      ...props
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [inputValue, setInputValue] = useState('');
    const [validationError, setValidationError] = useState<string | null>(null);
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();

    // Normalize value to array
    const tags = Array.isArray(value) ? value : (typeof value === 'string' && value.trim() ? [value] : []);

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(tags, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.([]),
      getValue: () => tags,
      setValue: (newValue) => onChange?.(Array.isArray(newValue) ? newValue : []),
    }));

    const validateEmailFormat = (email: string): boolean => {
      if (!validateEmail) return true;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(email);
    };

    const addTags = (rawTags: string[], options?: { clearInput?: boolean }) => {
      const clearInput = options?.clearInput ?? true;
      const nextTags = [...tags];
      let nextError: string | null = null;

      for (const raw of rawTags) {
        const trimmedTag = normalizeTagToken(raw);
        if (!trimmedTag) continue;

        if (validateEmail && !validateEmailFormat(trimmedTag)) {
          nextError = 'Please enter a valid email address';
          continue;
        }

        if (nextTags.includes(trimmedTag)) {
          if (validateEmail) {
            nextError = 'This email address has already been added';
          }
          continue;
        }

        if (maxTags && nextTags.length >= maxTags) {
          nextError = `Maximum ${maxTags} email address${maxTags > 1 ? 'es' : ''} allowed`;
          break;
        }

        nextTags.push(trimmedTag);
      }

      if (nextTags.length !== tags.length) {
        onChange?.(nextTags);
        if (clearInput) setInputValue('');
      }

      setValidationError(nextError);
    };

    const addTag = (tag: string) => {
      const trimmedTag = normalizeTagToken(tag);
      if (!trimmedTag) {
        setValidationError(null);
        return;
      }
      addTags([trimmedTag]);
    };

    const commitInputValue = () => {
      if (!inputValue.trim()) return;
      if (shouldBulkParseTags(inputValue)) {
        addTags(parseTagsFromPaste(inputValue));
        return;
      }
      addTag(inputValue);
    };

    const removeTag = (tagToRemove: string) => {
      onChange?.(tags.filter((tag) => tag !== tagToRemove));
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setInputValue(newValue);
      // Clear validation error when user starts typing
      if (validationError) {
        setValidationError(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' || e.key === 'Tab' || (separator && e.key === separator)) {
        e.preventDefault();
        if (inputValue.trim()) {
          addTag(inputValue);
        }
      } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
        // Remove last tag when backspace is pressed on empty input
        e.preventDefault();
        removeTag(tags[tags.length - 1]);
      } else if (e.key === ',' || e.key === ' ') {
        // Add tag on comma or space if input has value
        if (inputValue.trim()) {
          e.preventDefault();
          addTag(inputValue);
        }
      }
    };

    const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
      const pasted = e.clipboardData.getData('text');
      if (!pasted.trim() || !shouldBulkParseTags(pasted)) return;

      const parsed = parseTagsFromPaste(pasted);
      if (parsed.length === 0) return;

      e.preventDefault();
      addTags(parsed);
    };

    const handleBlur = () => {
      commitInputValue();
      onBlur?.();
    };

    const handleFocus = () => {
      onFocus?.();
    };

    // Override FORM_INPUT fixed `h-10` so wrapped chips grow the field instead of overflowing.
    const containerClasses = cn(
      baseInputClasses,
      'flex h-auto min-h-10 w-full min-w-0 flex-wrap items-center gap-1.5 overflow-x-hidden px-2.5 py-1.5',
      'focus-within:outline-none focus-within:ring-1 focus-within:ring-violet-300 focus-within:ring-offset-1 focus-within:border-violet-400',
      'dark:focus-within:ring-violet-500 dark:focus-within:border-violet-500',
      (error || validationError)
        ? 'border-red-500 focus-within:ring-red-300 focus-within:border-red-500 dark:border-red-500 dark:focus-within:ring-red-400 dark:focus-within:border-red-500'
        : '',
      disabled && 'cursor-not-allowed opacity-60 bg-slate-100 dark:bg-slate-800/30',
      className,
    );

    const fieldName = config?.name || 'unknown';
    const fieldLabel = config?.label;
    const fieldPlaceholder = placeholder || config?.placeholder || getT(TRANSLATION_KEYS.PLACEHOLDER_ENTER_TAGS, language, defaultLang);

    return (
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({ error: Boolean(error), required })}
          >
            {fieldLabel}
          </label>
        )}
        <div
          className={containerClasses}
          onClick={() => {
            if (!disabled) inputRef.current?.focus();
          }}
        >
          {tags.map((tag, index) => (
            <Badge
              key={`${tag}-${index}`}
              variant="default"
              className="inline-flex h-6 max-w-full shrink-0 items-center gap-1 border-violet-300 bg-violet-100 px-1.5 py-0 text-[0.625rem] leading-none text-violet-800 shadow-none transition-colors duration-150 hover:bg-violet-200 dark:border-violet-700 dark:bg-violet-900/60 dark:text-violet-100 dark:hover:bg-violet-800"
            >
              <span className="max-w-[12rem] truncate">{tag}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTag(tag);
                  }}
                  className="ms-0.5 rounded-full p-0.5 transition-colors hover:bg-violet-300/80 focus:outline-none dark:hover:bg-violet-700"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
          <input
            ref={inputRef}
            id={fieldName}
            name={fieldName}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={handleBlur}
            onFocus={handleFocus}
            placeholder={tags.length === 0 ? fieldPlaceholder : ''}
            disabled={disabled}
            required={required ?? config.validation?.required ?? false}
            className={cn(
              'h-6 min-h-0 min-w-[7rem] flex-1 bg-transparent leading-none outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400',
              FONT_SIZE_FOR_TEXTS,
              'text-slate-900 dark:text-slate-200',
            )}
            {...props}
          />
        </div>
        {config?.description && !error && !validationError ? (
          <p className="text-xs text-muted-foreground">{config.description}</p>
        ) : null}
        {(error || validationError) && (
          <p className={errorTextClasses} role="alert">
            {error || validationError}
          </p>
        )}
        {maxTags && !error && !validationError && (
          <p className="text-xs text-muted-foreground">
            {tags.length} / {maxTags} tags
          </p>
        )}
      </div>
    );
  }
);

TagInput.displayName = 'TagInput';

