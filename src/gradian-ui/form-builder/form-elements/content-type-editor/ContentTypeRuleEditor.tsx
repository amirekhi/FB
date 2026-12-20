'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch, ToggleGroup } from '@/gradian-ui/form-builder/form-elements';
import { findRule } from '@/gradian-ui/form-builder/utils/content-type-rule-renderer';
import type {
  ContentTypeEditorChromeContext,
  ContentTypeRequiredWhen,
  ContentTypeRule,
  ContentTypeRuleType,
  SchemaContentType,
} from '@/gradian-ui/schema-manager/types/form-schema';
import { getDefaultLanguage, getT, resolveFromTranslationsArray } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { cn } from '@/gradian-ui/shared/utils';

export interface ContentTypeRuleEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contentTypes: SchemaContentType[];
  activeContentTypeId: string | null;
  target: ContentTypeEditorChromeContext | null;
  onSave: (contentTypeId: string, rule: ContentTypeRule) => void;
  onReset: (contentTypeId: string, target: ContentTypeEditorChromeContext) => void;
}

const RULE_OPTIONS: { id: ContentTypeRuleType; label: string; icon: string; color: string }[] = [
  { id: 'editable', label: 'Editable', icon: 'Pencil', color: 'success' },
  { id: 'read-only', label: 'Read-only', icon: 'Lock', color: 'warning' },
  { id: 'hidden', label: 'Hidden', icon: 'EyeOff', color: 'muted' },
];

