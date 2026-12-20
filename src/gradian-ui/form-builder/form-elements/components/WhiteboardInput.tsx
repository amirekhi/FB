'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import Link from 'next/link';
import { Presentation } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, errorTextClasses, baseInputClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { useWhiteboardDesignerFormContext } from '@/gradian-ui/form-builder/contexts/WhiteboardDesignerFormContext';
import { useGraphDesignerFormContext } from '@/gradian-ui/form-builder/contexts/GraphDesignerFormContext';
import {
  GRADIAN_WHITEBOARD_DESIGNER_MSG,
  GRADIAN_WHITEBOARD_DESIGNER_STORAGE_KEY,
  type WhiteboardDesignerSavedMessage,
} from '@/domains/whiteboard/constants/whiteboard-embedded';
import { WhiteboardViewer } from '@/domains/whiteboard/components/WhiteboardViewer';
import { resolveWhiteboardFieldId } from '@/gradian-ui/shared/utils/whiteboard-field-value.util';
import { useLanguageStore } from '@/stores/language.store';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

function isWhiteboardDesignerSavedMessage(data: unknown): data is WhiteboardDesignerSavedMessage {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o.type === GRADIAN_WHITEBOARD_DESIGNER_MSG &&
    typeof o.whiteboardId === 'string' &&
    typeof o.referenceFieldId === 'string'
  );
}

export interface WhiteboardInputProps extends Omit<FormElementProps, 'value' | 'onChange' | 'config'> {
  config: any;
  value?: string | Array<{ id?: string }> | null;
  onChange?: (value: string | null) => void;
}

