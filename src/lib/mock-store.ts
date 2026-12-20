import fs from 'node:fs';
import path from 'node:path';
import { ulid } from 'ulid';

export type MockRole = {
  id: string;
  name: string;
};

export type MockUser = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  roleIds: string[];
};

type SeedBundle = {
  schemas: any[];
  dataBySchema: Record<string, any[]>;
  relations: any[];
};

const DATA_DIR = path.join(process.cwd(), 'data');
/** Writes go here; delete the file to reset to the seed JSON. */
const STATE_FILE = path.join(DATA_DIR, '.mock-state.json');

const ROLES: MockRole[] = [
  { id: 'role-admin', name: 'Schema Admin' },
  { id: 'role-contributor', name: 'Contributor' },
  { id: 'role-viewer', name: 'Viewer' },
];

// Route handlers can be bundled separately, so module-level state would not be shared between them.
type StoreGlobal = { __mockBundle?: SeedBundle | null; __mockSessionRoleIds?: string[] };
const store = globalThis as StoreGlobal;
store.__mockSessionRoleIds ??= ['role-admin'];

function readJson<T>(file: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function pickSchemas(all: any[], limit = 12): any[] {
  if (!Array.isArray(all)) return [];
  const preferred = [
    'users',
    'user-roles',
    'tenants',
    'companies',
    'business-rules',
    'parameter-items',
    'parameter-groups',
    'lookups',
  ];
  const byId = new Map(all.map((s) => [String(s?.id ?? s?.schemaId ?? ''), s]));
  const out: any[] = [];
  for (const id of preferred) {
    const s = byId.get(id);
    if (s) out.push(s);
  }
  for (const s of all) {
    if (out.length >= limit) break;
    const id = String(s?.id ?? s?.schemaId ?? '');
    if (!out.some((x) => String(x?.id ?? x?.schemaId) === id)) {
      // Prefer schemas with sections/fields
      if (Array.isArray(s?.fields) && s.fields.length > 0) out.push(s);
    }
  }
  return out.slice(0, limit);
}

function loadBundle(): SeedBundle {
  if (store.__mockBundle) return store.__mockBundle;
  const seeded = loadSeedBundle();
  const saved = readJson<Partial<SeedBundle> | null>('.mock-state.json', null);
  store.__mockBundle = saved?.schemas && saved?.dataBySchema
    ? { schemas: saved.schemas, dataBySchema: saved.dataBySchema, relations: seeded.relations }
    : seeded;
  return store.__mockBundle;
}

function persist() {
  const b = store.__mockBundle;
  if (!b) return;
  fs.writeFileSync(STATE_FILE, JSON.stringify({ schemas: b.schemas, dataBySchema: b.dataBySchema }));
}

/** Seed rows are flat; accept either a flat body or one wrapped in `values`. */
function flattenRecordBody(body: any): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {};
  const { values, ...rest } = body;
  return values && typeof values === 'object' && !Array.isArray(values) ? { ...rest, ...values } : rest;
}

function loadSeedBundle(): SeedBundle {
  const schemasRaw = readJson<any>('all-schemas.json', []);
  const schemasArr = Array.isArray(schemasRaw)
    ? schemasRaw
    : schemasRaw?.schemas || schemasRaw?.data || [];
  const schemas = pickSchemas(schemasArr, 16);
  const schemaIds = new Set(schemas.map((s) => String(s?.id ?? s?.schemaId)));

  const dataRaw = readJson<any>('all-data.json', {});
  const dataBySchema: Record<string, any[]> = {};
  if (Array.isArray(dataRaw)) {
    for (const row of dataRaw) {
      const sid = String(row?.schemaId ?? row?.schema_id ?? '');
      if (!schemaIds.has(sid)) continue;
      if (!dataBySchema[sid]) dataBySchema[sid] = [];
      dataBySchema[sid].push(row);
    }
  } else if (dataRaw && typeof dataRaw === 'object') {
    for (const [sid, rows] of Object.entries(dataRaw)) {
      if (!schemaIds.has(sid)) continue;
      dataBySchema[sid] = Array.isArray(rows) ? rows : [];
    }
  }

  const relationsRaw = readJson<any>('all-data-relations.json', []);
  const relations = Array.isArray(relationsRaw)
    ? relationsRaw.filter((r) => {
        const a = String(r?.sourceSchema ?? r?.fromSchema ?? '');
        const b = String(r?.targetSchema ?? r?.toSchema ?? '');
        return schemaIds.has(a) || schemaIds.has(b);
      })
    : [];

  return { schemas, dataBySchema, relations };
}