export function ContentTypeRuleEditor({
  open,
  onOpenChange,
  contentTypes,
  activeContentTypeId,
  target,
  onSave,
  onReset,
}: ContentTypeRuleEditorProps) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();

  const [selectedContentTypeId, setSelectedContentTypeId] = useState<string | null>(activeContentTypeId);

  useEffect(() => {
    if (!open) return;
    setSelectedContentTypeId(activeContentTypeId);
  }, [open, activeContentTypeId]);

  const activeCt = useMemo(
    () => contentTypes.find((c) => c.id === selectedContentTypeId) ?? null,
    [contentTypes, selectedContentTypeId],
  );

  const existing = useMemo(() => {
    if (!activeCt || !target) return undefined;
    return findRule(activeCt.rules, target.objectType, target.objectId);
  }, [activeCt, target]);

  const [ruleType, setRuleType] = useState<ContentTypeRuleType>('editable');
  const [requiredDefined, setRequiredDefined] = useState(false);
  const [requiredValue, setRequiredValue] = useState(false);
  const [requiredWhen, setRequiredWhen] = useState<ContentTypeRequiredWhen>('always');

  useEffect(() => {
    if (!open || !target) return;
    const rt = existing?.ruleType ?? 'editable';
    setRuleType(rt);
    if (rt !== 'editable') {
      setRequiredDefined(false);
      setRequiredValue(false);
      setRequiredWhen('always');
    } else if (existing && existing.required !== undefined) {
      setRequiredDefined(true);
      setRequiredValue(Boolean(existing.required));
      setRequiredWhen(existing.requiredWhen === 'sendOnly' ? 'sendOnly' : 'always');
    } else {
      setRequiredDefined(false);
      setRequiredValue(false);
      setRequiredWhen('always');
    }
  }, [open, target, existing]);

  useEffect(() => {
    if (ruleType === 'editable') return;
    setRequiredDefined(false);
    setRequiredValue(false);
    setRequiredWhen('always');
  }, [ruleType]);

  const title = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_DIALOG_TITLE, language, defaultLang);
  const lblRule = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_TYPE, language, defaultLang);
  const lblReq = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED, language, defaultLang);
  const lblInherit = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_INHERIT, language, defaultLang);
  const lblRequiredWhen = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_WHEN, language, defaultLang);
  const lblAll = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_ALL_TYPES, language, defaultLang);
  const btnDone = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_DONE, language, defaultLang);
  const btnClose = getT(TRANSLATION_KEYS.BUTTON_CANCEL, language, defaultLang);
  const btnResetDefaults = 'Reset to defaults';
  const ruleDialogAriaDesc = getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_DIALOG_ARIA_DESC, language, defaultLang);

  const ruleToggleOptions = RULE_OPTIONS.map((o) => ({
    id: o.id,
    label: o.label,
    icon: o.icon,
    color: o.color,
  }));

  const requiredWhenOptions = [
    {
      id: 'always',
      label: getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_WHEN_ALWAYS, language, defaultLang),
    },
    {
      id: 'sendOnly',
      label: getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_WHEN_SEND_ONLY, language, defaultLang),
    },
  ];

  const handleSave = () => {
    if (!selectedContentTypeId || !target) return;
    const rule: ContentTypeRule = {
      objectType: target.objectType,
      objectId: target.objectId,
      ruleType,
      ...(ruleType === 'editable' && requiredDefined
        ? {
            required: requiredValue,
            ...(requiredValue
              ? { requiredWhen: requiredWhen === 'sendOnly' ? 'sendOnly' : 'always' }
              : {}),
          }
        : {}),
    };
    onSave(selectedContentTypeId, rule);
    onOpenChange(false);
  };

  const handleReset = () => {
    if (!selectedContentTypeId || !target) return;
    onReset(selectedContentTypeId, target);
    onOpenChange(false);
  };

  if (!target) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
      <DialogContent className="max-w-4xl w-[min(100vw-2rem,56rem)] max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 px-6">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="block! space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <span className="block font-mono text-xs text-slate-500 dark:text-slate-400 break-all">
              {target.objectType} · {target.objectId}
            </span>
            <span className="block">{ruleDialogAriaDesc}</span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2 overflow-y-auto flex-1 min-h-0">
          <div>
            <Label className="text-sm mb-1 block">{lblAll}</Label>
            <ScrollArea
              className="h-32 rounded-md border border-slate-200 dark:border-slate-700 p-2"
              aria-label={lblAll}
            >
              <ul className="text-xs space-y-1">
                {contentTypes.map((ct) => {
                  const lab =
                    resolveFromTranslationsArray(ct.label, language, defaultLang) || ct.id;
                  const sel = ct.id === selectedContentTypeId;
                  return (
                    <li key={ct.id}>
                      <button
                        type="button"
                        className={cn(
                          'w-full text-start rounded px-2 py-1 hover:bg-violet-50 dark:hover:bg-violet-950/40',
                          sel && 'bg-violet-100 dark:bg-violet-900/50 font-medium',
                        )}
                        onClick={() => setSelectedContentTypeId(ct.id)}
                      >
                        {lab}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          </div>
          <ToggleGroup
            config={{ name: 'rule-type', label: lblRule }}
            value={ruleType ? [ruleType] : []}
            onChange={(v) => {
              const next = Array.isArray(v) ? v[0] : v;
              if (typeof next === 'string' && next.length > 0) {
                setRuleType(next as ContentTypeRuleType);
              }
            }}
            options={ruleToggleOptions}
            type="single"
            orientation="horizontal"
          />

          <div className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
            <div className="flex items-center justify-between gap-3">
              <Label className="text-sm">{lblReq}</Label>
              <Switch
                config={{ name: 'ct-req-override', label: '' }}
                checked={requiredDefined}
                disabled={ruleType !== 'editable'}
                onChange={(v) => setRequiredDefined(Boolean(v))}
              />
            </div>
            {ruleType !== 'editable' ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lblInherit}
              </p>
            ) : !requiredDefined ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{lblInherit}</p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-slate-700 dark:text-slate-300">
                    {requiredValue
                      ? getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_YES, language, defaultLang)
                      : getT(TRANSLATION_KEYS.SCHEMA_CONTENT_TYPE_RULE_REQUIRED_NO, language, defaultLang)}
                  </span>
                  <Switch
                    config={{ name: 'ct-req-val', label: '' }}
                    checked={requiredValue}
                    onChange={(v) => {
                      setRequiredValue(v);
                      if (!v) setRequiredWhen('always');
                    }}
                  />
                </div>
                {requiredValue ? (
                  <ToggleGroup
                    config={{ name: 'ct-req-when', label: lblRequiredWhen }}
                    value={[requiredWhen]}
                    onChange={(v) => {
                      const next = Array.isArray(v) ? v[0] : v;
                      if (next === 'sendOnly' || next === 'always') {
                        setRequiredWhen(next);
                      }
                    }}
                    options={requiredWhenOptions}
                    type="single"
                    orientation="horizontal"
                  />
                ) : null}
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {btnClose}
          </Button>
          <Button type="button" variant="outline" onClick={handleReset} disabled={!activeCt}>
            {btnResetDefaults}
          </Button>
          <Button type="button" onClick={handleSave} disabled={!activeCt}>
            {btnDone}
          </Button>
        </DialogFooter>
      </DialogContent>
      ) : null}
    </Dialog>
  );
}
