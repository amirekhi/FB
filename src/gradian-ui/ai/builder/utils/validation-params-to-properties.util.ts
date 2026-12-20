import type { KeyValueInputItem } from '@/gradian-ui/form-builder/form-elements/components/KeyValueInput';
import type { Property } from '@/domains/business-rule-engine/types';

function mapComponentTypeToPropertyType(
  componentType?: string,
): Property['type'] {
  switch (componentType) {
    case 'switch':
    case 'checkbox':
      return 'boolean';
    case 'number':
      return 'number';
    case 'date':
    case 'datetime':
      return 'date';
    default:
      return 'string';
  }
}

export function validationParamsToProperties(rows: KeyValueInputItem[] | undefined): Property[] {
  if (!Array.isArray(rows)) return [];

  return rows
    .filter((row) => row.enabled !== false && String(row.key ?? '').trim())
    .map((row) => {
      const key = String(row.key).trim();
      const label =
        typeof row.label === 'string'
          ? row.label
          : Array.isArray(row.label)
            ? Object.values(row.label[0] ?? {}).join(' ')
            : key;
      return {
        id: `ai-param.${key}`,
        name: key,
        schemaName: 'AiResult',
        schemaId: 'ai-agent-result',
        type: mapComponentTypeToPropertyType(row.componentType),
        description: label || key,
        path: key,
        fieldId: key,
      };
    });
}
