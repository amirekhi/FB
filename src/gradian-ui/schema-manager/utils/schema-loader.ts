// Schema Loader Utility - SERVER SIDE ONLY
// Loads schemas from API endpoint and converts them to FormSchema objects
// This file is server-only and can only be imported in server components

import 'server-only';

import { FormSchema, FormField } from '../types/form-schema';
import {
  ENTITY_CODE_FIELD_NAME,
  ENTITY_CODE_FIELD_ROLE,
  applyEntityCodeFieldRules,
  isEntityCodeFieldName,
} from './builder-utils';
import { config } from '@/lib/config';
import { loggingCustom } from '@/gradian-ui/shared/utils/logging-custom';
import { LogType } from '@/gradian-ui/shared/configs/log-config';
import { loadData, loadDataById, clearCache as clearDataCache } from '@/gradian-ui/shared/utils/data-loader';
import { DEMO_MODE } from '@/gradian-ui/shared/configs/env-config';
import fs from 'fs';
import path from 'path';
import {
  isSymbolicPatternTemplate,
  patternToRegExp,
} from '@/gradian-ui/shared/utils/text-utils';
import {
  readCachedSchemaByIdFromRedis,
  warmSchemaByIdCache,
} from '@/gradian-ui/shared/infrastructure/redis/catalog-route-cache.server';
import { serializeSchema } from './serialize-schema.util';
import { hydrateSchemaAiQuickActions } from './ai-quick-action-payload.util';

const SCHEMAS_ROUTE_KEY = 'schemas';

/** In-process memo of parsed all-schemas.json (keyed by mtime). */
let fileSchemasMemo: { mtimeMs: number; schemas: FormSchema[] } | null = null;

/**
 * Safely read schemas from the local filesystem.
 * Returns null when the file is missing or invalid so callers can fall back to other strategies.
 * Memoized by file mtime so DEMO_MODE single-schema lookups do not re-parse the full catalog.
 */
