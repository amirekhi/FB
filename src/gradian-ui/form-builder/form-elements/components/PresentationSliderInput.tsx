'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/gradian-ui/shared/utils';
import { getLabelClasses, errorTextClasses } from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { PresentationSliderViewer } from '@/gradian-ui/data-display/presentation-slider';
import { parsePresentationDeck } from '@/gradian-ui/data-display/presentation-slider/utils/json-to-presentation-deck';
import type { PresentationDeckDocument } from '@/gradian-ui/data-display/presentation-slider/types/presentation-deck.types';

export interface PresentationSliderInputProps extends Omit<FormElementProps, 'value' | 'onChange'> {
  config: any;
  value?: string | PresentationDeckDocument | null;
  onChange?: (value: string | PresentationDeckDocument | null) => void;
  showToolbar?: boolean;
  showPageNavigation?: boolean;
  allowFullscreen?: boolean;
  heightClassName?: string;
}

function resolveDeckValue(value: unknown): PresentationDeckDocument | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      const parsed = parsePresentationDeck(JSON.parse(trimmed));
      return parsed.success ? parsed.data : null;
    }
    return null;
  }
  if (typeof value === 'object' && value !== null && 'deck' in value) {
    const parsed = parsePresentationDeck(value);
    return parsed.success ? parsed.data : null;
  }
  return null;
}

export const PresentationSliderInput = React.forwardRef<FormElementRef, PresentationSliderInputProps>(
  (
    {
      config,
      value,
      onChange,
      error,
      disabled,
      required,
      className,
      showToolbar = true,
      showPageNavigation = true,
      allowFullscreen = true,
      heightClassName = 'min-h-[360px]',
    },
    ref
  ) => {
    const deck = useMemo(() => resolveDeckValue(value), [value]);
    const deckId = typeof value === 'string' && value && !value.trim().startsWith('{') ? value.trim() : deck?.deck.id;

    const validationError =
      error ||
      (required && !deck && !deckId ? 'This field is required' : undefined);

    React.useImperativeHandle(ref, () => ({
      focus: () => {},
      blur: () => {},
      validate: () => !validationError,
      reset: () => onChange?.(null),
      getValue: () => value,
      setValue: (v: unknown) => onChange?.(v as string | PresentationDeckDocument | null),
    }));

    return (
      <div className={cn('space-y-2', className)}>
        {config?.label ? (
          <label className={getLabelClasses()} htmlFor={config.id}>
            {config.label}
            {required ? <span className="text-red-500 ms-1">*</span> : null}
          </label>
        ) : null}

        <div className={cn('rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden', heightClassName)}>
          {deck ? (
            <PresentationSliderViewer
              data={deck}
              showToolbar={showToolbar}
              showPageNavigation={showPageNavigation}
              allowFullscreen={allowFullscreen}
              className="p-3"
            />
          ) : (
            <p className="p-4 text-sm text-slate-500">
              {deckId
                ? `Linked deck: ${deckId}. Open editor to view full deck.`
                : 'No presentation deck linked.'}
            </p>
          )}
        </div>

        {deckId ? (
          <Button type="button" variant="outline" size="sm" asChild disabled={disabled}>
            <Link
              href={`/presentations/${encodeURIComponent(deckId)}?mode=edit`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="h-4 w-4 me-2" />
              Open editor
            </Link>
          </Button>
        ) : null}

        {validationError ? <p className={errorTextClasses}>{validationError}</p> : null}
      </div>
    );
  }
);

PresentationSliderInput.displayName = 'PresentationSliderInput';
