import fs from 'node:fs';
import path from 'node:path';

function stub(name, body) {
  const d = path.join('node_modules', '@tanstack', name);
  if (fs.existsSync(path.join(d, 'package.json'))) {
    console.log('exists', name);
    return;
  }
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(
    path.join(d, 'package.json'),
    JSON.stringify({
      name: `@tanstack/${name}`,
      version: '0.0.0-local-stub',
      main: 'index.js',
    }),
  );
  fs.writeFileSync(path.join(d, 'index.js'), body);
  console.log('stubbed', name);
}

stub(
  'react-table',
  `module.exports = {
  useReactTable: () => ({
    getHeaderGroups: () => [],
    getRowModel: () => ({ rows: [] }),
    getAllColumns: () => [],
  }),
  getCoreRowModel: () => () => ({}),
  getSortedRowModel: () => () => ({}),
  getFilteredRowModel: () => () => ({}),
  getPaginationRowModel: () => () => ({}),
  flexRender: (x, ctx) => (typeof x === 'function' ? x(ctx) : x),
};
`,
);

stub(
  'react-virtual',
  `module.exports = {
  useVirtualizer: () => ({
    getVirtualItems: () => [],
    getTotalSize: () => 0,
    measureElement: () => undefined,
  }),
};
`,
);
