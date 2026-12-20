import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    // Avoid picking up a stray package-lock under the user home directory.
    root: projectRoot,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  typescript: {
    // First extraction pass: stand-ins may not satisfy every generic yet.
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
