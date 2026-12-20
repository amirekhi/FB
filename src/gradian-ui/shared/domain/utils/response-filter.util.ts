// Response Filter Utility
// Filters sensitive fields (like passwords) from API responses and decrypts sensitive fields

import {
  getApiKeyPreviewFieldName,
  truncateApiKeyForDisplay,
} from '@/gradian-ui/shared/utils/api-key-utils';
import {
  getPasswordPreviewFieldName,
  isPasswordReversible,
  truncatePasswordForDisplay,
} from '@/gradian-ui/shared/utils/password-utils';
import { decryptSensitiveValue, isEncryptedValue } from '../utils/sensitive-field-encryption.util';

/**
 * Get schema for a given schema ID
 */
async function getSchema(schemaId: string): Promise<any> {
  try {
    const { getSchemaById } = await import('@/gradian-ui/schema-manager/utils/schema-registry.server');
    return await getSchemaById(schemaId);
  } catch (error) {
    console.warn(`[RESPONSE_FILTER] Could not load schema for ${schemaId}:`, error);
    return null;
  }
}

/**
 * Filter out password fields from entity data
 * Removes fields with component="password" or role="password" from the schema
 * @param schemaId - The schema ID (e.g., "users", "databases")
 * @param data - The entity data to filter
 * @returns Filtered data without password fields
 */
export async function filterPasswordFields<T>(
  schemaId: string,
  data: T
): Promise<T> {
  // Get the schema to find password fields
  const schema = await getSchema(schemaId);
  if (!schema || !schema.fields) {
    return data;
  }

  // Only strip irreversible (hashed) passwords; reversible ones are masked via filterReversiblePasswordFields
  const passwordFields = schema.fields.filter(
    (field: any) =>
      (field.component === 'password' || field.role === 'password') &&
      !isPasswordReversible(field)
  );

  if (passwordFields.length === 0) {
    return data;
  }

  // Get field names to exclude
  const passwordFieldNames: string[] = passwordFields.map(
    (field: { name: string }) => field.name as string
  );

  // Filter out password fields from data
  if (Array.isArray(data)) {
    return data.map((item) => {
      const filtered = { ...item };
      passwordFieldNames.forEach((fieldName: string) => {
        delete filtered[fieldName as keyof typeof filtered];
      });
      return filtered;
    }) as T;
  } else if (data && typeof data === 'object') {
    const filtered = { ...data };
    passwordFieldNames.forEach((fieldName: string) => {
      delete filtered[fieldName as keyof typeof filtered];
    });
    return filtered as T;
  }

  return data;
}

/**
 * Decrypt sensitive fields in entity data
 * Decrypts fields with isSensitive=true from the schema
 * @param schemaId - The schema ID (e.g., "users", "databases")
 * @param data - The entity data to process
 * @returns Data with decrypted sensitive fields
 */
export async function decryptSensitiveFields<T>(
  schemaId: string,
  data: T
): Promise<T> {
  // Get the schema to find sensitive fields
  const schema = await getSchema(schemaId);
  if (!schema || !schema.fields) {
    return data;
  }

  // apiKey and reversible passwords are masked on GET — never decrypt to client
  const sensitiveFields = schema.fields.filter(
    (field: any) =>
      field.isSensitive === true &&
      field.component !== 'apiKey' &&
      !(field.component === 'password' && isPasswordReversible(field))
  );

  if (sensitiveFields.length === 0) {
    return data;
  }

  // Get field names to decrypt
  const sensitiveFieldNames: string[] = sensitiveFields.map(
    (field: { name: string }) => field.name as string
  );

  // Decrypt sensitive fields in data
  if (Array.isArray(data)) {
    const decryptedItems = await Promise.all(
      data.map(async (item) => {
        const decrypted = { ...item };
        for (const fieldName of sensitiveFieldNames) {
          const fieldValue = decrypted[fieldName as keyof typeof decrypted];
          if (fieldValue && typeof fieldValue === 'string' && isEncryptedValue(fieldValue)) {
            try {
              const decryptedValue = await decryptSensitiveValue(fieldValue);
              if (decryptedValue !== null) {
                decrypted[fieldName as keyof typeof decrypted] = decryptedValue as any;
              }
            } catch (error) {
              console.error(`[RESPONSE_FILTER] Error decrypting field ${fieldName}:`, error);
              // Keep encrypted value if decryption fails
            }
          }
        }
        return decrypted;
      })
    );
    return decryptedItems as T;
  } else if (data && typeof data === 'object') {
    const decrypted = { ...data };
    for (const fieldName of sensitiveFieldNames) {
      const fieldValue = decrypted[fieldName as keyof typeof decrypted];
      if (fieldValue && typeof fieldValue === 'string' && isEncryptedValue(fieldValue)) {
        try {
          const decryptedValue = await decryptSensitiveValue(fieldValue);
          if (decryptedValue !== null) {
            decrypted[fieldName as keyof typeof decrypted] = decryptedValue as any;
          }
        } catch (error) {
          console.error(`[RESPONSE_FILTER] Error decrypting field ${fieldName}:`, error);
          // Keep encrypted value if decryption fails
        }
      }
    }
    return decrypted as T;
  }

  return data;
}

