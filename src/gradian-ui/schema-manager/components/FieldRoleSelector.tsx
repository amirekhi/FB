'use client';

import { useMemo } from 'react';
import { Label, Select } from '@/gradian-ui/form-builder/form-elements';
import type { FormField, FormSchema } from '../types/form-schema';
import {
  ENTITY_CODE_FIELD_ROLE,
  getSelectableRolesForField,
  isEntityCodeFieldName,
} from '../utils/builder-utils';
import { getDefaultLanguage, getT } from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { TRANSLATION_KEYS } from '@/gradian-ui/shared/translations';
import type { SortType } from '@/gradian-ui/shared/utils/sort-utils';
import { cn } from '@/gradian-ui/shared/utils';

export interface FieldRoleSelectorSchemaContext {
  allowDataEntityCode?: boolean;
  fields?: FormField[];
}

export interface FieldRoleSelectorProps {
  /** Current field role (undefined = none). */
  value?: FormField['role'];
  onChange: (role: FormField['role'] | undefined) => void;
  /** Field being edited (id + name drive entityCode rules). */
  field: Pick<FormField, 'id' | 'name'>;
  /** Schema context for filtering selectable roles (entityCode / code exclusivity). */
  schemaContext?: FieldRoleSelectorSchemaContext;
  /** Shorthand when only `allowDataEntityCode` is needed; merged with `schemaContext`. */
  allowDataEntityCode?: boolean;
  /** All schema fields; used with `allowDataEntityCode` when `schemaContext` is omitted. */
  allSchemaFields?: FormField[];
  disabled?: boolean;
  /** Override label; defaults to translated FIELD_LABEL_ROLE. */
  label?: string;
  /** Override "None" option label. */
  noneOptionLabel?: string;
  sortType?: SortType;
  className?: string;
  /** When true, render only the Select (no Label wrapper). */
  hideLabel?: boolean;
  /** Enable type-to-filter in the dropdown (Select enableSearch). Default: true. */
  enableSearch?: boolean;
  config?: { name?: string; label?: string };
}

export function FieldRoleSelector({
  value,
  onChange,
  field,
  schemaContext,
  allowDataEntityCode,
  allSchemaFields,
  disabled = false,
  label: labelOverride,
  noneOptionLabel,
  sortType = 'ASC',
  className,
  hideLabel = false,
  enableSearch = true,
  config,
}: FieldRoleSelectorProps) {
  const language = useLanguageStore((s) => s.language) || getDefaultLanguage();
  const defaultLang = getDefaultLanguage();
  const labelRole =
    labelOverride ?? config?.label ?? getT(TRANSLATION_KEYS.FIELD_LABEL_ROLE, language, defaultLang);
  const optionNone =
    noneOptionLabel ?? getT(TRANSLATION_KEYS.LABEL_NONE, language, defaultLang);

  const resolvedContext = useMemo((): Pick<FormSchema, 'allowDataEntityCode' | 'fields'> => {
    if (schemaContext) {
      return {
        allowDataEntityCode: schemaContext.allowDataEntityCode ?? allowDataEntityCode,
        fields: schemaContext.fields ?? allSchemaFields ?? [],
      };
    }
    return {
      allowDataEntityCode,
      fields: allSchemaFields ?? [],
    };
  }, [schemaContext, allowDataEntityCode, allSchemaFields]);

  const selectableRoles = useMemo(
    () => getSelectableRolesForField(field, resolvedContext),
    [field, resolvedContext],
  );

  const isEntityCodeField = isEntityCodeFieldName(field.name);
  const selectValue = isEntityCodeField ? ENTITY_CODE_FIELD_ROLE : (value || '');
  const selectDisabled = disabled || isEntityCodeField;

  const select = (
    <Select
      value={selectValue}
      onValueChange={(next) => {
        if (isEntityCodeField) return;
        onChange(next ? (next as FormField['role']) : undefined);
      }}
      disabled={selectDisabled}
      options={[
        ...(isEntityCodeField ? [] : [{ value: '', label: optionNone }]),
        ...selectableRoles.map((role) => ({ value: role.value, label: role.label })),
      ]}
      sortType={sortType}
      enableSearch={enableSearch}
      allowClear
    />
  );

  if (hideLabel) {
    return <div className={cn(className)}>{select}</div>;
  }

  return (
    <div className={cn(className)}>
      <Label className="text-xs font-medium text-slate-700 mb-1.5 block dark:text-slate-300">
        {labelRole}
      </Label>
      {select}
    </div>
  );
}
