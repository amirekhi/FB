// Copies gradian-app's globals.css into this app, minus the intro-page import (not extracted).
// Usage: node agent-tools/copy-globals.mjs [path-to-gradian-app]
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const upstream = path.resolve(process.argv[2] ?? path.join(root, '..', '..', 'gradian-app', 'gradian-app'));
const src = path.join(upstream, 'src', 'app', 'globals.css');
const dst = path.join(root, 'src', 'app', 'globals.css');
let css = fs.readFileSync(src, 'utf8');
css = css.replace(
  /@import\s+"\.\.\/gradian-ui\/layout\/intro\/pitch\/intro-gradian\.css";\r?\n/,
  '',
);
fs.writeFileSync(dst, css);
console.log('wrote', dst, 'len', css.length);
