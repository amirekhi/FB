/**
 * Offline-friendly: download npm package tarballs via HTTPS and extract into node_modules.
 * Usage: node agent-tools/fetch-npm-tarball.mjs <name>@<version> [<name>@<version> ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(process.cwd());
const TMP = path.join(ROOT, '.tmp-pkgs');
const NM = path.join(ROOT, 'node_modules');

function parseSpec(spec) {
  const at = spec.lastIndexOf('@');
  if (at <= 0) throw new Error(`Expected name@version, got ${spec}`);
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

function tarballUrl(name, version) {
  if (name.startsWith('@')) {
    const bare = name.split('/')[1];
    return `https://registry.npmjs.org/${name}/-/${bare}-${version}.tgz`;
  }
  return `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          file.close();
          fs.unlinkSync(dest);
          return download(res.headers.location, dest).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on('finish', () => file.close(() => resolve()));
      })
      .on('error', reject);
  });
}

function installOne(name, version) {
  fs.mkdirSync(TMP, { recursive: true });
  const safe = name.replace(/[@/]/g, '_');
  const tgz = path.join(TMP, `${safe}-${version}.tgz`);
  const extract = path.join(TMP, `extract_${safe}_${version}`);
  const url = tarballUrl(name, version);
  console.log('GET', url);
  return download(url, tgz).then(() => {
    fs.rmSync(extract, { recursive: true, force: true });
    fs.mkdirSync(extract, { recursive: true });
    execFileSync('tar', ['-xzf', tgz, '-C', extract], { stdio: 'inherit' });
    const pkgDir = path.join(extract, 'package');
    const target = path.join(NM, ...name.split('/'));
    fs.rmSync(target, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.renameSync(pkgDir, target);
    console.log('installed', `${name}@${version}`);
  });
}

const specs = process.argv.slice(2);
if (specs.length === 0) {
  console.error('Usage: node agent-tools/fetch-npm-tarball.mjs name@version ...');
  process.exit(1);
}

for (const spec of specs) {
  const { name, version } = parseSpec(spec);
  await installOne(name, version);
}
