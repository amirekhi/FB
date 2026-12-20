// Data Storage Utility
// Handles reading and writing to all-data.json file
// SERVER-ONLY: This file uses Node.js fs module and can only be used in server-side code (API routes, server components)

import fs from 'fs';
import path from 'path';
import { DataStorageError } from '../errors/domain.errors';

// Cap data file size to reduce risk of loading corrupted/oversized JSON
const MAX_DATA_FILE_BYTES = 50 * 1024 * 1024; // 50MB

const DATA_FILE_PATH = path.join(process.cwd(), 'data', 'all-data.json');
const DATA_TMP_PATH = path.join(process.cwd(), 'data', 'all-data.tmp.json');

/** In-process memo of parsed all-data.json (keyed by mtime). */
let allDataMemo: { mtimeMs: number; data: Record<string, any[]> } | null = null;

/**
 * Ensure data directory and file exist
 */
function ensureDataFile(): void {
  const dataDir = path.join(process.cwd(), 'data');
  
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  if (!fs.existsSync(DATA_FILE_PATH)) {
    const initialData = {
      vendors: [],
      tenders: [],
      purchaseOrders: [],
      products: [],
      shipments: [],
      invoices: [],
      users: [],
    };
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(initialData), { encoding: 'utf-8', mode: 0o600 });
  }
}

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

/**
 * Read all data from the JSON file (memoized by file mtime within this process).
 */
export function readAllData(): Record<string, any[]> {
  try {
    ensureDataFile();
    const { size, mtimeMs } = fs.statSync(DATA_FILE_PATH);
    if (size > MAX_DATA_FILE_BYTES) {
      throw new DataStorageError(
        'read',
        `Data file exceeds safe size limit (${formatBytes(size)} > ${formatBytes(MAX_DATA_FILE_BYTES)})`,
      );
    }
    if (allDataMemo && allDataMemo.mtimeMs === mtimeMs) {
      return allDataMemo.data;
    }
    const rawData = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
    const data = JSON.parse(rawData) as Record<string, any[]>;
    allDataMemo = { mtimeMs, data };
    return data;
  } catch (error) {
    throw new DataStorageError('read', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Write all data to the JSON file
 */
function sleepMs(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // busy-wait for short Windows rename retries
  }
}

function isRetryableWriteError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as NodeJS.ErrnoException).code;
  return code === 'EPERM' || code === 'EACCES' || code === 'EBUSY';
}

export function writeAllData(data: Record<string, any[]>): void {
  const maxAttempts = 5;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      ensureDataFile();
      const payload = JSON.stringify(data);
      // Write atomically to reduce risk of partial writes
      fs.writeFileSync(DATA_TMP_PATH, payload, { encoding: 'utf-8', mode: 0o600 });
      fs.renameSync(DATA_TMP_PATH, DATA_FILE_PATH);
      const { mtimeMs } = fs.statSync(DATA_FILE_PATH);
      allDataMemo = { mtimeMs, data };
      return;
    } catch (error) {
      lastError = error;
      if (!isRetryableWriteError(error) || attempt >= maxAttempts) {
        break;
      }
      sleepMs(40 * attempt);
    }
  }

  allDataMemo = null;
  throw new DataStorageError('write', lastError instanceof Error ? lastError.message : 'Unknown error');
}

/**
 * Migrate data from legacy files to all-data.json
 */
function migrateLegacyData(schemaId: string): void {
  const dataDir = path.join(process.cwd(), 'data');
  let legacyFilePath: string | null = null;
  
  // Check for legacy files
  if (schemaId === 'companies') {
    legacyFilePath = path.join(dataDir, 'all-companies.json');
  } else if (schemaId === 'relation-types') {
    legacyFilePath = path.join(dataDir, 'all-relation-types.json');
  }
  
  if (legacyFilePath && fs.existsSync(legacyFilePath)) {
    try {
      // Read legacy file
      const legacyData = JSON.parse(fs.readFileSync(legacyFilePath, 'utf-8'));
      const allData = readAllData();
      
      // Migrate to all-data.json if not already present
      if (!allData[schemaId] || allData[schemaId].length === 0) {
        allData[schemaId] = Array.isArray(legacyData) ? legacyData : [];
        writeAllData(allData);
      }
    } catch (error) {
      console.warn(`Failed to migrate legacy data for ${schemaId}:`, error);
    }
  }
}

/**
 * Drop the in-process all-data memo so the next read reloads from disk.
 * Use after suspected in-place mutation of a shared collection array.
 */
export function invalidateAllDataMemo(): void {
  allDataMemo = null;
}

/**
 * Read data for a specific schema.
 * Returns a shallow copy so callers cannot empty the shared memo array in-place
 * (a common cause of intermittent “0 rows” while all-data.json still has records).
 */
export function readSchemaData<T = any>(schemaId: string): T[] {
  try {
    // Migrate legacy data if needed
    migrateLegacyData(schemaId);
    
    const allData = readAllData();
    
    // If schema doesn't exist, initialize it and return empty array
    if (!allData[schemaId]) {
      allData[schemaId] = [];
      writeAllData(allData);
    }

    const rows = allData[schemaId] || [];
    return (Array.isArray(rows) ? rows.slice() : []) as T[];
  } catch (error) {
    // If it's a DataStorageError, re-throw it
    if (error instanceof DataStorageError) {
      throw error;
    }
    // For other errors, wrap in DataStorageError
    throw new DataStorageError(`read ${schemaId}`, error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Write data for a specific schema
 */
export function writeSchemaData<T = any>(schemaId: string, data: T[]): void {
  try {
    const allData = readAllData();
    allData[schemaId] = data;
    writeAllData(allData);
  } catch (error) {
    throw new DataStorageError(`write ${schemaId}`, error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Initialize schema collection if it doesn't exist
 */
export function ensureSchemaCollection(schemaId: string): void {
  try {
    // Migrate legacy data if needed
    migrateLegacyData(schemaId);
    
    const allData = readAllData();
    if (!allData[schemaId]) {
      allData[schemaId] = [];
      writeAllData(allData);
    }
  } catch (error) {
    throw new DataStorageError(`ensure ${schemaId}`, error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Get all available schema IDs from data file
 */
export function getAvailableDataSchemas(): string[] {
  try {
    const allData = readAllData();
    return Object.keys(allData);
  } catch (error) {
    return [];
  }
}