function readSchemasFromFile(): FormSchema[] | null {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'all-schemas.json');

    if (!fs.existsSync(dataPath)) {
      loggingCustom(LogType.SCHEMA_LOADER, 'warn', `Schemas file not found at path: ${dataPath}`);
      fileSchemasMemo = null;
      return null;
    }

    const { mtimeMs } = fs.statSync(dataPath);
    if (fileSchemasMemo && fileSchemasMemo.mtimeMs === mtimeMs) {
      return fileSchemasMemo.schemas;
    }

    const fileContents = fs.readFileSync(dataPath, 'utf8');

    if (!fileContents || typeof fileContents !== 'string' || fileContents.trim().length === 0) {
      loggingCustom(LogType.SCHEMA_LOADER, 'warn', 'Schemas file is empty');
      fileSchemasMemo = null;
      return null;
    }

    let schemas: unknown;
    try {
      schemas = JSON.parse(fileContents);
    } catch (parseError) {
      const msg = parseError instanceof Error ? parseError.message : 'Unknown parse error';
      loggingCustom(
        LogType.SCHEMA_LOADER,
        'error',
        `Error parsing schemas file (length ${fileContents.length}): ${msg}`
      );
      fileSchemasMemo = null;
      return null;
    }

    if (!Array.isArray(schemas)) {
      loggingCustom(LogType.SCHEMA_LOADER, 'error', 'Schemas file does not contain an array');
      fileSchemasMemo = null;
      return null;
    }

    const processed = schemas.map(processSchema);
    fileSchemasMemo = { mtimeMs, schemas: processed };
    return processed;
  } catch (error) {
    loggingCustom(
      LogType.SCHEMA_LOADER,
      'error',
      `Error reading schemas from filesystem: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
    return null;
  }
}

/**
 * Clear the schema cache (useful for testing or manual cache invalidation)
 */
export function clearSchemaCache(): void {
  clearDataCache(SCHEMAS_ROUTE_KEY);
  fileSchemasMemo = null;
}


/**
 * Convert a pattern string to RegExp
 * @param pattern - The pattern string
 * @returns RegExp object or undefined
 */
function stringToRegExp(pattern: string | undefined): RegExp | undefined {
  const result = patternToRegExp(pattern);
  if (pattern && !result) {
    loggingCustom(LogType.SCHEMA_LOADER, 'warn', `Invalid pattern: ${pattern}`);
  }
  return result;
}

/**
 * Process a field to convert string patterns to RegExp
 * @param field - The field to process
 * @returns Processed field
 */
function processField(field: any): FormField {
  const processedField = { ...field };

  // SECURITY: Automatically mark password fields as sensitive
  // Password fields (component="password" or role="password") should always be treated as sensitive
  // This ensures they are encrypted and never returned to the client
  if (
    processedField.component === 'password' ||
    processedField.role === 'password' ||
    processedField.component === 'apiKey'
  ) {
    processedField.isSensitive = true;
  }

  // Convert regex-literal patterns to RegExp. Keep symbolic templates (e.g. "A-0")
  // as strings so NameInput can derive allowed-character sanitization.
  if (
    processedField.validation?.pattern &&
    typeof processedField.validation.pattern === 'string' &&
    !isSymbolicPatternTemplate(processedField.validation.pattern)
  ) {
    processedField.validation.pattern = stringToRegExp(processedField.validation.pattern);
  }

  if (isEntityCodeFieldName(processedField.name)) {
    processedField.role = ENTITY_CODE_FIELD_ROLE;
  }

  if (Array.isArray(processedField.options)) {
    processedField.options = processedField.options.map((option: any) => {
      if (!option || typeof option !== 'object') {
        return option;
      }

      if (option.id === undefined || option.id === null) {
        return option;
      }

      return {
        ...option,
        id: String(option.id),
      };
    });
  }

  return processedField;
}

/**
 * Process a schema to convert string patterns to RegExp objects
 * and transform old structure (fields in sections) to new structure (fields at schema level)
 * @param schema - The schema to process
 * @returns Processed schema
 */
function processSchema(schema: any): FormSchema {
  const processedSchema = { ...schema };

  // Ensure fields array exists
  if (!processedSchema.fields) {
    processedSchema.fields = [];
  }

  // If schema has old structure (fields in sections), transform to new structure
  if (processedSchema.sections && processedSchema.fields.length === 0) {
    const allFields: FormField[] = [];

    processedSchema.sections.forEach((section: any) => {
      if (section.fields && Array.isArray(section.fields)) {
        section.fields.forEach((field: any) => {
          allFields.push(processField({
            ...field,
            sectionId: section.id
          }));
        });
      }
      // Remove fields from section
      delete section.fields;
    });

    processedSchema.fields = allFields;
  } else if (processedSchema.fields && processedSchema.fields.length > 0) {
    // Process fields that are already at schema level
    processedSchema.fields = processedSchema.fields.map(processField);
  }

  // Ensure sections array exists
  if (!processedSchema.sections) {
    processedSchema.sections = [];
  }

  // Add virtual fields for allowDataDueDate, allowDataStartDate, and allowDataAssignedTo
  // Check if these fields already exist to avoid duplicates
  const hasDueDateField = processedSchema.fields.some((f: FormField) => f.name === 'dueDate' && f.role === 'duedate');
  const hasStartDateField = processedSchema.fields.some((f: FormField) => f.name === 'startDate' && f.role === 'startdate');
  const hasAssignedToField = processedSchema.fields.some((f: FormField) => f.name === 'assignedTo' && f.role === 'person');
  
  if ((processedSchema.allowDataDueDate || processedSchema.allowDataForce) && !hasDueDateField) {
    // Owned by FormSystemSection — never attach to the first business section
    // (that leaked Due Date into e.g. General Request Information when Force was off).
    // Visibility: allowDataDueDate always; allowDataForce only when isForce is true.
    processedSchema.fields.push({
      id: `virtual-dueDate-${processedSchema.id}`,
      name: 'dueDate',
      label: 'Due Date',
      sectionId: 'system-section',
      component: 'date',
      role: 'duedate',
      order: 9999,
    } as FormField);
  }

  if (processedSchema.allowDataStartDate && !hasStartDateField) {
    // Add virtual startDate field with role startdate
    processedSchema.fields.push({
      id: `virtual-startDate-${processedSchema.id}`,
      name: 'startDate',
      label: 'Start Date',
      sectionId: processedSchema.sections?.[0]?.id || 'system',
      component: 'date',
      role: 'startdate',
      order: 9996,
    } as FormField);
  }
  
  if (processedSchema.allowDataAssignedTo && !hasAssignedToField) {
    // Owned by FormSystemSection — never attach to the first business section.
    processedSchema.fields.push({
      id: `virtual-assignedTo-${processedSchema.id}`,
      name: 'assignedTo',
      label: 'Assigned To',
      sectionId: 'system-section',
      component: 'picker',
      role: 'person',
      targetSchema: 'users',
      order: 9998,
    } as FormField);
  }

  const hasEntityCodeField = processedSchema.fields.some(
    (f: FormField) => f.name === ENTITY_CODE_FIELD_NAME,
  );

  if (processedSchema.allowDataEntityCode && !hasEntityCodeField) {
    // Owned by FormSystemSection — never attach to the first business section
    // (that leaked a hardcoded "Entity Code" label into e.g. اطلاعات کلی درخواست).
    processedSchema.fields.push({
      id: `virtual-entityCode-${processedSchema.id}`,
      name: ENTITY_CODE_FIELD_NAME,
      label: 'Entity Code',
      sectionId: 'system-section',
      component: 'text',
      role: ENTITY_CODE_FIELD_ROLE,
      order: 9997,
    } as FormField);
  }

  return hydrateSchemaAiQuickActions(
    applyEntityCodeFieldRules(processedSchema as FormSchema),
  );
}

/**
 * Load all schemas from the API endpoint (with caching)
 * During build time, reads directly from file system
 * @returns Array of FormSchema objects
 */
export async function loadAllSchemas(): Promise<FormSchema[]> {
  // Check if we're in a build context - during build, read directly from file
  const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build';
  
  if (isBuildTime) {
    const schemasFromFile = readSchemasFromFile();
    if (schemasFromFile) {
      return schemasFromFile;
    }

    loggingCustom(LogType.SCHEMA_LOADER, 'error', 'Schemas file not found during build');
    return [];
  }
  
  // Always use API endpoint with caching (works for both DEMO_MODE=true and DEMO_MODE=false)
  // When DEMO_MODE=true and schemaApi.basePath points to local API, we can read directly from file to avoid nested HTTP calls
  // When DEMO_MODE=false, we must use API route which will proxy to external backend
  const apiPath = config.schemaApi.basePath;
  const isServerRuntime = typeof window === 'undefined';
  const isLocalApiPath =
    apiPath.startsWith('/api/') ||
    apiPath.startsWith('/api') ||
    apiPath.startsWith('http://localhost') ||
    apiPath.startsWith('https://localhost');
  
  // Check demo mode - only read from file if demo mode is enabled
  const isDemoMode = DEMO_MODE;
  
  const shouldReadFromFile = isServerRuntime && isLocalApiPath && isDemoMode;

  try {
    return await loadData<FormSchema[]>(
      SCHEMAS_ROUTE_KEY,
      apiPath,
      {
        processor: (data: any) => {
          if (!Array.isArray(data)) {
            loggingCustom(LogType.SCHEMA_LOADER, 'error', 'API response does not contain an array');
            return [];
          }
          // Process each schema to convert patterns
          return data.map(processSchema);
        },
        logType: LogType.SCHEMA_LOADER,
        fetcher: shouldReadFromFile
          ? async () => {
              const fileData = readSchemasFromFile();
              if (fileData) {
                return fileData;
              }
              loggingCustom(LogType.SCHEMA_LOADER, 'warn', 'Local schemas file not found while using local API path');
              return [];
            }
          : undefined,
      }
    );
  } catch (error) {
    loggingCustom(
      LogType.SCHEMA_LOADER,
      'warn',
      `Failed to load schemas from API (${error instanceof Error ? error.message : 'Unknown error'}). ${isDemoMode ? 'Falling back to filesystem.' : 'Demo mode is disabled, cannot fallback to filesystem.'}`
    );

    // Only fallback to filesystem if demo mode is enabled
    // When demo mode is false, API failures should propagate (external API is required)
    if (isDemoMode) {
      const schemasFromFile = readSchemasFromFile();
      if (schemasFromFile) {
        return schemasFromFile;
      }
      loggingCustom(LogType.SCHEMA_LOADER, 'error', 'Schemas file not found while attempting filesystem fallback.');
    } else {
      loggingCustom(LogType.SCHEMA_LOADER, 'error', 'API request failed and demo mode is disabled. External API is required.');
    }
    
    return [];
  }
}

/**
 * Load schemas and convert to a Map indexed by schema ID
 * @returns Map of schema ID to FormSchema
 */
export async function loadSchemasAsMap(): Promise<Map<string, FormSchema>> {
  const schemas = await loadAllSchemas();
  const schemaMap = new Map<string, FormSchema>();

  schemas.forEach(schema => {
    schemaMap.set(schema.id, schema);
  });

  return schemaMap;
}

/**
 * Load schemas and convert to a Record indexed by schema ID
 * @returns Record of schema ID to FormSchema
 */
export async function loadSchemasAsRecord(): Promise<Record<string, FormSchema>> {
  const schemas = await loadAllSchemas();
  const schemaRecord: Record<string, FormSchema> = {};

  schemas.forEach(schema => {
    schemaRecord[schema.id] = schema;
  });

  return schemaRecord;
}

function rememberSchemaInRedis(schema: FormSchema): FormSchema {
  void warmSchemaByIdCache(
    serializeSchema(schema) as unknown as { id?: unknown } & Record<string, unknown>,
  );
  return schema;
}

/**
 * Get a single schema by ID (uses cache if available)
 * Caches schemas individually in an array, fetching from /api/schemas/${schemaId}
 * During build time, reads directly from file system
 * @param schemaId - The ID of the schema to get
 * @returns The schema or null if not found
 */
export async function loadSchemaById(schemaId: string): Promise<FormSchema | null> {
  // Check if we're in a build context - during build, read directly from file
  const isBuildTime = process.env.NEXT_PHASE === 'phase-production-build';
  
  if (isBuildTime) {
    const schemasFromFile = readSchemasFromFile();
    if (schemasFromFile) {
      const fileSchema = schemasFromFile.find(s => s.id === schemaId);
      if (fileSchema) {
        return fileSchema; // Already processed by readSchemasFromFile
      }
    }
    return null;
  }

  // Shared Redis (gzip) — skip parsing all-schemas.json on new-tab / other workers.
  try {
    const fromRedis = await readCachedSchemaByIdFromRedis<FormSchema>(schemaId);
    if (fromRedis) {
      return processSchema(fromRedis);
    }
  } catch {
    // fail-open
  }
  
  // Check demo mode - if false, always use API (which will proxy to external backend)
  // If true, try filesystem first for performance, then fall back to API
  const shouldTryFilesystem = DEMO_MODE;
  
  // Try filesystem first only if demo mode is enabled
  if (shouldTryFilesystem) {
    const schemasFromFile = readSchemasFromFile();
    if (schemasFromFile) {
      const fileSchema = schemasFromFile.find(s => s.id === schemaId);
      if (fileSchema) {
        return rememberSchemaInRedis(fileSchema);
      }
    }
  }
  
  // Runtime - use loadDataById to cache individual schemas in an array
  // This will:
  // 1. Check the cache array for the schema
  // 2. If not found, fetch from /api/schemas/${schemaId} (not /api/schemas)
  // 3. Add it to the cache array
  // 4. Return the schema
  const apiBasePath = config.schemaApi.basePath;
  
  try {
    const schema = await loadDataById<FormSchema>(
      SCHEMAS_ROUTE_KEY, // Cache key - all schemas are cached in this array
      apiBasePath, // Base path: /api/schemas
      schemaId, // Schema ID to fetch
      {
        processor: (data: any) => {
          // Process the schema to convert patterns
          return processSchema(data);
        },
        findInCache: (cache: any, id: string) => {
          // Find schema in cache array
          if (Array.isArray(cache)) {
            const cachedSchema = cache.find((schema: any) => schema.id === id);
            if (cachedSchema) {
              return cachedSchema;
            }
          }
          return null;
        },
        logType: LogType.SCHEMA_LOADER,
      }
    );
    if (schema) {
      return rememberSchemaInRedis(schema);
    }

    loggingCustom(
      LogType.SCHEMA_LOADER,
      'warn',
      `Schema ${schemaId} missing from API response.${DEMO_MODE ? ' Trying filesystem fallback.' : ' Demo mode is disabled, cannot fallback to filesystem.'}`
    );
  } catch (error) {
    loggingCustom(
      LogType.SCHEMA_LOADER,
      'warn',
      `Failed to load schema ${schemaId} from API (${error instanceof Error ? error.message : 'Unknown error'}).${DEMO_MODE ? ' Trying filesystem fallback.' : ' Demo mode is disabled, cannot fallback to filesystem.'}`
    );
  }

  // Live mode: never read all-schemas.json at runtime after API miss/failure.
  if (!DEMO_MODE) {
    return null;
  }

  const schemasFromFile = readSchemasFromFile();
  if (schemasFromFile) {
    const fileSchema = schemasFromFile.find((s) => s.id === schemaId);
    if (fileSchema) {
      loggingCustom(
        LogType.SCHEMA_LOADER,
        'warn',
        `Loaded schema ${schemaId} from data/all-schemas.json after API miss/failure`
      );
      return rememberSchemaInRedis(fileSchema);
    }
  }

  return null;
}
