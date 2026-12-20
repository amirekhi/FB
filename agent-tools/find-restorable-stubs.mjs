/**
 * Lists stand-in files whose original (in gradian-app) only imports modules that
 * already exist here as real (non-stand-in) files or installed packages.
 * Usage: node agent-tools/find-restorable-stubs.mjs [--safe] [--restore]
 *   --safe  only non-UI leaves (types/constants/utils/hooks); keeps third-app components and
 *           server/data-fetching modules as stand-ins so the app stays lean.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const ORIGIN = path.resolve(ROOT, '..', '..', 'gradian-app', 'gradian-app', 'src');
const MARKER = 'AUTO-GENERATED stand-in';
const EXTS = ['.ts', '.tsx', '.js', '/index.ts', '/index.tsx'];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

function isStub(file) {
  try {
    return fs.readFileSync(file, 'utf8').includes(MARKER);
  } catch {
    return false;
  }
}

function resolveLocal(spec, fromFile) {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  for (const ext of EXTS) if (fs.existsSync(base + ext)) return base + ext;
  return undefined;
}

function packageInstalled(spec) {
  const parts = spec.split('/');
  const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  if (name.startsWith('node:') || ['react', 'react-dom', 'next'].includes(name)) return true;
  const pj = path.join(ROOT, 'node_modules', ...name.split('/'), 'package.json');
  if (!fs.existsSync(pj)) return false;
  return !JSON.parse(fs.readFileSync(pj, 'utf8')).version?.includes('local-stub');
}

const restore = process.argv.includes('--restore');
const safeOnly = process.argv.includes('--safe');
const SAFE_EXTRA = new Set([path.join('gradian-ui', 'process-flow-admin', 'utils', 'form-sticky-panel.context.tsx')]);
const UNSAFE = [/^app[\\/]api[\\/]/, /\.server\.ts$/, /redis/, /use-dashboards\.ts$/, /useSchemaPrintData\.ts$/];
function isSafe(rel) {
  if (SAFE_EXTRA.has(rel)) return true;
  if (UNSAFE.some((re) => re.test(rel))) return false;
  return rel.endsWith('.ts');
}
const candidates = [];
for (const file of walk(SRC)) {
  if (!isStub(file)) continue;
  const rel = path.relative(SRC, file);
  if (safeOnly && !isSafe(rel)) continue;
  const original = path.join(ORIGIN, rel);
  if (!fs.existsSync(original)) continue;
  const code = fs.readFileSync(original, 'utf8');
  const specs = [...code.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)]
    .map((m) => m[1] ?? m[2]);
  const blockers = [];
  for (const spec of specs) {
    const local = resolveLocal(spec, file);
    if (local === null) {
      if (!packageInstalled(spec)) blockers.push(spec);
    } else if (local === undefined || isStub(local)) {
      blockers.push(spec);
    }
  }
  if (blockers.length === 0) candidates.push(rel);
}

console.log(`restorable stand-ins: ${candidates.length}`);
for (const rel of candidates) {
  console.log('  ' + rel);
  if (restore) fs.copyFileSync(path.join(ORIGIN, rel), path.join(SRC, rel));
}
if (restore) console.log('restored.');
