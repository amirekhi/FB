/**
 * Lazy-load KaTeX (+ CSS) only when formula/math UI needs to render.
 * Avoid static `import 'katex'` from table/detail paths.
 */
export type KatexModule = typeof import('katex').default;

let katexPromise: Promise<KatexModule> | null = null;

export function loadKatex(): Promise<KatexModule> {
  if (!katexPromise) {
    katexPromise = Promise.all([
      import('katex'),
      import('katex/dist/katex.min.css'),
    ]).then(([mod]) => mod.default);
  }
  return katexPromise;
}

export type RenderKatexOptions = {
  throwOnError?: boolean;
  strict?: boolean | 'ignore' | 'warn' | 'error';
  displayMode?: boolean;
};

export async function renderKatexToString(
  tex: string,
  options: RenderKatexOptions = {},
): Promise<string> {
  const katex = await loadKatex();
  return katex.renderToString(tex, {
    throwOnError: options.throwOnError ?? false,
    strict: options.strict ?? false,
    displayMode: options.displayMode ?? false,
  });
}
