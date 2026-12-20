import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const drop = [
  'aframe',
  'react-force-graph-2d',
  'react-force-graph-3d',
  'three',
  'maplibre-gl',
  'ogl',
  'dotted-map',
  'ioredis',
  'echarts-gl',
  'html-to-docx',
  'mammoth',
  'pdfjs-dist',
  'bwip-js',
  'receiptline',
  'arabic-persian-reshaper',
];
for (const d of drop) delete pkg.dependencies[d];
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
console.log('deps', Object.keys(pkg.dependencies).length);
