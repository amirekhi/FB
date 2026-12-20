/**
 * TranslationDialog – separate component for editing per-language values.
 * Used by TextInput and Textarea when allowTranslation is true.
 * Grid: Language (from tenant `availableLanguages`, else SUPPORTED_LOCALES) | Value.
 */

'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  getSupportedLocaleByCode,
  type SupportedLocale,
} from '@/gradian-ui/shared/utils/language-availables';
import {
  getDefaultLanguage,
  translationArrayToRecord,
  recordToTranslationArray,
  isTranslationArray,
  getT,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { useTenantSupportedLocales } from '@/gradian-ui/shared/hooks/use-tenant-supported-locales';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Languages, Sparkles, Loader2, CheckSquare, Square } from 'lucide-react';
import 'flag-icons/css/flag-icons.min.css';
import { baseInputClasses } from '../utils/field-styles';
import { cn } from '@/gradian-ui/shared/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { MarkdownEntityExtractSkeleton } from '@/gradian-ui/data-display/markdown/components/MarkdownEntityExtractSkeleton';

export type TranslationValue = string | Array<Record<string, string>>;

export interface TranslationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: TranslationValue;
  onChange?: (value: Array<Record<string, string>>) => void;
  isTextarea?: boolean;
  title?: string;
  defaultLanguage?: string;
  /** When true, show read-only grid and only a Close button (e.g. for table view). */
  viewMode?: boolean;
}

