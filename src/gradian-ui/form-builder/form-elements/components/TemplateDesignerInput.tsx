'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import Link from 'next/link';
import { LayoutTemplate } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn, validateField } from '../../../shared/utils';
import {
  getLabelClasses,
  errorTextClasses,
  baseInputClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { useGraphDesignerFormContext } from '@/gradian-ui/form-builder/contexts/GraphDesignerFormContext';
import {
  GRADIAN_TEMPLATE_DESIGNER_MSG,
  GRADIAN_TEMPLATE_DESIGNER_STORAGE_KEY,
  type TemplateDesignerSavedMessage,
} from '@/domains/template-designer/constants/relations';
import { TemplateRenderer } from '@/domains/template-designer/components/TemplateRenderer';
import { loadTemplateDesign } from '@/domains/template-designer/utils/fetch-template-designer-record';
import { emptyTemplateJson, type TemplateJson } from '@/domains/template-designer/types/template-json';
import { loadSectionFills } from '@/domains/template-designer/utils/fill-graph.util';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useTemplateDesignerT } from '@/domains/template-designer/hooks/use-template-designer-t';

function isTemplateDesignerSavedMessage(data: unknown): data is TemplateDesignerSavedMessage {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o.type === GRADIAN_TEMPLATE_DESIGNER_MSG &&
    typeof o.templateId === 'string' &&
    typeof o.referenceFieldId === 'string'
  );
}

export interface TemplateDesignerInputProps
  extends Omit<FormElementProps, 'value' | 'onChange' | 'config'> {
  config: any;
  value?: string | Array<{ id?: string }> | null;
  onChange?: (value: string | null) => void;
}

export const TemplateDesignerInput = forwardRef<FormElementRef, TemplateDesignerInputProps>(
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
    const formCtx = useGraphDesignerFormContext();
    const { t } = useTemplateDesignerT();
    const fieldName = (config as any)?.name || 'templateDesign';
    const fieldLabel = (config as any)?.label;
    const placeholder =
      (config as any)?.placeholder ||
      t(TRANSLATION_KEYS.TEMPLATE_DESIGNER_FIELD_INPUT_PLACEHOLDER);
    const trimmed = resolveGraphFieldId(value);
    const hasValue = trimmed.length > 0;
    const openLabel = t(TRANSLATION_KEYS.TEMPLATE_DESIGNER_FIELD_INPUT_OPEN);

    const referenceSchemaId = formCtx?.referenceSchemaId;
    const referenceInstanceId = formCtx?.referenceInstanceId;
    const canOpenEmbedded = Boolean(referenceSchemaId && referenceInstanceId);

    const [projection, setProjection] = useState<TemplateJson>(emptyTemplateJson());
    const [fills, setFills] = useState<Record<string, unknown>>({});

    useEffect(() => {
      let cancelled = false;
      async function hydrate() {
        if (!hasValue) {
          setProjection(emptyTemplateJson());
          return;
        }
        const loaded = await loadTemplateDesign(trimmed);
        if (!cancelled) setProjection(loaded.projection);
        if (referenceSchemaId && referenceInstanceId) {
          const map = await loadSectionFills(referenceSchemaId, referenceInstanceId);
          if (!cancelled) {
            const next: Record<string, unknown> = {};
            for (const [sectionId, info] of Object.entries(map)) {
              next[sectionId] = info.targetIds.map((id) => ({ id }));
            }
            setFills(next);
          }
        }
      }
      void hydrate();
      return () => {
        cancelled = true;
      };
    }, [hasValue, trimmed, referenceSchemaId, referenceInstanceId]);

    const designerUrl = useMemo(() => {
      const params = new URLSearchParams();
      if (canOpenEmbedded) {
        params.set('viewMode', 'embedded');
        params.set('referenceSchemaId', referenceSchemaId!);
        params.set('referenceInstanceId', referenceInstanceId!);
        params.set('referenceFieldId', fieldName);
      }
      if (hasValue) params.set('templateId', trimmed);
      return `/builder/template-designer?${params.toString()}`;
    }, [
      canOpenEmbedded,
      referenceSchemaId,
      referenceInstanceId,
      fieldName,
      hasValue,
      trimmed,
    ]);

    useEffect(() => {
      const applySaved = (data: unknown) => {
        if (!isTemplateDesignerSavedMessage(data)) return;
        if (data.referenceFieldId !== fieldName) return;
        onChange?.(data.templateId);
      };
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        applySaved(event.data);
      };
      const storageHandler = (event: StorageEvent) => {
        if (event.key !== GRADIAN_TEMPLATE_DESIGNER_STORAGE_KEY || !event.newValue) return;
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
      error ? inputErrorBorderClasses : '',
      disabled && 'cursor-not-allowed bg-slate-100 dark:bg-slate-800/55',
      'pr-11',
      className,
    );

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
              <span className="select-none text-xs text-slate-400 dark:text-slate-500">
                {placeholder}
              </span>
            )}
          </div>

          <div className="pointer-events-auto absolute right-1 top-1.5 z-10 flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  {!disabled ? (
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
                        <LayoutTemplate className="h-4 w-4" strokeWidth={2} aria-hidden />
                      </Link>
                    </Button>
                  ) : (
                    <span
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'pointer-events-none inline-flex h-7 w-7 shrink-0 cursor-not-allowed items-center justify-center gap-0 rounded-lg p-0 opacity-50',
                      )}
                      aria-disabled
                    >
                      <LayoutTemplate className="h-4 w-4" strokeWidth={2} aria-hidden />
                    </span>
                  )}
                </TooltipTrigger>
                <TooltipContent side="top">{openLabel}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {hasValue && (
          <div className="mt-3 w-full overflow-hidden rounded-[1.25rem] border border-border bg-muted/20 p-3">
            <TemplateRenderer
              template={projection}
              mode={disabled ? 'preview' : 'fill'}
              fills={fills}
              readOnly={disabled}
              fillContext={
                referenceSchemaId && referenceInstanceId
                  ? {
                      hostSchemaId: referenceSchemaId,
                      hostId: referenceInstanceId,
                    }
                  : null
              }
              onChangeFill={(sectionId, v) =>
                setFills((prev) => ({ ...prev, [sectionId]: v }))
              }
            />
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

TemplateDesignerInput.displayName = 'TemplateDesignerInput';
