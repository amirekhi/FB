/**
 * Lean form-builder extraction from gradian-app.
 * Copies the import closure of product roots; stand-ins for deny-listed modules.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEST_ROOT = path.resolve(__dirname, '..');
const SRC_ROOT = path.resolve(
  DEST_ROOT,
  '..',
  '..',
  'gradian-app',
  'gradian-app',
);

const SOURCE_SRC = path.join(SRC_ROOT, 'src');
const DEST_SRC = path.join(DEST_ROOT, 'src');

/** Product entry files (relative to src/) */
const ROOTS = [
  'gradian-ui/form-builder/index.ts',
  'gradian-ui/schema-manager/index.ts',
  'gradian-ui/formula-engine/index.ts',
  'domains/business-rule-engine/index.ts',
  'gradian-ui/data-display/components/DynamicPageRenderer.tsx',
  'gradian-ui/data-display/components/DynamicDetailPageRenderer.tsx',
  'lib/utils.ts',
  'lib/config.ts',
];

/** Always copy these trees in full (form-builder boundary). */
const ALWAYS_COPY_DIRS = [
  'gradian-ui/form-builder',
  'gradian-ui/schema-manager',
  'gradian-ui/formula-engine',
  'domains/business-rule-engine',
  'components/ui',
];

/** Third apps / host — never copy; generate stand-ins. */
const DENY_PREFIXES = [
  'gradian-ui/ai/',
  'gradian-ui/analytics/',
  'gradian-ui/layout/',
  'gradian-ui/process-flow-admin/',
  'gradian-ui/process-and-operation/',
  'gradian-ui/printout/',
  'gradian-ui/dashboard-manager/',
  'gradian-ui/mega-calendar/',
  'gradian-ui/3d/',
  'gradian-ui/communication/',
  'gradian-ui/letter-template/',
  'gradian-ui/barcode-management/',
  'gradian-ui/time-tracking/',
  'gradian-ui/timesheet-manager/',
  'gradian-ui/attachment-manager/',
  'gradian-ui/file-management/',
  'gradian-ui/websocket-management/',
  'gradian-ui/websocket-schema/',
  'gradian-ui/indexdb-manager/',
  'gradian-ui/shared/infrastructure/',
  'gradian-ui/shared/maya/',
  'gradian-ui/bookmarks/',
  'gradian-ui/profile/',
  'gradian-ui/compliance/',
  'gradian-ui/test-management/',
  'gradian-ui/nexx-flow/',
  'gradian-ui/presentation-slider-manager/',
  'gradian-ui/builder/',
  'gradian-ui/relation-manager/',
  'domains/chat/',
  'domains/process-flow/',
  'domains/whiteboard/',
  'domains/graph-designer/',
  'domains/template-designer/',
  'domains/survey/',
  'domains/eqms/',
  'domains/scm/',
  'domains/hr/',
  'domains/auth/',
  'domains/bookmarks/',
  'domains/notifications/',
  'domains/presence/',
  'domains/operation-research/',
  'domains/dynamic-webpage/',
  'domains/graph-etl/',
  'domains/builder/',
  'components/layout/',
  'components/dashboard/',
  'components/docs/',
  'components/observability/',
  'lib/observability/',
  'app/api/ai/',
  'app/api/analytics/',
  'app/api/process-flow/',
  'app/api/dashboards/',
  'app/api/engagements/',
  'app/api/graph/',
];

const IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

const EXT_CANDIDATES = [
  '',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.json',
  '.css',
  '/index.ts',
  '/index.tsx',
  '/index.js',
];

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function isDenied(relPosix) {
  const n = relPosix.replace(/^\.\//, '');
  return DENY_PREFIXES.some(
    (p) => n === p.slice(0, -1) || n.startsWith(p) || n.startsWith(p.slice(0, -1)),
  );
}

function resolveImport(fromFile, spec) {
  if (!spec || spec.startsWith('http') || spec.startsWith('data:')) return null;
  if (spec.startsWith('@/')) {
    return tryResolve(path.join(SOURCE_SRC, spec.slice(2)));
  }
  if (spec.startsWith('.') || spec.startsWith('/')) {
    const base = path.dirname(fromFile);
    return tryResolve(path.resolve(base, spec));
  }
  // bare package
  return { kind: 'pkg', name: spec.split('/')[0].startsWith('@')
    ? spec.split('/').slice(0, 2).join('/')
    : spec.split('/')[0] };
}

function tryResolve(absNoExt) {
  for (const ext of EXT_CANDIDATES) {
    const candidate = absNoExt + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return { kind: 'file', abs: candidate };
    }
  }
  return null;
}

