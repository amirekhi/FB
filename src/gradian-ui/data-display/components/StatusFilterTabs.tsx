'use client';

import {
  FormTabs,
  FormTabsList,
  FormTabsTrigger,
} from '@/gradian-ui/form-builder/form-elements/components/Tabs';
import {
  getT,
  resolveDisplayLabel,
  getDefaultLanguage,
  isRTL,
} from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';
import type { NormalizedOption } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { STATUS_TAB_ALL } from '../utils/status-filter-tabs.util';

export function StatusFilterTabs({
  options,
  value,
  onChange,
}: {
  options: NormalizedOption[];
  value: string;
  onChange: (statusId: string, option?: NormalizedOption) => void;
}) {
  const language = useLanguageStore((s) => s.language) ?? getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const rtl = isRTL(language);
  const allLabel = getT(TRANSLATION_KEYS.LABEL_ALL_STATUS, language, defaultLang);
  const active = value || STATUS_TAB_ALL;

  if (options.length === 0) return null;

  const triggerClassName =
    'h-6 rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-none';

  return (
    <FormTabs
      value={active}
      onValueChange={(next) => {
        const option = options.find((item) => String(item.id) === next);
        onChange(next, option);
      }}
      dir={rtl ? 'rtl' : 'ltr'}
      className="w-full min-w-0 max-w-full"
    >
      <FormTabsList
        showScrollBar
        scrollAreaClassName="[&_[data-radix-scroll-area-viewport]]:!pb-1"
        className="mb-0 inline-flex h-7 min-h-7 w-max max-w-none items-center gap-0 rounded-full border-0 bg-slate-100 p-0.5 shadow-none dark:bg-slate-800 md:gap-0 [&>*]:shrink-0"
      >
        <FormTabsTrigger value={STATUS_TAB_ALL} className={triggerClassName}>
          {allLabel}
        </FormTabsTrigger>
        {options.map((option) => {
          const label =
            resolveDisplayLabel(option.label, language, defaultLang) ||
            String(option.id);
          return (
            <FormTabsTrigger
              key={String(option.id)}
              value={String(option.id)}
              className={triggerClassName}
            >
              {label}
            </FormTabsTrigger>
          );
        })}
      </FormTabsList>
    </FormTabs>
  );
}