async function maskApiKeyOnRecord(
  record: Record<string, unknown>,
  fieldName: string
): Promise<Record<string, unknown>> {
  const out = { ...record };
  const raw = out[fieldName];
  if (raw == null || typeof raw !== 'string' || raw.trim() === '') {
    delete out[fieldName];
    return out;
  }

  let plaintext = raw;
  if (isEncryptedValue(raw)) {
    try {
      const decrypted = await decryptSensitiveValue(raw);
      if (decrypted) {
        plaintext = decrypted;
      }
    } catch (error) {
      console.error(`[RESPONSE_FILTER] Error decrypting apiKey field ${fieldName}:`, error);
    }
  }

  delete out[fieldName];
  out[getApiKeyPreviewFieldName(fieldName)] = truncateApiKeyForDisplay(plaintext);
  return out;
}

/**
 * Replace apiKey field values with masked previews; never return full secrets on GET.
 */
export async function filterApiKeyFields<T>(schemaId: string, data: T): Promise<T> {
  const schema = await getSchema(schemaId);
  if (!schema?.fields?.length) {
    return data;
  }

  const apiKeyFields = schema.fields.filter((field: any) => field.component === 'apiKey');
  if (apiKeyFields.length === 0) {
    return data;
  }

  const fieldNames = apiKeyFields.map((field: { name: string }) => field.name as string);

  if (Array.isArray(data)) {
    const masked = await Promise.all(
      data.map(async (item) => {
        if (!item || typeof item !== 'object') {
          return item;
        }
        let record = { ...item } as Record<string, unknown>;
        for (const fieldName of fieldNames) {
          record = await maskApiKeyOnRecord(record, fieldName);
        }
        return record;
      })
    );
    return masked as T;
  }

  if (data && typeof data === 'object') {
    let record = { ...(data as Record<string, unknown>) };
    for (const fieldName of fieldNames) {
      record = await maskApiKeyOnRecord(record, fieldName);
    }
    return record as T;
  }

  return data;
}

async function maskReversiblePasswordOnRecord(
  record: Record<string, unknown>,
  fieldName: string
): Promise<Record<string, unknown>> {
  const out = { ...record };
  const raw = out[fieldName];
  if (raw == null || typeof raw !== 'string' || raw.trim() === '') {
    delete out[fieldName];
    return out;
  }

  let plaintext = raw;
  if (isEncryptedValue(raw)) {
    try {
      const decrypted = await decryptSensitiveValue(raw);
      if (decrypted) {
        plaintext = decrypted;
      }
    } catch (error) {
      console.error(`[RESPONSE_FILTER] Error decrypting password field ${fieldName}:`, error);
    }
  }

  delete out[fieldName];
  out[getPasswordPreviewFieldName(fieldName)] = truncatePasswordForDisplay(plaintext);
  return out;
}

/**
 * Replace reversible password values with masked previews; never return secrets on GET.
 */
export async function filterReversiblePasswordFields<T>(
  schemaId: string,
  data: T
): Promise<T> {
  const schema = await getSchema(schemaId);
  if (!schema?.fields?.length) {
    return data;
  }

  const reversiblePasswordFields = schema.fields.filter(
    (field: any) => field.component === 'password' && isPasswordReversible(field)
  );
  if (reversiblePasswordFields.length === 0) {
    return data;
  }

  const fieldNames = reversiblePasswordFields.map((field: { name: string }) => field.name as string);

  if (Array.isArray(data)) {
    const masked = await Promise.all(
      data.map(async (item) => {
        if (!item || typeof item !== 'object') {
          return item;
        }
        let record = { ...item } as Record<string, unknown>;
        for (const fieldName of fieldNames) {
          record = await maskReversiblePasswordOnRecord(record, fieldName);
        }
        return record;
      })
    );
    return masked as T;
  }

  if (data && typeof data === 'object') {
    let record = { ...(data as Record<string, unknown>) };
    for (const fieldName of fieldNames) {
      record = await maskReversiblePasswordOnRecord(record, fieldName);
    }
    return record as T;
  }

  return data;
}

