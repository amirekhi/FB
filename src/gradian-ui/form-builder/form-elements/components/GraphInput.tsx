'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import Link from 'next/link';
import { Waypoints } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn, validateField } from '../../../shared/utils';
import { getLabelClasses, errorTextClasses, baseInputClasses,
  inputErrorBorderClasses,
} from '../utils/field-styles';
import type { FormElementProps, FormElementRef } from '../types';
import { useGraphDesignerFormContext } from '@/gradian-ui/form-builder/contexts/GraphDesignerFormContext';
import {
  GRADIAN_GRAPH_DESIGNER_MSG,
  GRADIAN_GRAPH_DESIGNER_STORAGE_KEY,
  type GraphDesignerSavedMessage,
} from '@/domains/graph-designer/constants/graph-embedded';
import { GraphViewer } from '@/domains/graph-designer/components/GraphViewer';
import { resolveGraphFieldId } from '@/gradian-ui/shared/utils/graph-field-value.util';

export {
  GRADIAN_GRAPH_DESIGNER_MSG,
  GRADIAN_GRAPH_DESIGNER_STORAGE_KEY,
  type GraphDesignerSavedMessage,
} from '@/domains/graph-designer/constants/graph-embedded';

function isGraphDesignerSavedMessage(data: unknown): data is GraphDesignerSavedMessage {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o.type === GRADIAN_GRAPH_DESIGNER_MSG &&
    typeof o.graphId === 'string' &&
    typeof o.referenceFieldId === 'string'
  );
}

export interface GraphInputProps extends Omit<FormElementProps, 'value' | 'onChange' | 'config'> {
  config: any;
  value?: string | Array<{ id?: string }> | null;
  onChange?: (value: string | null) => void;
}

/** Non-empty trimmed string or undefined (APIs may use snake_case keys). */
function trimString(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t !== '' ? t : undefined;
}

/**
 * Sidebar schema for embedded graph designer (?schema=).
 * Order: metadata override → targetSchema (camel/snake) → legacy graphSourceSchema.
 */
export function graphSidebarSchemaFromFieldConfig(config: any): string | undefined {
  const meta = config?.metadata;
  if (meta && typeof meta === 'object') {
    const override = trimString((meta as Record<string, unknown>).graphDesignerSidebarSchema);
    if (override) return override;
  }
  const primary =
    trimString(config?.targetSchema) ??
    trimString(config?.target_schema) ??
    trimString(config?.['target-schema']);
  if (primary) return primary;
  return (
    trimString(config?.graphSourceSchema) ??
    trimString(config?.graph_source_schema) ??
    trimString(config?.['graph-source-schema'])
  );
}

export const GraphInput = forwardRef<FormElementRef, GraphInputProps>(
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
    const fieldName = (config as any)?.name || 'graph';
    const fieldLabel = (config as any)?.label;
    const placeholder = (config as any)?.placeholder || 'No graph linked';
    const sidebarSchemaId = graphSidebarSchemaFromFieldConfig(config);
    const trimmed = resolveGraphFieldId(value);
    const hasValue = trimmed.length > 0;

    const referenceSchemaId = formCtx?.referenceSchemaId;
    const referenceInstanceId = formCtx?.referenceInstanceId;
    const canOpenEmbedded = Boolean(
      referenceSchemaId && referenceInstanceId && sidebarSchemaId,
    );

    const designerUrl = useMemo(() => {
      if (!canOpenEmbedded) return null;
      const params = new URLSearchParams();
      params.set('viewMode', 'embedded');
      params.set('schema', sidebarSchemaId!);
      params.set('referenceSchemaId', referenceSchemaId!);
      params.set('referenceInstanceId', referenceInstanceId!);
      params.set('referenceFieldId', fieldName);
      if (hasValue) {
        params.set('graphId', trimmed);
      }
      return `/builder/graph-designer?${params.toString()}`;
    }, [
      canOpenEmbedded,
      referenceSchemaId,
      referenceInstanceId,
      fieldName,
      sidebarSchemaId,
      hasValue,
      trimmed,
    ]);

    useEffect(() => {
      const applySaved = (data: unknown) => {
        if (!isGraphDesignerSavedMessage(data)) return;
        if (data.referenceFieldId !== fieldName) return;
        onChange?.(data.graphId);
      };
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        applySaved(event.data);
      };
      const storageHandler = (event: StorageEvent) => {
        if (event.key !== GRADIAN_GRAPH_DESIGNER_STORAGE_KEY || !event.newValue) return;
        try {
          applySaved(JSON.parse(event.newValue));
        } catch {
          // ignore invalid payload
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
      'pr-11',
      className,
    );

    const hint =
      !sidebarSchemaId
        ? 'Set targetSchema on this field (or metadata.graphDesignerSidebarSchema), or legacy graphSourceSchema.'
        : !referenceInstanceId
          ? 'Save the record first to open the graph designer in embedded mode.'
          : null;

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
              <span className="text-xs text-slate-400 dark:text-slate-500 select-none">{placeholder}</span>
            )}
          </div>

          <div className="pointer-events-auto absolute right-1 top-1.5 z-10 flex items-center gap-1">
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
                        aria-label="Open graph designer"
                        tabIndex={0}
                        onClick={() => onFocus?.()}
                      >
                        <Waypoints className="h-4 w-4" strokeWidth={2} aria-hidden />
                      </Link>
                    </Button>
                  ) : (
                    <span
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'pointer-events-none inline-flex h-7 w-7 shrink-0 cursor-not-allowed items-center justify-center gap-0 rounded-lg p-0 opacity-50 [&_svg]:shrink-0',
                      )}
                      aria-disabled
                      aria-label="Open graph designer (unavailable)"
                    >
                      <Waypoints className="h-4 w-4" strokeWidth={2} aria-hidden />
                    </span>
                  )}
                </TooltipTrigger>
                <TooltipContent side="top">
                  {designerUrl && !disabled
                    ? 'Open graph designer in a new tab'
                    : 'Cannot open designer (see hint below)'}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {hint && <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{hint}</p>}

        {hasValue && (
          <div className="mt-3 w-full overflow-hidden rounded-md border border-border bg-muted/20">
            <GraphViewer graphId={trimmed} height="280px" allowSelection={false} />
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

GraphInput.displayName = 'GraphInput';
