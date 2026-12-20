import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('src/app/api');

function write(rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  console.log('wrote', rel);
}

const okHandler = `import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok([]));
}

export async function POST() {
  return NextResponse.json(ok({}));
}
`;

const routes = [
  'schemas/clear-cache/route.ts',
  'schemas/clear-cache/all/route.ts',
  'schemas/bulk-fields/route.ts',
  'lookups/route.ts',
  'lookups/options/[id]/route.ts',
  'lookups/fetch/[id]/route.ts',
  'business-rules/[id]/route.ts',
  'business-rules/[id]/validate/route.ts',
  'system-features/manifest/route.ts',
  'auth/token/refresh/route.ts',
  'auth/view-as/route.ts',
  'data/[schema-id]/count/route.ts',
  'data/[schema-id]/hierarchy/route.ts',
  'data/[schema-id]/[id]/audit-trail/route.ts',
];

for (const r of routes) {
  if (r.includes('count')) {
    write(
      r,
      `import { NextRequest, NextResponse } from 'next/server';
import { listData, ok } from '@/lib/mock-store';

type Ctx = { params: Promise<{ 'schema-id': string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { 'schema-id': schemaId } = await ctx.params;
  return NextResponse.json(ok({ count: listData(schemaId).length }));
}
`,
    );
    continue;
  }
  if (r.includes('business-rules/[id]/route')) {
    write(
      r,
      `import { NextRequest, NextResponse } from 'next/server';
import { fail, listData, ok } from '@/lib/mock-store';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const rules = listData('business-rules');
  const row = rules.find((r) => String(r?.id) === id) ?? { id, values: {} };
  return NextResponse.json(ok(row));
}
`,
    );
    continue;
  }
  if (r.includes('validate')) {
    write(
      r,
      `import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function POST() {
  return NextResponse.json(ok({ valid: true }));
}
`,
    );
    continue;
  }
  if (r.includes('manifest')) {
    write(
      r,
      `import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok({ features: ['form-builder'] }));
}
`,
    );
    continue;
  }
  write(r, okHandler);
}

// attachments mock
write(
  'schemas/[id]/instances/[instance-id]/attachments/route.ts',
  `import { NextResponse } from 'next/server';
import { ok } from '@/lib/mock-store';

export async function GET() {
  return NextResponse.json(ok([]));
}

export async function POST() {
  return NextResponse.json(ok({
    id: 'mock-attachment',
    name: 'upload.bin',
    url: '/api/mock-files/upload.bin',
  }));
}
`,
);

write(
  'mock-files/[name]/route.ts',
  `import { NextRequest, NextResponse } from 'next/server';

type Ctx = { params: Promise<{ name: string }> };

export async function GET(_request: NextRequest, ctx: Ctx) {
  const { name } = await ctx.params;
  return new NextResponse(\`mock file: \${name}\`, {
    headers: { 'Content-Type': 'text/plain' },
  });
}
`,
);

console.log('done');
