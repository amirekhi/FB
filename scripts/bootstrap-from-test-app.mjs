/**
 * Bootstrap node_modules by copying packages from test-app (has a working Next).
 */
import fs from 'node:fs';
import path from 'node:path';

const DEST = path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/gradian-form-builder');
const SRC = path.resolve('C:/Users/Ekhteraeia/GRADIAN_PROJECTS/test-app/node_modules');
const DEST_NM = path.join(DEST, 'node_modules');

if (!fs.existsSync(SRC)) {
  console.error('test-app node_modules missing');
  process.exit(1);
}

if (fs.existsSync(DEST_NM)) {
  console.log('Renaming incomplete node_modules aside...');
  const bak = path.join(DEST, `node_modules.bak-${Date.now()}`);
  try {
    fs.renameSync(DEST_NM, bak);
    console.log('renamed to', bak);
  } catch (e) {
    console.error('rename failed:', e.message);
    process.exit(1);
  }
}

console.log('Copying test-app node_modules...');
fs.cpSync(SRC, DEST_NM, { recursive: true, force: true });
console.log('copy done');
console.log('next pkg?', fs.existsSync(path.join(DEST_NM, 'next/package.json')));
