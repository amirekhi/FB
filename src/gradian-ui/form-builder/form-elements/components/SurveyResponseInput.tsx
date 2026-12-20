'use client';

import React from 'react';
import { SurveyResponsePreviewTrigger } from './SurveyResponsePreviewTrigger';
import { cn } from '@/gradian-ui/shared/utils';

export type SurveyResponseInputProps = {
  value?: unknown;
  onChange?: (value: unknown) => void;
  disabled?: boolean;
  className?: string;
  formData?: Record<string, unknown>;
  config?: {
    surveyId?: string;
    fieldConfig?: { surveyId?: string };
    extraProps?: { surveyId?: string };
  };
};

/**
 * View-first control for survey response JSON. Storage stays JSON; UI opens the
 * survey response review dialog (same body as the print/review page).
 */
export const SurveyResponseInput: React.FC<SurveyResponseInputProps> = ({
  value,
  className,
  formData,
  config,
}) => {
  const surveyIdOverride =
    (typeof config?.surveyId === 'string' && config.surveyId.trim()) ||
    (typeof config?.fieldConfig?.surveyId === 'string' && config.fieldConfig.surveyId.trim()) ||
    (typeof config?.extraProps?.surveyId === 'string' && config.extraProps.surveyId.trim()) ||
    undefined;

  return (
    <div className={cn('survey-response-input flex items-center', className)}>
      <SurveyResponsePreviewTrigger
        value={value}
        row={formData}
        surveyIdOverride={surveyIdOverride}
        iconOnly={false}
      />
    </div>
  );
};

SurveyResponseInput.displayName = 'SurveyResponseInput';