export function ok<T>(data: T, meta?: Record<string, unknown>) {
  return { success: true, data, ...(meta ? { meta } : {}) };
}

export function fail(message: string, statusCode = 400, reason?: string) {
  return { success: false, message, error: message, statusCode, reason };
}

export function getMockRoles() {
  return ROLES;
}

export function getSession() {
  const user: MockUser = {
    id: 'mock-user-1',
    username: 'form.builder',
    displayName: 'Form Builder User',
    email: 'form.builder@local.dev',
    roleIds: [...sessionRoleIds()],
  };
  return {
    user,
    roles: ROLES.filter((r) => sessionRoleIds().includes(r.id)),
    roleIds: [...sessionRoleIds()],
  };
}

function sessionRoleIds() {
  return store.__mockSessionRoleIds ?? ['role-admin'];
}

export function setSessionRoles(roleIds: string[]) {
  const valid = roleIds.filter((id) => ROLES.some((r) => r.id === id));
  store.__mockSessionRoleIds = valid.length ? valid : ['role-viewer'];
  return getSession();
}

export function listSchemas() {
  return loadBundle().schemas;
}

export function getSchema(id: string) {
  return loadBundle().schemas.find(
    (s) => String(s?.id ?? s?.schemaId) === id,
  );
}

export function upsertSchema(schema: any) {
  const b = loadBundle();
  const id = String(schema?.id ?? schema?.schemaId ?? ulid());
  const next = { ...schema, id, schemaId: schema?.schemaId ?? id };
  const idx = b.schemas.findIndex(
    (s) => String(s?.id ?? s?.schemaId) === id,
  );
  if (idx >= 0) b.schemas[idx] = next;
  else b.schemas.push(next);
  if (!b.dataBySchema[id]) b.dataBySchema[id] = [];
  persist();
  return next;
}

export function deleteSchema(id: string) {
  const b = loadBundle();
  b.schemas = b.schemas.filter((s) => String(s?.id ?? s?.schemaId) !== id);
  delete b.dataBySchema[id];
  persist();
  return true;
}

export function listData(schemaId: string) {
  const b = loadBundle();
  return b.dataBySchema[schemaId] ?? [];
}

export function getData(schemaId: string, id: string) {
  return listData(schemaId).find(
    (row) => String(row?.id ?? row?._id ?? row?.dataId) === id,
  );
}

export function createData(schemaId: string, body: any) {
  const b = loadBundle();
  if (!b.dataBySchema[schemaId]) b.dataBySchema[schemaId] = [];
  const fields = flattenRecordBody(body);
  const now = new Date().toISOString();
  const userId = getSession().user.id;
  const row = {
    ...fields,
    id: String(fields.id ?? ulid()),
    createdAt: now,
    updatedAt: now,
    createdBy: userId,
    updatedBy: userId,
  };
  b.dataBySchema[schemaId].unshift(row);
  persist();
  return row;
}

export function updateData(schemaId: string, id: string, body: any) {
  const b = loadBundle();
  const rows = b.dataBySchema[schemaId] ?? [];
  const idx = rows.findIndex(
    (row) => String(row?.id ?? row?._id ?? row?.dataId) === id,
  );
  if (idx < 0) return null;
  const next = {
    ...rows[idx],
    ...flattenRecordBody(body),
    id,
    updatedAt: new Date().toISOString(),
    updatedBy: getSession().user.id,
  };
  rows[idx] = next;
  persist();
  return next;
}

export function deleteData(schemaId: string, id: string) {
  const b = loadBundle();
  const rows = b.dataBySchema[schemaId] ?? [];
  const next = rows.filter(
    (row) => String(row?.id ?? row?._id ?? row?.dataId) !== id,
  );
  const changed = next.length !== rows.length;
  b.dataBySchema[schemaId] = next;
  if (changed) persist();
  return changed;
}

export function listRelations() {
  return loadBundle().relations;
}

export function paginate<T>(
  items: T[],
  page = 1,
  limit = 25,
): { items: T[]; meta: Record<string, unknown> } {
  const p = Math.max(1, page);
  const l = Math.max(1, Math.min(200, limit));
  const start = (p - 1) * l;
  const slice = items.slice(start, start + l);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / l));
  return {
    items: slice,
    meta: {
      page: p,
      limit: l,
      totalItems,
      totalPages,
      hasMore: p < totalPages,
    },
  };
}
