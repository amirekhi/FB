declare module 'rehype-katex' {
  import { Plugin } from 'unified';
  import { Root } from 'hast';

  interface RehypeKatexOptions {
    throwOnError?: boolean;
    errorColor?: string;
    macros?: Record<string, string>;
    colorIsTextColor?: boolean;
    fleqn?: boolean;
    leqno?: boolean;
    /** Passed to KaTeX; `false` silences LaTeX-faithfulness warnings (e.g. Unicode en dash in math). */
    strict?: boolean | 'warn' | 'ignore' | 'error';
  }

  const rehypeKatex: Plugin<[RehypeKatexOptions?], Root>;
  export default rehypeKatex;
}


