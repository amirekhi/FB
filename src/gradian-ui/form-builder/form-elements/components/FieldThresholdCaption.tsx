'use client';

import React, { useMemo } from 'react';
import { useDynamicFormContextStore } from '@/stores/dynamic-form-context.store';
import {
  findMatchingFieldThreshold,
  parseFieldValueAsNumber,
  readFieldThresholds,
  resolveThresholdCaption,
} from '@/gradian-ui/form-builder/form-elements/utils/field-threshold-utils';
import { resolveThresholdColor } from '@/gradian-ui/analytics/charts/gauge/utils/threshold-colors';
import { fieldPlaceholderCaptionClasses } from '@/gradian-ui/form-builder/form-elements/utils/field-styles';
import { cn } from '@/gradian-ui/shared/utils';

export interface FieldThresholdCaptionProps {
  field: { validation?: Record<string, unknown> };
  value: unknown;
  formData?: Record<string, unknown>;
  formSchema?: unknown;
  className?: string;
}

type ThresholdCaptionContext = {
  formData?: Record<string, unknown> | null;
  formSchema?: unknown;
  userData?: unknown;
  referenceData?: unknown;
};

export function resolveFieldThresholdCaption(
  { field, value, formData, formSchema }: FieldThresholdCaptionProps,
  context: ThresholdCaptionContext = {},
): string | null {
  const thresholds = readFieldThresholds(field?.validation);
  if (!thresholds.length) return null;
  if (parseFieldValueAsNumber(value) === null) return null;

  const resolvedContext = {
    formData: formData ?? context.formData,
    formSchema: formSchema ?? context.formSchema,
    userData: context.userData,
    referenceData: context.referenceData,
  };
  const match = findMatchingFieldThreshold(value, thresholds, resolvedContext);
  if (!match) return null;
  return resolveThresholdCaption(match, resolvedContext) || null;
}

export function FieldThresholdCaption({
  field,
  value,
  formData,
  formSchema,
  className,
}: FieldThresholdCaptionProps) {
  const storeFormData = useDynamicFormContextStore((s) => s.formData);
  const storeFormSchema = useDynamicFormContextStore((s) => s.formSchema);
  const storeUserData = useDynamicFormContextStore((s) => s.userData);
  const storeReferenceData = useDynamicFormContextStore((s) => s.referenceData);

  const caption = useMemo(
    () =>
      resolveFieldThresholdCaption(
        { field, value, formData, formSchema },
        {
          formData: storeFormData,
          formSchema: storeFormSchema,
          userData: storeUserData,
          referenceData: storeReferenceData,
        },
      ),
    [
      field,
      value,
      formData,
      formSchema,
      storeFormData,
      storeFormSchema,
      storeUserData,
      storeReferenceData,
    ],
  );

  const color = useMemo(() => {
    const thresholds = readFieldThresholds(field?.validation);
    if (!thresholds.length || parseFieldValueAsNumber(value) === null) return null;
    const context = {
      formData: formData ?? storeFormData,
      formSchema: formSchema ?? storeFormSchema,
      userData: storeUserData,
      referenceData: storeReferenceData,
    };
    const match = findMatchingFieldThreshold(value, thresholds, context);
    return match?.color ?? null;
  }, [
    field?.validation,
    value,
    formData,
    formSchema,
    storeFormData,
    storeFormSchema,
    storeUserData,
    storeReferenceData,
  ]);

  if (!caption) return null;

  return (
    <span
      className={cn(fieldPlaceholderCaptionClasses, 'mt-0', className)}
      style={color ? { color: resolveThresholdColor(color) } : undefined}
      dir="auto"
    >
      {caption}
    </span>
  );
}