export const WhiteboardInput = forwardRef<FormElementRef, WhiteboardInputProps>(
  (
    {
      config,
      value,
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      className,
      ...rest
    },
    ref,
  ) => {
    const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
    const defaultLang = getDefaultLanguage();
    const t = (key: string) => getT(key, language, defaultLang);

    const wbCtx = useWhiteboardDesignerFormContext();
    const graphCtx = useGraphDesignerFormContext();
    const fieldName = (config as any)?.name || 'whiteboard';
    const fieldLabel = (config as any)?.label;
    const placeholder =
      (typeof (config as any)?.placeholder === 'string' &&
        (config as any).placeholder.trim().length > 0
        ? (config as any).placeholder
        : null) || t(TRANSLATION_KEYS.WHITEBOARD_LINK_PLACEHOLDER);
    const trimmed = resolveWhiteboardFieldId(value);
    const hasValue = trimmed.length > 0;

    const referenceSchemaId = wbCtx?.referenceSchemaId ?? graphCtx?.referenceSchemaId;
    const referenceInstanceId = wbCtx?.referenceInstanceId ?? graphCtx?.referenceInstanceId;
    const canOpenEmbedded = Boolean(referenceSchemaId && referenceInstanceId);

    const designerUrl = useMemo(() => {
      if (!canOpenEmbedded) return null;
      const params = new URLSearchParams();
      params.set('viewMode', 'embedded');
      params.set('referenceSchemaId', referenceSchemaId!);
      params.set('referenceInstanceId', referenceInstanceId!);
      params.set('referenceFieldId', fieldName);
      if (hasValue) {
        params.set('whiteboardId', trimmed);
      }
      return `/builder/whiteboard-designer?${params.toString()}`;
    }, [canOpenEmbedded, referenceSchemaId, referenceInstanceId, fieldName, hasValue, trimmed]);

    useEffect(() => {
      const applySaved = (data: unknown) => {
        if (!isWhiteboardDesignerSavedMessage(data)) return;
        if (data.referenceFieldId !== fieldName) return;
        onChange?.(data.whiteboardId);
      };
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        applySaved(event.data);
      };
      const storageHandler = (event: StorageEvent) => {
        if (event.key !== GRADIAN_WHITEBOARD_DESIGNER_STORAGE_KEY || !event.newValue) return;
        try {
          applySaved(JSON.parse(event.newValue));
        } catch {
          // ignore
        }
      };
      window.addEventListener('message', messageHandler);
      window.addEventListener('storage', storageHandler);
      return () => {
        window.removeEventListener('message', messageHandler);
        window.removeEventListener('storage', storageHandler);
      };
    }, [fieldName, onChange]);

    useImperativeHandle(ref, () => ({
      focus: () => {},
      blur: () => {},
      validate: () => {
        if (!config?.validation) return true;
        const result = validateField(value, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(null),
      getValue: () => value,
      setValue: (next) => onChange?.(next),
    }));

    const inputClasses = cn(
      baseInputClasses,
      'flex items-center min-h-10 text-xs font-mono',
      error
        ? inputErrorBorderClasses
        : '',
      disabled && 'cursor-not-allowed bg-slate-100 dark:bg-slate-800/55',
      'pe-11',
      className,
    );

    const hint = !referenceInstanceId
      ? t(TRANSLATION_KEYS.WHITEBOARD_LINK_SAVE_FIRST_HINT)
      : null;
    const openLabel = t(TRANSLATION_KEYS.WHITEBOARD_OPEN_DESIGNER);
    const openTooltip = t(TRANSLATION_KEYS.WHITEBOARD_OPEN_DESIGNER_TOOLTIP);
    const unavailableLabel = t(TRANSLATION_KEYS.WHITEBOARD_OPEN_DESIGNER_UNAVAILABLE);
    const unavailableTooltip = t(TRANSLATION_KEYS.WHITEBOARD_OPEN_DESIGNER_UNAVAILABLE_TOOLTIP);

    return (
      <div className="w-full" {...rest}>
        {fieldLabel && (
          <label
            htmlFor={fieldName}
            className={getLabelClasses({ error: Boolean(error), required })}
          >
            {fieldLabel}
          </label>
        )}

        <div className="relative">
          <div id={fieldName} className={inputClasses}>
            {hasValue ? (
              <span className="truncate text-xs text-slate-800 dark:text-slate-100">{trimmed}</span>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500 select-none" dir="auto">
                {placeholder}
              </span>
            )}
          </div>

          <div className="pointer-events-auto absolute end-1 top-1/2 z-10 flex -translate-y-1/2 items-center">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  {designerUrl && !disabled ? (
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      className="h-7 w-7 shrink-0 gap-0 rounded-lg p-0 shadow-sm [&_svg]:shrink-0"
                      asChild
                    >
                      <Link
                        href={designerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        prefetch={false}
                        aria-label={openLabel}
                        tabIndex={0}
                        onClick={() => onFocus?.()}
                      >
                        <Presentation className="h-4 w-4" strokeWidth={2} aria-hidden />
                      </Link>
                    </Button>
                  ) : (
                    <span
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'pointer-events-none inline-flex h-7 w-7 shrink-0 cursor-not-allowed items-center justify-center gap-0 rounded-lg p-0 opacity-50 [&_svg]:shrink-0',
                      )}
                      aria-disabled
                      aria-label={unavailableLabel}
                    >
                      <Presentation className="h-4 w-4" strokeWidth={2} aria-hidden />
                    </span>
                  )}
                </TooltipTrigger>
                <TooltipContent side="top">
                  {designerUrl && !disabled ? openTooltip : unavailableTooltip}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {hint && (
          <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300" dir="auto">
            {hint}
          </p>
        )}

        {hasValue && (
          <div className="mt-3 w-full overflow-hidden rounded-2xl border border-teal-200/80 bg-muted/20 shadow-sm ring-1 ring-slate-900/[0.04] dark:border-teal-500/30 dark:ring-white/10">
            <WhiteboardViewer whiteboardId={trimmed} height="280px" />
          </div>
        )}

        {error && (
          <p className={errorTextClasses} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);

WhiteboardInput.displayName = 'WhiteboardInput';
