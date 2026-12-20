'use client';

import React, { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/gradian-ui/data-display';
import { IconRenderer } from '@/gradian-ui/shared/utils/icon-renderer';
import {
  getDefaultLanguage,
  isTranslationArray,
  resolveDisplayLabel,
  resolveFromTranslationsArray,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { DEFAULT_FIELD_MORE_INFO_ICON } from '@/gradian-ui/schema-manager/utils/field-data-source-utils';
import type { FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  hasNonEmptyFieldValue,
  resolveFieldMoreInfoUrl,
} from '@/gradian-ui/form-builder/utils/resolve-field-more-info-url';
import type { DynamicContextData } from '@/gradian-ui/form-builder/utils/dynamic-context-replacer';

export interface FieldMoreInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  moreInfo: NonNullable<FormField['moreInfo']>;
  fieldValue: unknown;
  /** Fallback title when moreInfo.label is empty. */
  fieldLabel?: string;
  dynamicContext?: DynamicContextData | null;
}

function resolveMoreInfoTitle(
  moreInfo: NonNullable<FormField['moreInfo']>,
  fieldLabel: string | undefined,
  language: string,
  defaultLang: string,
): string {
  const label = moreInfo.label;
  if (isTranslationArray(label)) {
    const resolved = resolveFromTranslationsArray(label, language, defaultLang);
    if (resolved?.trim()) return resolved.trim();
  } else if (typeof label === 'string' && label.trim()) {
    return resolveDisplayLabel(label, language, defaultLang) || label.trim();
  }
  if (fieldLabel?.trim()) return fieldLabel.trim();
  return 'More info';
}

export function FieldMoreInfoModal({
  isOpen,
  onClose,
  moreInfo,
  fieldValue,
  fieldLabel,
  dynamicContext,
}: FieldMoreInfoModalProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const openInNewTabLabel = 'Open in new tab';

  const resolvedUrl = useMemo(() => {
    if (!isOpen) return '';
    return resolveFieldMoreInfoUrl(moreInfo.url, fieldValue, dynamicContext, {
      embedded: moreInfo.embedded !== false,
    });
  }, [isOpen, moreInfo.url, moreInfo.embedded, fieldValue, dynamicContext]);

  const title = useMemo(
    () => resolveMoreInfoTitle(moreInfo, fieldLabel, language, defaultLang),
    [moreInfo, fieldLabel, language, defaultLang],
  );

  const iconName = moreInfo.icon?.trim() || DEFAULT_FIELD_MORE_INFO_ICON;

  const handleOpenInNewTab = () => {
    if (!resolvedUrl) return;
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
  };

  if (!isOpen || !resolvedUrl || !hasNonEmptyFieldValue(fieldValue)) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2">
          <IconRenderer iconName={iconName} className="h-4 w-4 shrink-0 opacity-80" />
          <span>{title}</span>
        </span>
      }
      size="xl"
      enableMaximize
      defaultMaximized={false}
      fillBodyHeight
      // Mobile/tablet: edge-to-edge; desktop: near-full viewport for embedded parts pages.
      responsiveFullScreen
      className="overflow-hidden max-lg:!inset-0 max-lg:!h-dvh max-lg:!max-h-dvh max-lg:!w-full max-lg:!max-w-none lg:h-[90dvh] lg:max-h-[90dvh] lg:w-full lg:max-w-[95vw]"
      // No footer Close bar — header X / maximize / open-in-new-tab are enough.
      showCloseButton={false}
      headerActions={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleOpenInNewTab}
          title={openInNewTabLabel}
          aria-label={openInNewTabLabel}
        >
          <ExternalLink className="h-4 w-4" />
        </Button>
      }
    >
      <div className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-none lg:rounded-2xl ring-1 ring-slate-200/80 dark:ring-slate-700/80">
        <iframe
          title={title}
          src={resolvedUrl}
          className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-950"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </Modal>
  );
}
