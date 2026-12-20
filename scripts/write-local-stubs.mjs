import fs from 'node:fs';
import path from 'node:path';

const NM = path.resolve('node_modules');

function writePkg(name, files) {
  const rel = name.startsWith('@') ? name.replace('/', path.sep) : name;
  const dir = path.join(NM, rel);
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, content] of Object.entries(files)) {
    const abs = path.join(dir, file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
  console.log('stubbed', name);
}

// @tanstack/react-query and react-day-picker are real packages (see scripts/fetch-npm-tarball.mjs); never stub them.

writePkg('echarts', {
  'package.json': JSON.stringify({ name: 'echarts', version: '0.0.0-local-stub', main: 'index.js' }, null, 2),
  'index.js': `export default { init(){ return { setOption(){}, resize(){}, dispose(){} }; } };\nexport function init(){ return { setOption(){}, resize(){}, dispose(){} }; }\n`,
});

writePkg('recharts', {
  'package.json': JSON.stringify({ name: 'recharts', version: '0.0.0-local-stub', main: 'index.js' }, null, 2),
  'index.js': `
import React from 'react';
const Box = (p) => React.createElement('div', p, p.children);
export const ResponsiveContainer = Box;
export const LineChart = Box; export const Line = Box;
export const BarChart = Box; export const Bar = Box;
export const XAxis = Box; export const YAxis = Box;
export const Tooltip = Box; export const Legend = Box;
export const CartesianGrid = Box; export const PieChart = Box; export const Pie = Box; export const Cell = Box;
`,
});

writePkg('react-syntax-highlighter', {
  'package.json': JSON.stringify({ name: 'react-syntax-highlighter', version: '0.0.0-local-stub', main: 'index.js' }, null, 2),
  'index.js': `
import React from 'react';
export default function SyntaxHighlighter({ children }) {
  return React.createElement('pre', null, children);
}
export const Prism = SyntaxHighlighter;
`,
  'dist/esm/styles/prism/index.js': `export const oneDark = {}; export const oneLight = {};\n`,
});

writePkg('@base-ui/react', {
  'package.json': JSON.stringify({ name: '@base-ui/react', version: '0.0.0-local-stub', main: 'index.js' }, null, 2),
  'index.js': `
import React from 'react';
const Passthrough = ({ children, ...rest }) => React.createElement('div', rest, children);
export const Popover = { Root: Passthrough, Trigger: Passthrough, Portal: Passthrough, Positioner: Passthrough, Popup: Passthrough };
export const Menu = Popover;
export const Select = Popover;
export const Dialog = Popover;
`,
});

console.log('local stubs written');
