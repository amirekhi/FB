'use client';

// MarkdownInput — form control backed by MarkdownViewer.
// Editable: editor + optional preview toggle. Locked/view: rendered markdown viewer only.

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { TextareaProps, FormElementRef } from '../types';
import { cn, validateField } from '../../../shared/utils';
import {
  getLabelClasses,
  inputErrorBorderClasses,
  textareaBaseClasses,
} from '../utils/field-styles';
import { CopyContent } from './CopyContent';
import { VoiceInputDialog } from '@/gradian-ui/communication/voice/components/VoiceInputDialog';
import { Mic } from 'lucide-react';
import { MarkdownViewer } from '@/gradian-ui/data-display/markdown/components/MarkdownViewer';
import type { MarkdownViewMode } from '@/gradian-ui/data-display/markdown/types';
import { Button } from '@/components/ui/button';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';

function toMarkdownString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export const MarkdownInput = forwardRef<FormElementRef, TextareaProps>(
  (
    {
      config,
      value = '',
      onChange,
      onBlur,
      onFocus,
      error,
      disabled = false,
      required = false,
      className,
      canCopy = false,
      aiAgentId,
      enableVoiceInput = false,
      readOnly = false,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const wasEditableRef = useRef(false);
    const isLocked = Boolean(disabled || readOnly);
    const isEditable = !isLocked;
    const [isVoiceDialogOpen, setIsVoiceDialogOpen] = useState(false);
    // Form edit + field access → open Crepe. Locked/view → rendered preview only.
    const [viewMode, setViewMode] = useState<MarkdownViewMode>(
      isEditable ? 'editor' : 'preview',
    );
    const [editorMountKey, setEditorMountKey] = useState(0);
    const language = useLanguageStore((s) => s.language);
    const defaultLang = getDefaultLanguage();
    const voiceInputTitle = getT(TRANSLATION_KEYS.CHAT_VOICE_INPUT, language, defaultLang);

    const markdownValue = useMemo(() => toMarkdownString(value), [value]);

    // Locked → preview. Newly unlocked (edit form + field access) → editor by default.
    useEffect(() => {
      if (!isEditable) {
        setViewMode('preview');
        wasEditableRef.current = false;
        return;
      }
      if (!wasEditableRef.current) {
        wasEditableRef.current = true;
        setViewMode('editor');
        setEditorMountKey((key) => key + 1);
      }
    }, [isEditable]);

    useImperativeHandle(ref, () => ({
      focus: () => containerRef.current?.focus(),
      blur: () => {
        containerRef.current?.blur();
        onBlur?.();
      },
      validate: () => {
        if (!config.validation) return true;
        const result = validateField(markdownValue, config.validation);
        return result.isValid;
      },
      reset: () => onChange?.(''),
      getValue: () => markdownValue,
      setValue: (newValue) => onChange?.(toMarkdownString(newValue)),
    }));

    const handleMarkdownChange = useCallback(
      (content: string, options?: { immediate?: boolean }) => {
        onChange?.(content);
        // Live draft sync should not mark the field blurred; Save Changes / explicit blur can.
        if (options?.immediate) {
          onBlur?.();
        }
      },
      [onChange, onBlur]
    );

    const handleVoiceInputClick = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsVoiceDialogOpen(true);
    };

    const handleViewModeChange = useCallback(
      (mode: MarkdownViewMode) => {
        if (!isEditable) return;
        // Forms only support editor ↔ preview (no raw/diff/entities chrome).
        if (mode !== 'editor' && mode !== 'preview') return;
        if (mode === 'editor') {
          // Fresh Crepe mount avoids ScrollArea/sticky teardown races in form dialogs.
          setEditorMountKey((key) => key + 1);
        }
        setViewMode(mode);
      },
      [isEditable],
    );

    return (
      <div className={cn('w-full min-w-0', className)}>
        {(config.label || (canCopy && markdownValue) || (enableVoiceInput && isEditable)) && (
          <div className="flex items-center justify-between gap-2 mb-1">
            {config.label ? (
              <label
                htmlFor={config.name}
                dir="auto"
                className={getLabelClasses({ error: Boolean(error), required })}
              >
                {config.label}
              </label>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-1 shrink-0">
              {enableVoiceInput && isEditable && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 rounded-xl"
                  onClick={handleVoiceInputClick}
                  title={voiceInputTitle}
                >
                  <Mic className="h-3.5 w-3.5" />
                </Button>
              )}
              {canCopy && markdownValue ? <CopyContent content={markdownValue} /> : null}
            </div>
          </div>
        )}

        <div
          ref={containerRef}
          id={config.name}
          tabIndex={-1}
          onFocus={onFocus}
          className={cn(
            'w-full min-w-0 overflow-visible',
            // Match textarea / input chrome when the field is editable.
            isEditable
              ? cn(
                  textareaBaseClasses,
                  'flex min-h-0 flex-col !h-auto px-0 py-0 shadow-none',
                  'focus-within:border-slate-400 dark:focus-within:border-white/20',
                )
              : 'border border-transparent bg-transparent dark:border-transparent',
            error && isEditable && inputErrorBorderClasses,
            isLocked && 'opacity-95',
          )}
        >
          <div
            className={cn(
              'min-w-0 overflow-visible',
              isEditable ? 'p-1.5' : 'px-0 py-1',
            )}
          >
            <MarkdownViewer
              content={markdownValue}
              isEditable={isEditable}
              // Form embed: hide Export / Save Changes; show editor↔preview when editable.
              embedded
              showToggle={isEditable}
              viewMode={isEditable ? viewMode : 'preview'}
              onViewModeChange={isEditable ? handleViewModeChange : undefined}
              defaultViewMode={isEditable ? 'editor' : 'preview'}
              editorRemountKey={editorMountKey}
              showEndLine={false}
              // Match Textarea: Professional Writing available when aiAgentId is set (factory default).
              enableChangeWithAi={isEditable && Boolean(aiAgentId)}
              proseSize="sm"
              onChange={isEditable ? handleMarkdownChange : undefined}
            />
          </div>
        </div>

        {error && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
        {config.validation?.maxLength != null && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 text-end">
            {markdownValue.length}/{config.validation.maxLength}
          </p>
        )}

        {enableVoiceInput && (
          <VoiceInputDialog
            isOpen={isVoiceDialogOpen}
            onOpenChange={setIsVoiceDialogOpen}
            onTranscript={(text) => {
              onChange?.(text);
            }}
            onApply={(text) => {
              onChange?.(text);
              setIsVoiceDialogOpen(false);
            }}
            autoStart={false}
          />
        )}
      </div>
    );
  }
);

MarkdownInput.displayName = 'MarkdownInput';
