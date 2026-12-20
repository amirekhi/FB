'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueInput, Switch } from '@/gradian-ui/form-builder/form-elements';
import { getT, getDefaultLanguage } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import { Shield } from 'lucide-react';
import type { FormSchema } from '../types/form-schema';
import {
  SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
  SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
} from '../constants/schema-security.constants';

const EMPTY_SCHEMA_ACCESS_MAPPINGS: NonNullable<FormSchema['schemaAccessMappings']> = [];

interface SecurityTabProps {
  schema: FormSchema;
  onUpdate: (updates: Partial<FormSchema>) => void;
  readonly?: boolean;
}

export function SecurityTab({ schema, onUpdate, readonly = false }: SecurityTabProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const title = getT(TRANSLATION_KEYS.SCHEMA_TAB_SECURITY, language, defaultLang);
  const description = getT(TRANSLATION_KEYS.SCHEMA_SECURITY_DESC, language, defaultLang);
  const fieldLabel = getT(TRANSLATION_KEYS.SCHEMA_SECURITY_MAPPINGS_LABEL, language, defaultLang);
  const labelVisibleToAllUsers = getT(
    TRANSLATION_KEYS.SCHEMA_LABEL_VISIBLE_TO_ALL_USERS,
    language,
    defaultLang,
  );
  const descVisibleToAllUsers = getT(
    TRANSLATION_KEYS.SCHEMA_DESC_VISIBLE_TO_ALL_USERS,
    language,
    defaultLang,
  );

  const mappingsValue = schema.schemaAccessMappings ?? EMPTY_SCHEMA_ACCESS_MAPPINGS;

  const keyValueConfig = useMemo(
    () => ({
      name: 'schemaAccessMappings',
      label: fieldLabel,
      component: 'key-value-input' as const,
      referenceEntityId: SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
      targetSchema: SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
      validation: {
        isRepeating: true,
        defaultViewMode: 'data-entry' as const,
        allowReorder: true,
        enableChangeMode: false,
        referenceEntityId: SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID,
        targetSchema: SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA,
      },
    }),
    [fieldLabel],
  );

  return (
    <Card className="border-slate-200 shadow-sm dark:border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-800 dark:text-slate-100">
          <Shield className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
          {title}
        </CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <Switch
          config={{
            name: 'visible-to-all-users',
            label: labelVisibleToAllUsers || 'Visible to All Users',
            description:
              descVisibleToAllUsers ||
              'When enabled, users can see all records but only edit/delete ones they created.',
          }}
          value={schema.visibleToAllUsers !== false}
          onChange={(checked: boolean) => {
            if (readonly) return;
            onUpdate({ visibleToAllUsers: checked });
          }}
          disabled={readonly}
        />
        <KeyValueInput
          config={keyValueConfig}
          value={mappingsValue}
          onChange={(nextValue) => {
            if (readonly) return;
            onUpdate({
              schemaAccessMappings: Array.isArray(nextValue) ? nextValue : [],
            });
          }}
          referenceEntityId={SCHEMA_ACCESS_ROLE_MAPPING_CHECKLIST_GROUP_ID}
          targetSchema={SCHEMA_ACCESS_ROLE_MAPPING_TARGET_SCHEMA}
          isRepeating
          allowReorder
          disabled={readonly}
          readOnly={readonly}
        />
      </CardContent>
    </Card>
  );
}
