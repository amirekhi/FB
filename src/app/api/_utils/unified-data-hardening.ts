import { NextRequest } from 'next/server';

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const MAX_DEPTH = 25;

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

export function hardenInputPayload<T = unknown>(input: T, depth = 0): T {
  if (depth > MAX_DEPTH) {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => hardenInputPayload(item, depth + 1)) as T;
  }

  if (!isPlainObject(input)) {
    return input;
  }

  const hardened: Record<string, unknown> = Object.create(null);
  for (const [key, value] of Object.entries(input)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    hardened[key] = hardenInputPayload(value, depth + 1);
  }
  return hardened as T;
}

export async function readAndHardenJson<T = unknown>(request: NextRequest): Promise<T> {
  const parsed = (await request.json()) as T;
  return hardenInputPayload(parsed);
}