function extractImports(fileAbs) {
  const text = fs.readFileSync(fileAbs, 'utf8');
  const specs = new Set();
  let m;
  const re = new RegExp(IMPORT_RE.source, 'g');
  while ((m = re.exec(text))) {
    const spec = m[1] || m[2] || m[3];
    if (spec) specs.add(spec);
  }
  return [...specs];
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyFile(absSrc, absDest) {
  ensureDir(path.dirname(absDest));
  fs.copyFileSync(absSrc, absDest);
}

function walkDirFiles(dirAbs) {
  const out = [];
  if (!fs.existsSync(dirAbs)) return out;
  const stack = [dirAbs];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'node_modules' || ent.name === '.git') continue;
        stack.push(p);
      } else if (ent.isFile()) {
        // skip tests for lean copy
        if (/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(ent.name)) continue;
        if (ent.name.endsWith('.md')) continue;
        out.push(p);
      }
    }
  }
  return out;
}

function relFromSrc(abs) {
  return toPosix(path.relative(SOURCE_SRC, abs));
}

function stubFor(relPosix, exportsNeeded) {
  const isTsx = relPosix.endsWith('.tsx') || relPosix.endsWith('.jsx');
  const lines = [
    '/* AUTO-GENERATED stand-in — third-app / host module excluded from form-builder extraction */',
    "import React from 'react';",
    '',
  ];
  // Generic safe exports commonly needed
  lines.push('export default function Stub() { return null; }');
  lines.push('export const Message = Stub;');
  lines.push('export const SuspenseFallbackSkeleton = Stub;');
  lines.push('export const SystemAdminGate = ({ children }: { children?: React.ReactNode }) => <>{children}</>;');
  lines.push('export function useSchemaBuilderAccess() {');
  lines.push("  return { canView: true, canEdit: true, canAdmin: true, loading: false, accessLevel: 'admin' as const };");
  lines.push('}');
  lines.push('export function useBuilderLayoutProps() { return {}; }');
  lines.push("export function builderBrowserTabTitle(t?: string) { return t || 'Form Builder'; }");
  lines.push('export const config = { demoMode: true };');
  lines.push('export function cn(...args: unknown[]) { return args.filter(Boolean).join(" "); }');
  // catch-all named exports via proxy pattern for TS — use any
  lines.push('export const __formBuilderStub = true;');
  for (const name of exportsNeeded) {
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) continue;
    if (['default', 'Stub', 'Message', 'SuspenseFallbackSkeleton', 'SystemAdminGate', 'useSchemaBuilderAccess', 'useBuilderLayoutProps', 'builderBrowserTabTitle', 'config', 'cn', '__formBuilderStub'].includes(name)) {
      continue;
    }
    lines.push(`export const ${name}: any = Stub;`);
  }
  return lines.join('\n') + '\n';
}

function extractNamedExports(fileAbs) {
  if (!fs.existsSync(fileAbs)) return [];
  const text = fs.readFileSync(fileAbs, 'utf8');
  const names = new Set();
  const re =
    /export\s+(?:async\s+)?(?:function|class|const|let|var|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = re.exec(text))) names.add(m[1]);
  const re2 = /export\s*\{([^}]+)\}/g;
  while ((m = re2.exec(text))) {
    for (const part of m[1].split(',')) {
      const cleaned = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (cleaned && /^[A-Za-z_$]/.test(cleaned)) names.add(cleaned);
    }
  }
  return [...names];
}

// --- main ---
if (!fs.existsSync(SOURCE_SRC)) {
  console.error('Source not found:', SOURCE_SRC);
  process.exit(1);
}

const copied = new Set();
const deniedHits = new Map(); // rel -> Set of importers
const packages = new Set();
const queue = [];

function enqueueFile(abs) {
  const rel = relFromSrc(abs);
  if (!rel || rel.startsWith('..')) return;
  if (copied.has(rel)) return;
  if (isDenied(rel)) {
    if (!deniedHits.has(rel)) deniedHits.set(rel, new Set());
    return;
  }
  copied.add(rel);
  queue.push(abs);
}

