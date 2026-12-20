import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DEST = path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/gradian-form-builder');
const DEST_NM = path.join(DEST, 'node_modules');
const SOURCES = [
  path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/test-app/node_modules'),
  path.resolve('C:/Users/Ekhteraeia/gradian-app/gradian-app/node_modules'),
  path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/gradian-form-builder/node_modules.bak-1483651206'),
];

const pkg = JSON.parse(fs.readFileSync(path.join(DEST, 'package.json'), 'utf8'));
const names = [
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys(pkg.devDependencies || {}),
];

function findPackage(name) {
  const rel = name.startsWith('@') ? name.replace('/', path.sep) : name;
  for (const root of SOURCES) {
    const candidate = path.join(root, rel);
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
  }
  return null;
}

function robocopy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const r = spawnSync(
    'robocopy',
    [from, to, '/E', '/XO', '/NFL', '/NDL', '/NJH', '/NJS', '/nc', '/ns', '/np'],
    { encoding: 'utf8' },
  );
  // robocopy: 0-7 success
  return (r.status ?? 1) < 8;
}

fs.mkdirSync(DEST_NM, { recursive: true });

const missing = [];
let copied = 0;
let skipped = 0;

for (const name of names) {
  const rel = name.startsWith('@') ? name.replace('/', path.sep) : name;
  const destPkg = path.join(DEST_NM, rel, 'package.json');
  if (fs.existsSync(destPkg)) {
    skipped++;
    continue;
  }
  const from = findPackage(name);
  if (!from) {
    missing.push(name);
    continue;
  }
  const to = path.join(DEST_NM, rel);
  process.stdout.write(`copy ${name} ... `);
  const ok = robocopy(from, to);
  console.log(ok ? 'ok' : 'fail');
  if (ok) copied++;
  else missing.push(name);
}

// Also copy common transitive peer helpers if missing
for (const extra of [
  '@types/react',
  '@types/react-dom',
  '@types/node',
  'csstype',
  'tslib',
  'use-sync-external-store',
  'react-style-singleton',
  'react-remove-scroll',
  'get-nonce',
  'aria-hidden',
  'detect-node-es',
]) {
  const rel = extra.startsWith('@') ? extra.replace('/', path.sep) : extra;
  if (fs.existsSync(path.join(DEST_NM, rel, 'package.json'))) continue;
  const from = findPackage(extra);
  if (!from) continue;
  robocopy(from, path.join(DEST_NM, rel));
}

const report = { copied, skipped, missing };
fs.writeFileSync(
  path.join(DEST, 'scripts/copy-deps-report.json'),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
