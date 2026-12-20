'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { resolveFieldById } from '@/gradian-ui/form-builder/form-elements/utils/field-resolver';
import { resolveRoleFieldLabel } from '@/gradian-ui/form-builder/form-elements/utils/role-field-display';
import type { FormSchema } from '@/gradian-ui/schema-manager/types/form-schema';
import {
  getDefaultLanguage,
  resolveDisplayLabel,
} from '@/gradian-ui/shared/utils/translation-utils';
import { useLanguageStore } from '@/stores/language.store';
import { useLookupDefinition } from '../hooks/useLookupDefinition';
import { parseLookupIdFromExternalNodeSourceUrl } from '../utils/parse-external-node-lookup-id.util';

type ExternalNodeLookupSourceLineProps = {
  schema: FormSchema;
  sourceUrl?: string | null;
  className?: string;
};

export function ExternalNodeLookupSourceLine({
  schema,
  sourceUrl,
  className,
}: ExternalNodeLookupSourceLineProps) {
  const lookupId = parseLookupIdFromExternalNodeSourceUrl(sourceUrl);
  const { data, isLoading, isError } = useLookupDefinition(lookupId);
  const language = useLanguageStore((s) => s.language);
  const defaultLang = getDefaultLanguage();

  const sourceUrlField =
    resolveFieldById(schema, 'external-node-source-url') ??
    schema.fields?.find((field) => field.name === 'sourceUrl');
  const fieldLabel = sourceUrlField
    ? resolveRoleFieldLabel(sourceUrlField, language ?? defaultLang, defaultLang)
    : 'Source URL';

  const rawSource = sourceUrl?.trim();
  if (!rawSource) return null;

  if (!lookupId) {
    return (
      <p className={className} dir="auto">
        {fieldLabel}: {rawSource}
      </p>
    );
  }

  const displayName =
    data?.name != null
      ? resolveDisplayLabel(data.name, language ?? defaultLang, defaultLang).trim()
      : '';

  return (
    <p className={className} dir="auto">
      {fieldLabel}:{' '}
      {isLoading ? (
        <Skeleton className="inline-block h-4 w-40 max-w-full align-middle bg-white/10" />
      ) : displayName ? (
        displayName
      ) : (
        <span className="opacity-80">{isError ? lookupId : lookupId}</span>
      )}
    </p>
  );
}