export function TranslationDialog({
  open,
  onOpenChange,
  value,
  onChange,
  isTextarea = false,
  title,
  defaultLanguage,
  viewMode = false,
}: TranslationDialogProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = defaultLanguage ?? getDefaultLanguage();
  const tenantLocales = useTenantSupportedLocales();

  /** Tenant locales plus any codes already present on the value (so existing translations are not dropped). */
  const dialogLocales = useMemo((): SupportedLocale[] => {
    const byCode = new Map<string, SupportedLocale>();
    for (const locale of tenantLocales) {
      byCode.set(locale.code, locale);
    }
    if (typeof value !== 'string' && isTranslationArray(value)) {
      const flat = translationArrayToRecord(value);
      for (const code of Object.keys(flat)) {
        if (byCode.has(code)) continue;
        const locale = getSupportedLocaleByCode(code);
        if (locale) byCode.set(locale.code, locale);
      }
    }
    return Array.from(byCode.values());
  }, [tenantLocales, value]);

  const languageCodes = useMemo(
    () => dialogLocales.map(({ code }) => code),
    [dialogLocales],
  );

  const [record, setRecord] = useState<Record<string, string>>({});
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiBaseText, setAiBaseText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSelectedLanguageCodes, setAiSelectedLanguageCodes] = useState<Set<string>>(
    () => new Set(),
  );
  const aiFieldTranslatorAbortRef = useRef<AbortController | null>(null);
  const recordInitializedForOpenRef = useRef(false);

  useEffect(() => {
    setAiSelectedLanguageCodes(new Set(languageCodes));
  }, [languageCodes]);

  const initRecord = useCallback(() => {
    if (typeof value === 'string') {
      // Seed plain strings into the active UI language (not app defaultLang),
      // so English UI content is not stored under fa when DEFAULT_LANGUAGE=fa.
      const seedLang = language || defaultLang || 'en';
      const next: Record<string, string> = {};
      dialogLocales.forEach(({ code }) => {
        next[code] = code === seedLang && value.trim() ? value : '';
      });
      setRecord(next);
    } else if (isTranslationArray(value)) {
      const flat = translationArrayToRecord(value);
      const next: Record<string, string> = {};
      dialogLocales.forEach(({ code }) => {
        next[code] = flat[code] ?? '';
      });
      setRecord(next);
    } else {
      const next: Record<string, string> = {};
      dialogLocales.forEach(({ code }) => {
        next[code] = '';
      });
      setRecord(next);
    }
  }, [value, language, defaultLang, dialogLocales]);

  useEffect(() => {
    if (!open) {
      recordInitializedForOpenRef.current = false;
      return;
    }
    if (recordInitializedForOpenRef.current) return;
    recordInitializedForOpenRef.current = true;
    initRecord();
  }, [open, initRecord]);

  /** Abort AI translation fetch when main dialog closes. */
  useEffect(() => {
    if (open) return;
    aiFieldTranslatorAbortRef.current?.abort();
    aiFieldTranslatorAbortRef.current = null;
    setAiLoading(false);
    setAiDialogOpen(false);
  }, [open]);

  const handleLangChange = (code: string, text: string) => {
    setRecord((prev) => ({ ...prev, [code]: text }));
  };

  /** Prefer default language, then first non-empty value in dialog locales. */
  const getFirstNonEmptyTranslation = useCallback(
    (rec: Record<string, string>): string => {
      const orderedCodes = [
        defaultLang,
        ...dialogLocales.map(({ code }) => code).filter((code) => code !== defaultLang),
      ];
      for (const code of orderedCodes) {
        const trimmed = (rec[code] ?? '').trim();
        if (trimmed) return trimmed;
      }
      return '';
    },
    [defaultLang, dialogLocales],
  );

  const normalizeAiTranslations = useCallback(
    (input: unknown, allowedCodes?: Set<string>): Array<Record<string, string>> => {
      const normalized: Array<Record<string, string>> = [];

      const pushTranslation = (rawCode: string, text: unknown) => {
        if (typeof text !== 'string') return;
        const locale = getSupportedLocaleByCode(rawCode);
        if (!locale) return;
        if (allowedCodes && !allowedCodes.has(locale.code)) return;
        normalized.push({ [locale.code]: text });
      };

      const items = Array.isArray(input)
        ? input
        : input && typeof input === 'object'
          ? [input]
          : [];

      for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        for (const [code, text] of Object.entries(item as Record<string, unknown>)) {
          pushTranslation(code, text);
        }
      }

      return normalized;
    },
    [],
  );

  const aiAllLanguagesSelected =
    languageCodes.length > 0 &&
    languageCodes.every((code) => aiSelectedLanguageCodes.has(code));
  const aiNoLanguagesSelected = aiSelectedLanguageCodes.size === 0;

  const handleAiSelectAllLanguages = useCallback(() => {
    setAiSelectedLanguageCodes(new Set(languageCodes));
  }, [languageCodes]);

  const handleAiDeselectAllLanguages = useCallback(() => {
    setAiSelectedLanguageCodes(new Set());
  }, []);

  const handleAiToggleLanguage = useCallback((code: string, checked: boolean) => {
    setAiSelectedLanguageCodes((prev) => {
      const next = new Set(prev);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  }, []);

  const handleAiDialogOpenChange = useCallback((next: boolean) => {
    if (!next) {
      aiFieldTranslatorAbortRef.current?.abort();
      aiFieldTranslatorAbortRef.current = null;
      setAiLoading(false);
    }
    setAiDialogOpen(next);
  }, []);

  const stopFieldTranslator = useCallback(() => {
    aiFieldTranslatorAbortRef.current?.abort();
    aiFieldTranslatorAbortRef.current = null;
    setAiLoading(false);
  }, []);

  const runFieldTranslator = useCallback(async (
    sourceTextOverride?: string,
    languageCodesOverride?: Set<string>,
  ) => {
    const baseText = (sourceTextOverride ?? aiBaseText).trim();
    const targetLanguageCodes = languageCodesOverride ?? aiSelectedLanguageCodes;
    const errorBaseTextRequired = getT(TRANSLATION_KEYS.ERROR_BASE_TEXT_REQUIRED, language, defaultLang);
    const errorSelectLanguage = getT(
      TRANSLATION_KEYS.ERROR_SELECT_AT_LEAST_ONE_TARGET_LANGUAGE,
      language,
      defaultLang,
    );
    const errorRunFailed = getT(TRANSLATION_KEYS.ERROR_AI_TRANSLATION_RUN_FAILED, language, defaultLang);
    const errorFailed = getT(TRANSLATION_KEYS.ERROR_AI_TRANSLATION_FAILED, language, defaultLang);
    const errorInvalidFormat = getT(
      TRANSLATION_KEYS.ERROR_AI_TRANSLATION_INVALID_FORMAT,
      language,
      defaultLang,
    );

    if (!baseText) {
      setAiError(errorBaseTextRequired);
      return;
    }
    if (targetLanguageCodes.size === 0) {
      setAiError(errorSelectLanguage);
      return;
    }

    aiFieldTranslatorAbortRef.current?.abort();
    const controller = new AbortController();
    aiFieldTranslatorAbortRef.current = controller;

    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch('/api/ai/agents/ai-translator', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          sourceText: baseText,
          targetLanguageCodes: Array.from(targetLanguageCodes),
        }),
      });

      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.error || errorRunFailed);
      }

      const raw = payload?.data?.response ?? payload?.data ?? '';
      let parsed: unknown = raw;
      if (typeof raw === 'string') {
        const trimmed = raw.trim();
        parsed = trimmed ? JSON.parse(trimmed) : [];
      } else if (raw && typeof raw === 'object' && !Array.isArray(raw) && 'response' in raw) {
        const nested = (raw as { response?: unknown }).response;
        parsed = typeof nested === 'string' ? JSON.parse(nested) : nested;
      }

      const normalized = normalizeAiTranslations(parsed, targetLanguageCodes);

      if (!normalized.length) {
        throw new Error(errorInvalidFormat);
      }

      const updates = translationArrayToRecord(normalized);
      setRecord((prev) => {
        const next = { ...prev };
        for (const [code, text] of Object.entries(updates)) {
          if (!targetLanguageCodes.has(code)) continue;
          next[code] = text;
        }
        return next;
      });

      setAiDialogOpen(false);
    } catch (error) {
      if (
        (typeof error === 'object' &&
          error !== null &&
          'name' in error &&
          (error as { name: string }).name === 'AbortError')
      ) {
        return;
      }
      setAiError(error instanceof Error ? error.message : errorFailed);
    } finally {
      if (aiFieldTranslatorAbortRef.current === controller) {
        aiFieldTranslatorAbortRef.current = null;
        setAiLoading(false);
      }
    }
  }, [aiBaseText, aiSelectedLanguageCodes, normalizeAiTranslations, language, defaultLang]);

  const openAiFillDialog = useCallback(() => {
    const baseText = getFirstNonEmptyTranslation(record);
    const allLanguageCodes = new Set(languageCodes);
    setAiBaseText(baseText);
    setAiError(null);
    setAiSelectedLanguageCodes(allLanguageCodes);
    setAiDialogOpen(true);
    if (baseText) {
      void runFieldTranslator(baseText, allLanguageCodes);
    }
  }, [record, getFirstNonEmptyTranslation, runFieldTranslator, languageCodes]);

  const handleSave = useCallback(() => {
    if (!onChange) return;
    const arr = recordToTranslationArray(record);
    onChange(arr);
    onOpenChange(false);
  }, [record, onChange, onOpenChange]);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open || viewMode || !onChange) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== 'Enter') return;
      // Nested dialogs (e.g. AI fill) own their own shortcut.
      if (aiDialogOpen) return;
      e.preventDefault();
      e.stopPropagation();
      handleSave();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, viewMode, onChange, handleSave, aiDialogOpen]);

  const saveLabel = getT(TRANSLATION_KEYS.BUTTON_SAVE, language, defaultLang);
  const cancelLabel = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const closeLabel = getT(TRANSLATION_KEYS.BUTTON_CLOSE, language, defaultLang);
  const labelLanguage = getT(TRANSLATION_KEYS.LABEL_LANGUAGE, language, defaultLang);
  const labelValue = getT(TRANSLATION_KEYS.LABEL_VALUE, language, defaultLang);
  const titleTranslations = getT(TRANSLATION_KEYS.TITLE_TRANSLATIONS, language, defaultLang);
  const titleFillTranslationsWithAi = getT(
    TRANSLATION_KEYS.TITLE_FILL_TRANSLATIONS_WITH_AI,
    language,
    defaultLang,
  );
  const descriptionFillTranslationsWithAi = getT(
    TRANSLATION_KEYS.DESCRIPTION_FILL_TRANSLATIONS_WITH_AI,
    language,
    defaultLang,
  );
  const descriptionViewTranslations = getT(
    TRANSLATION_KEYS.DESCRIPTION_VIEW_TRANSLATIONS,
    language,
    defaultLang,
  );
  const descriptionEditTranslations = getT(
    TRANSLATION_KEYS.DESCRIPTION_EDIT_TRANSLATIONS,
    language,
    defaultLang,
  );
  const fillWithAiLabel = getT(TRANSLATION_KEYS.BUTTON_FILL_WITH_AI, language, defaultLang);
  const translateLabel = getT(TRANSLATION_KEYS.BUTTON_TRANSLATE, language, defaultLang);
  const stopTranslationLabel = getT(TRANSLATION_KEYS.ARIA_STOP_TRANSLATION, language, defaultLang);
  const enterBaseTextPlaceholder = getT(
    TRANSLATION_KEYS.PLACEHOLDER_ENTER_BASE_TEXT,
    language,
    defaultLang,
  );
  const targetLanguagesLabel = getT(TRANSLATION_KEYS.LABEL_TARGET_LANGUAGES, language, defaultLang);
  const selectAllLanguagesLabel = getT(
    TRANSLATION_KEYS.ARIA_SELECT_ALL_LANGUAGES,
    language,
    defaultLang,
  );
  const deselectAllLanguagesLabel = getT(
    TRANSLATION_KEYS.ARIA_DESELECT_ALL_LANGUAGES,
    language,
    defaultLang,
  );
  const generatingTranslationsLabel = getT(
    TRANSLATION_KEYS.ARIA_GENERATING_TRANSLATIONS,
    language,
    defaultLang,
  );

  const inputClasses = cn(
    baseInputClasses,
    isTextarea ? 'min-h-[100px] resize-y leading-relaxed' : 'min-h-11'
  );

  // In view mode only show languages that have a value
  const localesToShow = viewMode
    ? dialogLocales.filter(({ code }) => (record[code] ?? '').trim() !== '')
    : dialogLocales;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="flex max-h-[85vh] min-h-0 w-[calc(100vw-2rem)] max-w-full flex-col gap-0 overflow-hidden lg:max-h-[75vh] lg:max-w-2xl"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Languages className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-400" />
              <span>{title ?? titleTranslations}</span>
            </DialogTitle>
            <DialogDescription>
              {viewMode ? descriptionViewTranslations : descriptionEditTranslations}
            </DialogDescription>
          </DialogHeader>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 pe-1"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="grid gap-0" style={{ gridTemplateColumns: 'auto 1fr' }}>
              <div className="text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-400 px-1 pb-2 pt-1 border-b border-slate-200 dark:border-slate-700 text-center">{labelLanguage}</div>
              <div className="text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-400 px-1 pb-2 pt-1 border-b border-slate-200 dark:border-slate-700 text-center">{labelValue}</div>
              {localesToShow.map(({ code, label, flag }) => (
                <React.Fragment key={code}>
                  <label
                    className={cn(
                      'text-xs leading-relaxed text-slate-700 dark:text-slate-300 p-2 flex items-center gap-2 min-h-11',
                      viewMode && 'border-t border-slate-200 dark:border-slate-700'
                    )}
                  >
                    {flag ? (
                      <span
                        className={cn('fi', `fi-${flag.toLowerCase()}`, 'inline-block overflow-hidden rounded shrink-0')}
                        style={{ width: '1.25rem', height: '0.9375rem' }}
                        aria-hidden
                      />
                    ) : null}
                    {label}
                  </label>
                  {viewMode ? (
                    <div
                      className={cn(
                        'min-h-11 p-2.5 text-xs leading-relaxed text-slate-900 dark:text-slate-100 bg-transparent border-t border-slate-200 dark:border-slate-700',
                        isTextarea && 'min-h-[80px] whitespace-pre-wrap'
                      )}
                      dir="auto"
                    >
                      {(record[code] ?? '').trim()}
                    </div>
                  ) : isTextarea ? (
                    <div className="p-1.5">
                      <textarea
                        dir="auto"
                        className={inputClasses}
                        value={record[code] ?? ''}
                        onChange={(e) => handleLangChange(code, e.target.value)}
                        rows={3}
                      />
                    </div>
                  ) : (
                    <div className="p-1.5">
                      <input
                        type="text"
                        className={inputClasses}
                        value={record[code] ?? ''}
                        onChange={(e) => handleLangChange(code, e.target.value)}
                      />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
          <DialogFooter className="shrink-0 gap-2 border-t pt-4">
            {!viewMode && (
              <Button type="button" variant="outline" onClick={openAiFillDialog}>
                <Sparkles className="h-4 w-4 mr-2" />
                {fillWithAiLabel}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={handleCancel}>
              {viewMode ? closeLabel : cancelLabel}
            </Button>
            {!viewMode && (
              <Button type="button" onClick={handleSave}>
                {saveLabel}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aiDialogOpen} onOpenChange={handleAiDialogOpenChange}>
        <DialogContent
          className="flex max-h-[85vh] min-h-0 w-[calc(100vw-2rem)] max-w-full flex-col gap-0 overflow-hidden lg:max-h-[80vh] lg:max-w-2xl"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <DialogHeader className="shrink-0 space-y-0">
            <div className="flex flex-row items-center justify-between gap-3">
              <DialogTitle className="flex min-w-0 flex-1 items-center gap-2">
                <Sparkles className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-400" />
                <span>{titleFillTranslationsWithAi}</span>
              </DialogTitle>
              <div className="flex shrink-0 items-center gap-2 pe-2">
                <Button
                  type="button"
                  className="shrink-0"
                  onClick={() => void runFieldTranslator()}
                  disabled={aiLoading || !aiBaseText.trim() || aiNoLanguagesSelected}
                >
                  {aiLoading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  {translateLabel}
                </Button>
                {aiLoading ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0"
                    onClick={stopFieldTranslator}
                    tooltipText={stopTranslationLabel}
                    aria-label={stopTranslationLabel}
                  >
                    <Square
                      className="h-4 w-4 fill-slate-600 text-slate-600 dark:fill-slate-400 dark:text-slate-400"
                      aria-hidden
                    />
                  </Button>
                ) : null}
              </div>
            </div>
            <DialogDescription>
              {descriptionFillTranslationsWithAi}
            </DialogDescription>
          </DialogHeader>

          <div className="shrink-0 space-y-3 py-2 pe-1">
            {isTextarea ? (
              <textarea
                dir="auto"
                className={cn(
                  baseInputClasses,
                  'min-h-[120px] resize-y leading-relaxed',
                  aiLoading && 'cursor-not-allowed opacity-60',
                )}
                placeholder={enterBaseTextPlaceholder}
                value={aiBaseText}
                onChange={(e) => setAiBaseText(e.target.value)}
                disabled={aiLoading}
                rows={5}
              />
            ) : (
              <input
                type="text"
                dir="auto"
                className={cn(baseInputClasses, aiLoading && 'cursor-not-allowed opacity-60')}
                placeholder={enterBaseTextPlaceholder}
                value={aiBaseText}
                onChange={(e) => setAiBaseText(e.target.value)}
                disabled={aiLoading}
              />
            )}

            {aiError ? (
              <div className="text-sm text-red-600 dark:text-red-400">{aiError}</div>
            ) : null}

            <div
              className={cn(
                'rounded-lg border border-slate-200 dark:border-slate-700 p-3',
                aiLoading && 'pointer-events-none opacity-60',
              )}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {targetLanguagesLabel}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAiSelectAllLanguages();
                    }}
                    disabled={aiLoading || aiAllLanguagesSelected}
                    tooltipText={selectAllLanguagesLabel}
                    aria-label={selectAllLanguagesLabel}
                  >
                    <CheckSquare className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAiDeselectAllLanguages();
                    }}
                    disabled={aiLoading || aiNoLanguagesSelected}
                    tooltipText={deselectAllLanguagesLabel}
                    aria-label={deselectAllLanguagesLabel}
                  >
                    <Square className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-3">
                {dialogLocales.map(({ code, label, flag }) => {
                  const optionId = `ai-translation-lang-${code}`;
                  const isChecked = aiSelectedLanguageCodes.has(code);
                  return (
                    <Label
                      key={code}
                      htmlFor={optionId}
                      className={cn(
                        'flex min-w-0 cursor-pointer items-center gap-2 text-sm font-normal leading-normal!',
                        aiLoading && 'cursor-not-allowed opacity-50',
                      )}
                    >
                      <Checkbox
                        id={optionId}
                        checked={isChecked}
                        onCheckedChange={(checked) =>
                          handleAiToggleLanguage(code, checked === true)
                        }
                        disabled={aiLoading}
                        className="shrink-0"
                      />
                      {flag ? (
                        <span
                          className={cn(
                            'fi',
                            `fi-${flag.toLowerCase()}`,
                            'block shrink-0 overflow-hidden rounded-sm',
                          )}
                          style={{ width: '1.125rem', height: '0.84375rem' }}
                          aria-hidden
                        />
                      ) : null}
                      <span className="min-w-0 truncate">{label}</span>
                    </Label>
                  );
                })}
              </div>
            </div>
          </div>

          {aiLoading ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-2 pe-1 pt-0">
              <MarkdownEntityExtractSkeleton
                className="min-h-0 flex-1"
                variant="container"
                ariaLabel={generatingTranslationsLabel}
              />
            </div>
          ) : null}

          <DialogFooter className="shrink-0 gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => handleAiDialogOpenChange(false)}>
              {closeLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

TranslationDialog.displayName = 'TranslationDialog';
