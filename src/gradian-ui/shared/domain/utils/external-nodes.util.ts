// External Nodes Storage Utility
// Manages external_nodes collection inside data/all-data.json
// SERVER-ONLY: uses Node.js fs module and must only be used in server-side code

import fs from 'fs';
import path from 'path';
import { ulid } from 'ulid';
import { DataStorageError } from '../errors/domain.errors';

const DATA_FILE_PATH = path.join(process.cwd(), 'data', 'all-data.json');

export interface ExternalNode {
  /** Unique stable id (ULID) for relations. Use this as targetId in HAS_FIELD_VALUE. */
  id: string;
  /** Business/source id from the external option (e.g. lookup row id). Avoids id collisions across sources. */
  businessId?: string;
  label?: string;
  color?: string;
  icon?: string;
  /** Optional deep-link / source item URL from the selected option. */
  url?: string;
  sourceUrl: string;
  /**
   * Optional payload for extra data coming from the external source.
   * This is intentionally untyped to remain flexible.
   */
  extraPayload?: any;
}

export type ExternalNodeOptionInput = {
  id?: string | number;
  /** Preferred source/business id when the option was enriched with a node ULID as `id`. */
  businessId?: string | number;
  label?: string;
  icon?: string;
  color?: string;
  /** Optional deep-link / source item URL from the selected option. */
  url?: string;
  metadata?: any;
};

interface AllDataFile {
  [key: string]: any;
  external_nodes?: ExternalNode[];
}

function ensureAllDataFile(): void {
  const dataDir = path.join(process.cwd(), 'data');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE_PATH)) {
    const initialData: AllDataFile = {};
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}

function readAllData(): AllDataFile {
  try {
    ensureAllDataFile();
    const raw = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    throw new DataStorageError('read all-data', error instanceof Error ? error.message : 'Unknown error');
  }
}

function writeAllData(data: AllDataFile): void {
  try {
    ensureAllDataFile();
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    throw new DataStorageError('write all-data', error instanceof Error ? error.message : 'Unknown error');
  }
}

/**
 * Coerce option id/label to string to avoid persisting "[object object]"
 * when callers pass objects (e.g. translation arrays).
 */
function optionValueToString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.length > 0) {
    const first = value[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const v = Object.values(first)[0];
      if (typeof v === 'string') return v;
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const v = Object.values(value)[0];
    if (typeof v === 'string') return v;
  }
  return String(value);
}

export function getExternalNodes(): ExternalNode[] {
  const data = readAllData();
  return data.external_nodes ?? [];
}

/**
 * Resolve the business/source id to persist on an external node.
 * Never treat the node ULID itself as a business id (prevents re-save corruption
 * after enrichment exposes `id: <ULID>`).
 */
export function resolveUpsertBusinessId(params: {
  optionId?: string;
  optionBusinessId?: string;
  existingNodeId?: string;
  existingBusinessId?: string;
}): string | undefined {
  const normalize = (value?: string): string | undefined => {
    if (value == null) return undefined;
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  };

  const optionBusinessId = normalize(params.optionBusinessId);
  const optionId = normalize(params.optionId);
  const existingBusinessId = normalize(params.existingBusinessId);
  const existingNodeId = normalize(params.existingNodeId);

  const candidates = [optionBusinessId, optionId, existingBusinessId].filter(
    (value): value is string => Boolean(value),
  );

  const preferred = candidates.find((candidate) => !existingNodeId || candidate !== existingNodeId);
  return preferred ?? existingBusinessId;
}

/**
 * Prefer the lookup/source id for picker display and query templates.
 * Relation targetId remains the node ULID separately.
 */
export function externalNodePickerId(node: {
  id: string;
  businessId?: string | null;
}): string {
  const businessId =
    node.businessId != null && String(node.businessId).trim() !== ''
      ? String(node.businessId).trim()
      : undefined;
  if (businessId && businessId !== node.id) {
    return businessId;
  }
  return node.id;
}

/**
 * Upsert an external node from a picker/select option.
 * Uses ULID for node.id to avoid collisions across sources; stores the option's id as businessId.
 * Match existing node by sourceUrl + (id or businessId) so re-saves after enrich still find the same node.
 */
export function upsertExternalNodeFromOption(params: {
  sourceUrl: string;
  option: ExternalNodeOptionInput;
}): ExternalNode {
  const data = readAllData();
  const externalNodes: ExternalNode[] = data.external_nodes ?? [];

  const optionIdRaw = params.option.id != null && params.option.id !== '' ? params.option.id : undefined;
  const optionBusinessIdRaw =
    params.option.businessId != null && params.option.businessId !== ''
      ? params.option.businessId
      : undefined;
  const optionId = optionIdRaw != null ? optionValueToString(optionIdRaw) || undefined : undefined;
  const optionBusinessId =
    optionBusinessIdRaw != null ? optionValueToString(optionBusinessIdRaw) || undefined : undefined;
  const matchKeys = [optionId, optionBusinessId].filter(
    (value): value is string => Boolean(value),
  );

  if (!matchKeys.length) {
    throw new DataStorageError('upsert external node', 'Option id is required');
  }

  const label =
    optionValueToString(params.option.label) ||
    optionBusinessId ||
    optionId ||
    '';

  const existingIndex = externalNodes.findIndex(
    (node) =>
      node.sourceUrl === params.sourceUrl &&
      matchKeys.some((key) => node.id === key || node.businessId === key),
  );

  const optionUrl = optionValueToString(params.option.url) || undefined;

  const basePayload = {
    label: label || undefined,
    icon: params.option.icon,
    color: params.option.color,
    ...(optionUrl ? { url: optionUrl } : {}),
    sourceUrl: params.sourceUrl,
    extraPayload: params.option.metadata,
  };

  if (existingIndex >= 0) {
    const existing = externalNodes[existingIndex];
    const updated: ExternalNode = {
      ...existing,
      ...basePayload,
      businessId: resolveUpsertBusinessId({
        optionId,
        optionBusinessId,
        existingNodeId: existing.id,
        existingBusinessId: existing.businessId,
      }),
    };
    externalNodes[existingIndex] = updated;
    data.external_nodes = externalNodes;
    writeAllData(data);
    return updated;
  }

  const created: ExternalNode = {
    id: ulid(),
    businessId: resolveUpsertBusinessId({
      optionId,
      optionBusinessId,
    }),
    ...basePayload,
  };
  const nextNodes = [...externalNodes, created];
  data.external_nodes = nextNodes;
  writeAllData(data);
  return created;
}
