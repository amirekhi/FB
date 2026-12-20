import { KEY_VALUE_COMPOSITE_DELIMITER } from '@/gradian-ui/shared/constants/key-value-relations.constants';

export function encodeKeyValueCompositeFieldId(
  parentFieldId: string,
  instanceId: string,
  subRowKey: string,
): string {
  const parent = String(parentFieldId ?? '').trim();
  const instance = String(instanceId ?? '').trim();
  const subKey = String(subRowKey ?? '').trim();
  return `${parent}${KEY_VALUE_COMPOSITE_DELIMITER}${instance}${KEY_VALUE_COMPOSITE_DELIMITER}${subKey}`;
}

export function decodeKeyValueCompositeFieldId(fieldId: string): {
  parentFieldId: string;
  instanceId: string;
  subRowKey: string;
} | null {
  const raw = String(fieldId ?? '').trim();
  const idx = raw.indexOf(KEY_VALUE_COMPOSITE_DELIMITER);
  if (idx === -1) {
    return null;
  }
  const parentFieldId = raw.slice(0, idx);
  const rest = raw.slice(idx + KEY_VALUE_COMPOSITE_DELIMITER.length);
  const secondIdx = rest.indexOf(KEY_VALUE_COMPOSITE_DELIMITER);
  if (secondIdx === -1) {
    return null;
  }
  const instanceId = rest.slice(0, secondIdx);
  const subRowKey = rest.slice(secondIdx + KEY_VALUE_COMPOSITE_DELIMITER.length);
  if (!parentFieldId || !instanceId || !subRowKey) {
    return null;
  }
  return { parentFieldId, instanceId, subRowKey };
}

export function isKeyValueCompositeFieldId(fieldId: string | undefined | null): boolean {
  return decodeKeyValueCompositeFieldId(String(fieldId ?? '')) !== null;
}
