'use client';

import { useEffect, useMemo, useState } from 'react';

import type { DynamicInfoCardSyntheticField } from '@/gradian-ui/data-display/components/DynamicInfoCard';
import { getSchemaWithClientCache } from '@/gradian-ui/schema-manager/utils/client-schema-cache';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getSchemaTranslatedSingularName,
} from '@/gradian-ui/schema-manager/utils/schema-utils';
import { getFieldLabel } from '@/gradian-ui/shared/utils/field-label';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { useLanguageStore } from '@/stores/language.store';

export function useKeyValueDataLinkageFields(
  data: Record<string, unknown> | null | undefined,
  schema: FormSchema,
): DynamicInfoCardSyntheticField[] | undefined {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const parentSchemaId = String(data?.parentSchemaId ?? '').trim();
  const parentFieldId = String(data?.parentFieldId ?? '').trim();
  const [parentSchema, setParentSchema] = useState<FormSchema | null>(null);

  useEffect(() => {
    if (!parentSchemaId) {
      setParentSchema(null);
      return;
    }
    let cancelled = false;
    void getSchemaWithClientCache(parentSchemaId)
      .then((loaded) => {
        if (!cancelled) setParentSchema(loaded);
      })
      .catch(() => {
        if (!cancelled) setParentSchema(null);
      });
    return () => {
      cancelled = true;
    };
  }, [parentSchemaId]);

  return useMemo(() => {
    if (!data) return undefined;

    const basicSection = schema.sections?.find((s) => s.id === 'basic-information');
    void basicSection;

    const parentSchemaLabel = getT(
      TRANSLATION_KEYS.DETAIL_KEY_VALUE_DATA_PARENT_SCHEMA,
      language,
      defaultLang,
    );
    const parentFieldLabel = getT(
      TRANSLATION_KEYS.DETAIL_KEY_VALUE_DATA_PARENT_FIELD,
      language,
      defaultLang,
    );
    const instanceLabel = getT(
      TRANSLATION_KEYS.DETAIL_KEY_VALUE_DATA_ROW_INSTANCE,
      language,
      defaultLang,
    );
    const checklistGroupLabel = getT(
      TRANSLATION_KEYS.DETAIL_KEY_VALUE_DATA_CHECKLIST_GROUP,
      language,
      defaultLang,
    );

    const parentSchemaDisplay = parentSchemaId
      ? getSchemaTranslatedSingularName(
          parentSchema ?? ({ id: parentSchemaId } as FormSchema),
          language,
          parentSchema?.singular_name ?? parentSchemaId,
        )
      : '—';

    const parentFieldDisplay = parentFieldId
      ? getFieldLabel(parentSchema, parentFieldId, language, defaultLang)
      : '—';

    return [
      {
        id: 'kv-parent-schema-id',
        name: 'parentSchemaId',
        label: parentSchemaLabel,
        component: 'text',
        value: parentSchemaDisplay,
      },
      {
        id: 'kv-parent-field-id',
        name: 'parentFieldId',
        label: parentFieldLabel,
        component: 'text',
        value: parentFieldDisplay,
      },
      {
        id: 'kv-instance-id',
        name: 'instanceId',
        label: instanceLabel,
        component: 'text',
        value: data.instanceId ?? '—',
      },
      {
        id: 'kv-checklist-group-id',
        name: 'checklistGroupId',
        label: checklistGroupLabel,
        component: 'text',
        value: data.checklistGroupId ?? '—',
      },
    ];
  }, [data, defaultLang, language, parentFieldId, parentSchema, parentSchemaId]);
}
