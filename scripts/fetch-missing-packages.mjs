/**
 * Download missing packages from registry.npmjs.org as tarballs and extract.
 * Avoids hung npm CLI / sandbox cache issues.
 */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';

const DEST = path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/gradian-form-builder');
const DEST_NM = path.join(DEST, 'node_modules');
const TMP = path.join(DEST, '.pkg-tmp');

const pkg = JSON.parse(fs.readFileSync(path.join(DEST, 'package.json'), 'utf8'));
const wanted = [
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys(pkg.devDependencies || {}),
];

function exists(name) {
  const rel = name.startsWith('@') ? name.replace('/', path.sep) : name;
  return fs.existsSync(path.join(DEST_NM, rel, 'package.json'));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { Accept: 'application/json' } }, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          getJson(res.headers.location).then(resolve, reject);
          return;
        }
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

async function download(url, file) {
  await new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          download(res.headers.location, file).then(resolve, reject);
          return;
        }
        const out = createWriteStream(file);
        res.pipe(out);
        out.on('finish', () => out.close(resolve));
        out.on('error', reject);
      })
      .on('error', reject);
  });
}

function resolveVersion(range) {
  if (!range) return 'latest';
  if (/^\d/.test(range) || range.startsWith('=')) return range.replace(/^[^\d]*/, '');
  // ^1.2.3 -> use latest matching via dist-tags latest for speed
  return 'latest';
}

fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(DEST_NM, { recursive: true });

const missing = wanted.filter((n) => !exists(n));
console.log('missing', missing.length, missing);

for (const name of missing) {
  const range =
    pkg.dependencies?.[name] || pkg.devDependencies?.[name] || 'latest';
  const encoded = name.replace('/', '%2F');
  console.log('fetch meta', name);
  const meta = await getJson(`https://registry.npmjs.org/${encoded}`);
  let version = meta['dist-tags']?.latest;
  if (range && meta.versions?.[range.replace(/^\^/, '').replace(/^~/, '')]) {
    version = range.replace(/^\^/, '').replace(/^~/, '');
  }
  // Prefer exact if range is pinned
  if (/^\d+\.\d+\.\d+/.test(range)) version = range.match(/^\d+\.\d+\.\d+[^ ]*/)?.[0] || version;
  const verMeta = meta.versions?.[version];
  if (!verMeta?.dist?.tarball) {
    console.error('no tarball for', name, version);
    continue;
  }
  const tgz = path.join(TMP, `${name.replace('/', '-')}-${version}.tgz`);
  console.log('download', verMeta.dist.tarball);
  await download(verMeta.dist.tarball, tgz);
  const extractDir = path.join(TMP, `extract-${name.replace('/', '-')}`);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });
  execFileSync('tar', ['-xzf', tgz, '-C', extractDir], { stdio: 'inherit' });
  const pkgDir = path.join(extractDir, 'package');
  const rel = name.startsWith('@') ? name.replace('/', path.sep) : name;
  const target = path.join(DEST_NM, rel);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.renameSync(pkgDir, target);
  console.log('installed', name, version);
}

console.log('done');
