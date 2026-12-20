'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/gradian-ui/form-builder/form-elements/components/Textarea';
import { CopyContent } from '@/gradian-ui/form-builder/form-elements/components/CopyContent';
import { CodeViewer } from '@/gradian-ui/shared/components/CodeViewer';
import { MarkdownViewer } from '@/gradian-ui/data-display/markdown/components/MarkdownViewer';
import { toast } from '@/components/ui/sonner';
import { Loader2, Sparkles, Square } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import {
  useKeyValueAi,
  type KeyValueAiContextPayload,
} from '../hooks/useKeyValueAi';
import {
  extractYamlFromAiResponse,
  type ApplyKeyValueAiResultOptions,
  type KeyValueAiRow,
} from '../utils/key-value-ai-yaml.util';

export type KeyValueAiDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  context: KeyValueAiContextPayload;
  existingRows: KeyValueAiRow[];
  applyOptions?: ApplyKeyValueAiResultOptions;
  onApply: (rows: KeyValueAiRow[]) => void;
};

export function KeyValueAiDialog({
  isOpen,
  onClose,
  context,
  existingRows,
  applyOptions,
  onApply,
}: KeyValueAiDialogProps) {
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();
  const t = useCallback(
    (key: string) => getT(key, language, defaultLang),
    [language, defaultLang],
  );

  const [changeDescription, setChangeDescription] = useState('');
  const [showYamlSource, setShowYamlSource] = useState(false);

  const {
    responseText,
    isLoading,
    errorKey,
    errorMessage,
    generate,
    stopGeneration,
    clearResponse,
    clearError,
    applyToRows,
  } = useKeyValueAi();

  const errorText = errorKey ? t(errorKey) : errorMessage;
  const extractedYaml = useMemo(
    () => (responseText ? extractYamlFromAiResponse(responseText) : ''),
    [responseText],
  );

  useEffect(() => {
    if (isOpen) {
      setChangeDescription('');
      setShowYamlSource(false);
      clearResponse();
      clearError();
    }
  }, [isOpen, clearResponse, clearError]);

  const handleGenerate = useCallback(() => {
    void generate(changeDescription, context);
  }, [changeDescription, context, generate]);

  const handleApply = useCallback(() => {
    const result = applyToRows(existingRows, applyOptions);
    if (!result.ok) {
      toast.error(t(TRANSLATION_KEYS.KEY_VALUE_AI_TOAST_INVALID_TITLE), {
        description: t(result.errorKey),
      });
      return;
    }
    onApply(result.rows);
    toast.success(t(TRANSLATION_KEYS.KEY_VALUE_AI_TOAST_APPLIED));
    onClose();
  }, [applyOptions, applyToRows, existingRows, onApply, onClose, t]);

  const handleCancel = () => {
    stopGeneration();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleCancel()}>
      <DialogContent
        elevated
        elevatedStack={4}
        className="flex max-h-[90vh] w-[90vw] max-w-3xl flex-col overflow-hidden bg-slate-200 p-2 dark:bg-slate-800 sm:max-w-4xl"
      >
        <DialogHeader className="shrink-0 p-2">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            {t(TRANSLATION_KEYS.KEY_VALUE_AI_TITLE)}
          </DialogTitle>
          <DialogDescription>{t(TRANSLATION_KEYS.KEY_VALUE_AI_DESCRIPTION)}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto px-4 pb-4 sm:px-6">
          <div className="w-full">
            <Textarea
              config={{
                name: 'key-value-ai-description',
                label: t(TRANSLATION_KEYS.KEY_VALUE_AI_LABEL_PROMPT),
                placeholder: t(TRANSLATION_KEYS.KEY_VALUE_AI_PLACEHOLDER_PROMPT),
              }}
              value={changeDescription}
              onChange={(value) => {
                setChangeDescription(value);
                clearResponse();
                clearError();
              }}
              rows={4}
              resize="none"
            />
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={handleGenerate}
              disabled={!changeDescription.trim() || isLoading}
              className="w-full sm:flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  {t(TRANSLATION_KEYS.KEY_VALUE_AI_GENERATING)}
                </>
              ) : (
                <>
                  <Sparkles className="me-2 h-4 w-4" />
                  {t(TRANSLATION_KEYS.KEY_VALUE_AI_BUTTON_GENERATE)}
                </>
              )}
            </Button>
            {isLoading && (
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={stopGeneration}>
                <Square className="me-2 h-4 w-4" />
                {t(TRANSLATION_KEYS.AI_BUILDER_STOP)}
              </Button>
            )}
          </div>

          {errorText && (
            <div className="w-full rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
              <p className="text-xs text-red-600 dark:text-red-400">{errorText}</p>
            </div>
          )}

          {responseText && (
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                  {t(TRANSLATION_KEYS.KEY_VALUE_AI_LABEL_PREVIEW)}
                </label>
                <div className="flex items-center gap-2">
                  {extractedYaml ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setShowYamlSource((prev) => !prev)}
                    >
                      {showYamlSource
                        ? t(TRANSLATION_KEYS.KEY_VALUE_AI_HIDE_YAML)
                        : t(TRANSLATION_KEYS.KEY_VALUE_AI_SHOW_YAML)}
                    </Button>
                  ) : null}
                  <CopyContent content={responseText} />
                </div>
              </div>

              <div className="max-h-[40vh] overflow-auto rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950">
                <MarkdownViewer
                  content={responseText}
                  showToggle={false}
                  defaultViewMode="preview"
                  isEditable={false}
                  enablePrint={false}
                  showEndLine={false}
                />
              </div>

              {showYamlSource && extractedYaml ? (
                <CodeViewer
                  code={extractedYaml}
                  programmingLanguage="yaml"
                  title={t(TRANSLATION_KEYS.KEY_VALUE_AI_YAML_SOURCE)}
                  className="w-full"
                  initialLineNumbers={10}
                />
              ) : null}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-slate-300/60 p-3 dark:border-slate-700/60 sm:justify-end">
          <Button type="button" variant="outline" onClick={handleCancel}>
            {t(TRANSLATION_KEYS.BUTTON_CANCEL)}
          </Button>
          <Button type="button" onClick={handleApply} disabled={!responseText.trim() || isLoading}>
            {t(TRANSLATION_KEYS.KEY_VALUE_AI_BUTTON_APPLY)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

KeyValueAiDialog.displayName = 'KeyValueAiDialog';
