#!/usr/bin/env node
// Pins every dependency shared with gradian-app to the exact version gradian-app's
// lockfile resolved, copies its overrides, and seeds our lockfile from its lockfile
// so transitive versions match too. Run `npm install` afterwards.
import fs from 'node:fs';
import path from 'node:path';

const here = process.cwd();
const upstream = path.resolve(process.argv[2] ?? path.join(here, '..', '..', 'gradian-app', 'gradian-app'));

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const ourPkg = readJson(path.join(here, 'package.json'));
const upPkg = readJson(path.join(upstream, 'package.json'));
const upLock = readJson(path.join(upstream, 'package-lock.json'));

const resolved = (name) => upLock.packages?.[`node_modules/${name}`]?.version;
const upSpec = (name) => upPkg.dependencies?.[name] ?? upPkg.devDependencies?.[name];

const changes = [];
for (const field of ['dependencies', 'devDependencies']) {
  for (const [name, spec] of Object.entries(ourPkg[field] ?? {})) {
    const u = upSpec(name);
    if (!u) continue;
    // URL / tarball / alias specs and overridden packages (npm requires the direct spec to
    // match the override) are copied verbatim; semver ranges are pinned to the locked version.
    const verbatim = /^(https?:|git|file:|npm:)/.test(u) || Object.hasOwn(upPkg.overrides ?? {}, name);
    const next = verbatim ? u : resolved(name) ?? u;
    if (next !== spec) {
      ourPkg[field][name] = next;
      changes.push(`${name}: ${spec} -> ${next}`);
    }
  }
}
if (upPkg.overrides) ourPkg.overrides = upPkg.overrides;

fs.writeFileSync(path.join(here, 'package.json'), `${JSON.stringify(ourPkg, null, 2)}\n`);
fs.copyFileSync(path.join(upstream, 'package-lock.json'), path.join(here, 'package-lock.json'));
console.log(changes.join('\n'));
console.log(`${changes.length} dependency specs aligned; lockfile seeded from ${upstream}`);
