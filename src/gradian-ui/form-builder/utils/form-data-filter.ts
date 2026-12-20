// Utility to filter form data before submission
// Removes temporary IDs, hidden fields, and other unwanted data

import { FormSchema, FormData, FormField } from '@/gradian-ui/schema-manager/types/form-schema';
import { extractFirstId } from '@/gradian-ui/form-builder/form-elements/utils/option-normalizer';
import { AD_MODE } from '@/gradian-ui/shared/configs/env-config';
import { normalizeEntityScopeFlagsForSave } from '@/gradian-ui/shared/domain/utils/entity-scope-display.util';

/**
 * Hidden formula fields are omitted from the UI but still write into form state
 * (see HiddenFormulaFields) so calculated values like calculatedLeadTime persist.
 */
function isPersistedHiddenFormulaField(field: FormField | undefined): boolean {
  if (!field) return false;
  return (
    String(field.component ?? '').toLowerCase() === 'formula' &&
    typeof field.formula === 'string' &&
    field.formula.trim().length > 0
  );
}

function isStrippedHiddenOrInactiveField(field: FormField): boolean {
  if (isPersistedHiddenFormulaField(field)) return false;
  return Boolean(
    field.hidden ||
      field.inactive ||
      (field as any).layout?.hidden ||
      (AD_MODE && field.hideInAD),
  );
}

/**
 * Filters form data before submission to remove:
 * - Temporary `id` fields from repeating section items (unless it's the main entity ID)
 * - Hidden/inactive fields (except hidden formula fields, which must persist)
 * - Empty/undefined values (optional)
 * 
 * @param formData - The raw form data
 * @param schema - The form schema to determine which fields to keep
 * @param options - Filtering options
 * @returns Cleaned form data ready for API submission
 */
export function filterFormDataForSubmission(
  formData: FormData,
  schema: FormSchema,
  options: {
    removeEmptyValues?: boolean;
    keepEntityId?: boolean; // Keep the main entity ID (for edit mode)
    removeRepeatingItemIds?: boolean; // Remove IDs from repeating section items
  } = {}
): FormData {
  const {
    removeEmptyValues = false,
    keepEntityId = true,
    removeRepeatingItemIds = true,
  } = options;

  // Normalize so null/undefined from API never cause .length or .map on null
  const fields = Array.isArray(schema?.fields) ? schema.fields : [];
  const sections = Array.isArray(schema?.sections) ? schema.sections : [];

  // Get list of field names from schema
  const schemaFieldNames = new Set(fields.map(f => f.name));
  
  // Get list of hidden/inactive fields (hidden formulas are kept for persistence)
  const hiddenFields = new Set(
    fields.filter(isStrippedHiddenOrInactiveField).map((f) => f.name),
  );

  // Get repeating section IDs
  const repeatingSectionIds = new Set(
    sections
      .filter(s => s.isRepeatingSection)
      .map(s => s.id)
  );

  // Helper to check if a value is "empty"
  const isEmpty = (value: any): boolean => {
    if (value === null || value === undefined || value === '') return true;
    if (Array.isArray(value) && value.length === 0) return true;
    if (typeof value === 'object' && Object.keys(value).length === 0) return true;
    return false;
  };

  // Helper to clean a single value
  const cleanValue = (value: any, fieldName: string): any => {
    // If it's a repeating section array
    if (repeatingSectionIds.has(fieldName) && Array.isArray(value)) {
      return value.map((item: any) => {
        if (typeof item !== 'object' || item === null) return item;
        
        const cleaned: any = {};
        Object.keys(item).forEach(key => {
          // Remove temporary ID from repeating items (unless it's a real entity ID)
          if (key === 'id' && removeRepeatingItemIds) {
            // Only keep ID if it looks like a real entity ID (not a ULID generated for form tracking)
            // Real entity IDs are typically shorter or have a specific format
            // For now, we'll remove all IDs from repeating items to be safe
            return;
          }
          
          // Only include fields that are in the schema
          const section = sections.find(s => s.id === fieldName);
          if (section?.isRepeatingSection) {
            const sectionFields = fields.filter(f => f.sectionId === fieldName);
            const fieldNames = new Set(sectionFields.map(f => f.name));
            
            if (fieldNames.has(key)) {
              const field = sectionFields.find(f => f.name === key);
              // Skip hidden/inactive fields (keep hidden formulas for persistence)
              if (field && !isStrippedHiddenOrInactiveField(field)) {
                const fieldValue = item[key];
                if (!removeEmptyValues || !isEmpty(fieldValue)) {
                  cleaned[key] = fieldValue;
                }
              }
            }
          } else {
            cleaned[key] = item[key];
          }
        });
        return cleaned;
      }).filter((item: any) => {
        // Remove completely empty items from repeating sections
        return Object.keys(item).length > 0;
      });
    }
    
    return value;
  };

  // Build cleaned form data
  const cleaned: FormData = {};

  // Metadata fields that should always be preserved (not in schema but needed for backend)
  // System section fields: inactive, isTestData, isForce, forceReason, parent (hierarchical), relatedCompanies (multi-company link),
  // relatedTenants (multi-tenant link), allCompanies/allTenants (scope toggles), status (status from status group),
  // entityType / entityCategory (from configured groups), referenceEntity, assignedTo, dueDate, startDate,
  // process-definition assignment (approvalToPostLevel, requireMyApproval)
  const metadataFields = new Set([
    'incomplete',
    'sections',
    'inactive',
    'isTestData',
    'isForce',
    'forceReason',
    'forceGroup',
    'terminationReason',
    'terminationGroup',
    'parent',
    'relatedCompanies',
    'relatedTenants',
    'allCompanies',
    'allTenants',
    'status',
    'entityType',
    'entityCategory',
    'referenceEntity',
    'assignedTo',
    'approvalToPostLevel',
    'requireMyApproval',
    'dueDate',
    'startDate',
  ]);

  Object.keys(formData).forEach(key => {
    const value = formData[key];

    // Skip hidden/inactive fields
    if (hiddenFields.has(key)) {
      return;
    }

    // Keep entity ID if requested (for edit mode)
    if (key === 'id' && keepEntityId) {
      cleaned[key] = value;
      return;
    }

    // Preserve metadata fields (like incomplete flag), with special handling for parent, status, entityType, and assignedTo
    if (metadataFields.has(key)) {
      if (key === 'parent') {
        // Persist a real id only. Missing parents and stringified undefined/null stay empty.
        cleaned[key] = extractFirstId(value) ?? null;
      } else if (
        key === 'status' ||
        key === 'entityType' ||
        key === 'entityCategory' ||
        key === 'referenceEntity' ||
        key === 'assignedTo' ||
        key === 'approvalToPostLevel'
      ) {
        // PickerInput returns array of NormalizedOption objects — keep selection objects for Genora.
        if (Array.isArray(value) && value.length > 0) {
          cleaned[key] = value;
        } else if (value && typeof value === 'object' && (value as any).id) {
          cleaned[key] = [value];
        } else {
          cleaned[key] = null;
        }
      } else {
        cleaned[key] = value;
      }
      return;
    }

    // Only include fields that are in the schema (or repeating sections)
    if (schemaFieldNames.has(key) || repeatingSectionIds.has(key)) {
      const cleanedValue = cleanValue(value, key);
      
      // Apply empty value filtering if requested
      if (removeEmptyValues && isEmpty(cleanedValue)) {
        return;
      }
      
      cleaned[key] = cleanedValue;
    }
  });

  return normalizeEntityScopeFlagsForSave(cleaned) as FormData;
}

