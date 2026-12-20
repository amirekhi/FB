'use client';
// Copy Content Component
// Button with copy functionality and micro animation

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { cn } from '../../../shared/utils';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

interface CopyContentProps {
  content: string | number;
  className?: string;
  disabled?: boolean;
  /** Soft translucent hover for dark surfaces (detail hero, slate trays). */
  tone?: 'default' | 'onDark';
  /**
   * `minimal` — quieter slate icon for dense table/title cells.
   * `default` — existing violet-hover circle control.
   */
  variant?: 'default' | 'minimal';
  /** Lucide icon box size (default 16px; minimal defaults to 12px). */
  iconClassName?: string;
}

export const CopyContent: React.FC<CopyContentProps> = ({
  content,
  className,
  disabled = false,
  tone = 'default',
  variant = 'default',
  iconClassName,
}) => {
  const isMinimal = variant === 'minimal';
  const resolvedIconClassName = iconClassName ?? (isMinimal ? 'h-3 w-3' : 'h-4 w-4');
  const [copied, setCopied] = useState(false);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const labelCopy = getT(TRANSLATION_KEYS.ACTION_COPY_TO_CLIPBOARD, language ?? undefined, defaultLang);
  const labelCopied = getT(TRANSLATION_KEYS.MESSAGE_COPIED, language ?? undefined, defaultLang);
  const toastCopied = getT(TRANSLATION_KEYS.MESSAGE_COPIED_TO_CLIPBOARD, language ?? undefined, defaultLang);
  const toastFailed = getT(TRANSLATION_KEYS.MESSAGE_FAILED_TO_COPY, language ?? undefined, defaultLang);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const textToCopy = String(content);

      // Prefer modern clipboard API when available and in a secure context.
      // Note: navigator.clipboard only works on HTTPS or localhost. For HTTP + IP
      // (e.g. http://172.24.0.109:3000), we fall back to a classic execCommand-based copy.
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        // Fallback for non-secure contexts / older browsers
        const textArea = document.createElement('textarea');
        textArea.value = textToCopy;

        // Avoid scrolling to bottom
        textArea.style.position = 'fixed';
        textArea.style.top = '0';
        textArea.style.left = '0';
        textArea.style.width = '1px';
        textArea.style.height = '1px';
        textArea.style.padding = '0';
        textArea.style.border = 'none';
        textArea.style.outline = 'none';
        textArea.style.boxShadow = 'none';
        textArea.style.background = 'transparent';

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);

        if (!successful) {
          throw new Error('Fallback copy command was unsuccessful');
        }
      }

      setCopied(true);
      toast.success(toastCopied, { engine: 'sileo' });

      // Reset the check icon after 2 seconds
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (err) {
      toast.error(toastFailed, { engine: 'sileo' });
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleCopy}
      disabled={disabled}
      className={cn(
        // no-print: HTML PDF export strips these (print:hidden alone is media-only / easy to miss).
        'no-print relative shrink-0 rounded-full p-0 transition-all duration-200 focus:ring-0 focus-visible:ring-0 print:hidden',
        isMinimal
          ? 'h-5 w-5 min-h-5 min-w-5'
          : 'h-6 w-6 min-h-6 min-w-6',
        tone === 'onDark'
          ? // Beat ghost button light-mode hover:bg-slate-100 on dark hero surfaces.
            'bg-transparent text-violet-100/80 hover:bg-white/15 hover:text-white dark:hover:bg-white/15 dark:hover:text-white'
          : isMinimal
            ? 'bg-transparent text-slate-400 opacity-80 hover:bg-transparent hover:text-slate-600 hover:opacity-100 dark:text-slate-500 dark:hover:bg-transparent dark:hover:text-slate-300'
            : 'hover:bg-violet-100 hover:text-violet-600 dark:hover:bg-slate-800 dark:hover:text-cyan-300',
        copied &&
          (tone === 'onDark'
            ? 'text-green-400 hover:bg-white/15 hover:text-green-300'
            : 'text-green-600 opacity-100 hover:text-green-600 dark:text-green-400 dark:hover:text-green-400'),
        className
      )}
      title={copied ? labelCopied : labelCopy}
      aria-label={labelCopy}
    >
      <div className={cn('relative', resolvedIconClassName)}>
        <Copy
          className={cn(
            'absolute inset-0 transition-all duration-200',
            resolvedIconClassName,
            copied ? 'opacity-0 scale-0' : 'opacity-100 scale-100',
          )}
          strokeWidth={isMinimal ? 1.75 : 2}
        />
        <Check
          className={cn(
            'absolute inset-0 transition-all duration-200 text-green-600',
            resolvedIconClassName,
            copied ? 'opacity-100 scale-100' : 'opacity-0 scale-0',
          )}
          strokeWidth={isMinimal ? 1.75 : 2}
        />
      </div>
    </Button>
  );
};

