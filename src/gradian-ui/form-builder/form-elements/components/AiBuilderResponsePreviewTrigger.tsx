'use client';

import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/gradian-ui/data-display/components/Modal';
import { GoToTop } from '@/gradian-ui/layout/go-to-top/components/GoToTop';
import { cn } from '@/gradian-ui/shared/utils';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/constants';
import { useLanguageStore } from '@/stores/language.store';
import {
  AiBuilderResponseViewer,
  type AiBuilderResponseViewerProps,
} from './AiBuilderResponseViewer';

export type AiBuilderResponsePreviewTriggerProps = AiBuilderResponseViewerProps & {
  /** Dialog title; defaults to "Agent Response". */
  title?: string;
  className?: string;
};

const AI_RESPONSE_PREVIEW_SCROLL_ATTR = 'ai-response-preview-scroll';

function coerceResponseText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function truncatePreview(text: string, maxLength = 72): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength).trim()}…`;
}

export const AiBuilderResponsePreviewTrigger: React.FC<AiBuilderResponsePreviewTriggerProps> = ({
  title,
  className,
  response,
  ...viewerProps
}) => {
  const language = useLanguageStore((s) => s.language) ?? 'en';
  const defaultLang = getDefaultLanguage();
  const viewLabel = getT(TRANSLATION_KEYS.BUTTON_VIEW, language, defaultLang);
  const responseText = coerceResponseText(response);
  const dialogTitle = title?.trim() || 'Agent Response';
  const preview = responseText ? truncatePreview(responseText) : '';
  const [open, setOpen] = useState(false);

  if (!responseText.trim()) {
    return (
      <span className={cn('text-sm text-muted-foreground italic', className)} dir="auto">
        —
      </span>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={cn('h-7 max-w-full gap-1.5 px-2 text-xs font-medium', className)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        title={preview || dialogTitle}
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden />
        <span className="truncate">{viewLabel}</span>
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={dialogTitle}
        size="xl"
        enableMaximize
        showCloseButton={false}
        closeOnOutsideClick={false}
        className="max-w-[95vw] max-h-[95vh] lg:max-h-[90vh] lg:max-w-5xl"
        fillBodyHeight
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            data-scroll-container={AI_RESPONSE_PREVIEW_SCROLL_ATTR}
            className="min-h-0 flex-1 overflow-auto px-2 pb-2 pt-1"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <AiBuilderResponseViewer response={responseText} {...viewerProps} />
          </div>
          <GoToTop
            scrollContainerSelector={`[data-scroll-container='${AI_RESPONSE_PREVIEW_SCROLL_ATTR}']`}
            threshold={100}
          />
        </div>
      </Modal>
    </>
  );
};

AiBuilderResponsePreviewTrigger.displayName = 'AiBuilderResponsePreviewTrigger';