// 1) Always-copy dirs
for (const dir of ALWAYS_COPY_DIRS) {
  const absDir = path.join(SOURCE_SRC, dir);
  for (const f of walkDirFiles(absDir)) {
    enqueueFile(f);
  }
}

// 2) Roots
for (const root of ROOTS) {
  const resolved = tryResolve(path.join(SOURCE_SRC, root.replace(/\\/g, '/')));
  if (resolved?.kind === 'file') enqueueFile(resolved.abs);
  else console.warn('Missing root:', root);
}

// Also seed shared (heavy dependency) — copy via closure from shared entry points used by form-builder
// Prefer full shared minus infrastructure/maya
{
  const sharedDir = path.join(SOURCE_SRC, 'gradian-ui/shared');
  for (const f of walkDirFiles(sharedDir)) {
    const rel = relFromSrc(f);
    if (isDenied(rel)) continue;
    enqueueFile(f);
  }
}

// Process queue for relative/@ imports outside always-copied set
while (queue.length) {
  const file = queue.shift();
  let specs = [];
  try {
    if (/\.(ts|tsx|js|jsx|mjs)$/.test(file)) specs = extractImports(file);
  } catch {
    continue;
  }
  for (const spec of specs) {
    const resolved = resolveImport(file, spec);
    if (!resolved) continue;
    if (resolved.kind === 'pkg') {
      packages.add(resolved.name);
      continue;
    }
    const rel = relFromSrc(resolved.abs);
    if (isDenied(rel)) {
      if (!deniedHits.has(rel)) deniedHits.set(rel, new Set());
      deniedHits.get(rel).add(relFromSrc(file));
      continue;
    }
    enqueueFile(resolved.abs);
  }
}

// Copy files
let copyCount = 0;
for (const rel of copied) {
  const absSrc = path.join(SOURCE_SRC, rel);
  const absDest = path.join(DEST_SRC, rel);
  if (!fs.existsSync(absSrc)) continue;
  copyFile(absSrc, absDest);
  copyCount++;
}

// Stand-ins for denied modules that were imported
let stubCount = 0;
const stubIndex = [];
for (const [rel] of deniedHits) {
  const absSrc = path.join(SOURCE_SRC, rel);
  let destRel = rel;
  // If import pointed at a directory index, ensure file
  let absDest = path.join(DEST_SRC, destRel);
  if (!path.extname(destRel)) {
    // try to find what was meant
    const resolved = tryResolve(absSrc);
    if (resolved?.kind === 'file') {
      destRel = relFromSrc(resolved.abs);
      absDest = path.join(DEST_SRC, destRel);
    } else {
      destRel = `${rel.replace(/\/$/, '')}/index.ts`;
      absDest = path.join(DEST_SRC, destRel);
    }
  }
  if (copied.has(destRel)) continue;
  const exportsNeeded = extractNamedExports(absSrc);
  ensureDir(path.dirname(absDest));
  // Prefer .tsx if source was tsx
  if (absSrc.endsWith('.tsx') && absDest.endsWith('.ts')) {
    absDest = absDest.replace(/\.ts$/, '.tsx');
  }
  fs.writeFileSync(absDest, stubFor(destRel, exportsNeeded), 'utf8');
  stubCount++;
  stubIndex.push(destRel);
}

// Copy curated seed data (small slice)
const dataDir = path.join(SRC_ROOT, 'data');
const destData = path.join(DEST_ROOT, 'data');
ensureDir(destData);
for (const name of ['all-schemas.json', 'all-data.json', 'all-data-relations.json']) {
  const s = path.join(dataDir, name);
  if (fs.existsSync(s)) {
    // For lean: copy then we can trim later; file may be large
    copyFile(s, path.join(destData, name));
  }
}

const report = {
  source: SRC_ROOT,
  copiedFiles: copyCount,
  standIns: stubCount,
  packages: [...packages].sort(),
  deniedSample: stubIndex.slice(0, 80),
  deniedTotal: stubIndex.length,
};
fs.writeFileSync(
  path.join(DEST_ROOT, 'agent-tools/extract-report.json'),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
