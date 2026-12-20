import type { LookupParameterItem } from './lookup-context-query-params.util';

export function getRequiredLookupParameterNames(
  lookupParameters: LookupParameterItem[] | undefined,
): string[] {
  if (!lookupParameters?.length) return [];
  return lookupParameters
    .filter((param) => param.values?.isRequired === true && param.values?.name?.trim())
    .map((param) => param.values!.name!.trim());
}

export function findMissingRequiredLookupParams(
  lookupParameters: LookupParameterItem[] | undefined,
  body: Record<string, unknown>,
): string[] {
  const required = getRequiredLookupParameterNames(lookupParameters);
  return required.filter((name) => isBlankLookupParamValue(body[name]));
}

function isBlankLookupParamValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return String(value).trim() === '';
}
