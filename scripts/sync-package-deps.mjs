import fs from 'node:fs';
import path from 'node:path';

const destPkgPath = path.resolve('package.json');
const srcPkgPath = path.resolve(
  '../../gradian-app/gradian-app/package.json',
);
const reportPath = path.resolve('scripts/extract-report.json');

const dest = JSON.parse(fs.readFileSync(destPkgPath, 'utf8'));
const src = JSON.parse(fs.readFileSync(srcPkgPath, 'utf8'));
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

const skip = new Set([
  'crypto',
  'fs',
  'path',
  'node:fs',
  'node:path',
  'hast',
  'mdast',
  'next',
  'react',
  'react-dom',
]);

const deps = { ...(dest.dependencies || {}) };
for (const name of report.packages) {
  if (skip.has(name)) continue;
  const ver =
    src.dependencies?.[name] ||
    src.devDependencies?.[name] ||
    null;
  if (ver) deps[name] = ver;
}

// Always useful for form builder surface
for (const name of [
  '@tanstack/react-table',
  'axios',
  '@hookform/resolvers',
  'react-hook-form',
  '@radix-ui/react-separator',
  '@radix-ui/react-navigation-menu',
  '@squircle/core',
  '@squircle/paint-polyfill',
  '@squircle/tailwindcss',
  'dompurify',
  'flag-icons',
  'jose',
  'bwip-js',
  'html-to-docx',
  'mammoth',
  'pdfjs-dist',
  'receiptline',
  'arabic-persian-reshaper',
  'echarts-for-react',
  'echarts-gl',
  'echarts-stat',
  '@base-ui/react',
]) {
  if (src.dependencies?.[name]) deps[name] = src.dependencies[name];
}

dest.dependencies = Object.fromEntries(
  Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)),
);

dest.devDependencies = {
  ...(dest.devDependencies || {}),
  '@tailwindcss/postcss': src.devDependencies?.['@tailwindcss/postcss'] || '^4.1.18',
  tailwindcss: src.devDependencies?.tailwindcss || dest.devDependencies?.tailwindcss,
};

dest.scripts = {
  ...dest.scripts,
  extract: 'node scripts/extract-form-builder.mjs',
  'extract:globals': 'node scripts/copy-globals.mjs',
};

fs.writeFileSync(destPkgPath, JSON.stringify(dest, null, 2) + '\n');
console.log('deps count', Object.keys(dest.dependencies).length);
