'use client';

import React, { useMemo } from 'react';

import { DynamicInfoCard } from '@/gradian-ui/data-display/components/DynamicInfoCard';
import { useKeyValueDataLinkageFields } from '@/gradian-ui/data-display/components/useKeyValueDataLinkageFields';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import { getSectionTranslatedTitle } from '@/gradian-ui/schema-manager/utils/schema-utils';
import { getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';

export interface KeyValueDataBasicInfoSectionProps {
  schema: FormSchema;
  data: Record<string, unknown>;
  disableAnimation?: boolean;
  className?: string;
}

export function KeyValueDataBasicInfoSection({
  schema,
  data,
  disableAnimation,
  className,
}: KeyValueDataBasicInfoSectionProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const linkageFields = useKeyValueDataLinkageFields(data, schema);

  const section = useMemo(() => {
    const basic = schema.sections?.find((s) => s.id === 'basic-information');
    return {
      id: 'basic-information',
      title: basic
        ? getSectionTranslatedTitle(basic, language, defaultLang)
        : 'Basic Information',
      fieldIds: [] as string[],
    };
  }, [defaultLang, language, schema.sections]);

  if (!linkageFields?.length) return null;

  const displayFields = linkageFields.filter((f) => f.name !== '__sectionTitle');

  return (
    <DynamicInfoCard
      section={section}
      schema={schema}
      data={data}
      syntheticFields={displayFields}
      disableAnimation={disableAnimation}
      className={className}
    />
  );
}
