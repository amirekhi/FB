import type {
  GitJsonPatchDocument,
  GitJsonPatchHunk,
  GitJsonPatchLine,
} from '../types/markdown-git-json-patch';
import { preprocessMarkdownForDiff } from './normalize-markdown-for-diff';

const DEFAULT_PATH = 'document.md';

type LineOp = 'equal' | 'insert' | 'delete';

interface LineDiffOp {
  op: LineOp;
  line: string;
}

/** Git-style line diff via longest common subsequence (Myers-style backtrack). */
function diffLinesLcs(oldLines: string[], newLines: string[]): LineDiffOp[] {
  const n = oldLines.length;
  const m = newLines.length;
  if (n === 0) {
    return newLines.map((line) => ({ op: 'insert' as const, line }));
  }
  if (m === 0) {
    return oldLines.map((line) => ({ op: 'delete' as const, line }));
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i]![j] = dp[i - 1]![j - 1]! + 1;
      } else {
        dp[i]![j] = Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
      }
    }
  }

  const stack: LineDiffOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      stack.push({ op: 'equal', line: oldLines[i - 1]! });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i]![j - 1]! >= dp[i - 1]![j]!)) {
      stack.push({ op: 'insert', line: newLines[j - 1]! });
      j--;
    } else {
      stack.push({ op: 'delete', line: oldLines[i - 1]! });
      i--;
    }
  }

  return stack.reverse();
}

function opsToHunks(ops: LineDiffOp[]): GitJsonPatchHunk[] {
  const hunks: GitJsonPatchHunk[] = [];
  let oldLine = 1;
  let newLine = 1;
  let i = 0;

  const flush = (lines: GitJsonPatchLine[], oStart: number, oCount: number, nStart: number, nCount: number) => {
    if (lines.length === 0) return;
    hunks.push({
      old_start: oStart,
      old_count: oCount,
      new_start: nStart,
      new_count: nCount,
      lines,
    });
  };

  while (i < ops.length) {
    if (ops[i]!.op === 'equal') {
      oldLine++;
      newLine++;
      i++;
      continue;
    }

    const hunkLines: GitJsonPatchLine[] = [];
    const oStart = oldLine;
    const nStart = newLine;
    let oCount = 0;
    let nCount = 0;

    while (i < ops.length && ops[i]!.op !== 'equal') {
      const op = ops[i]!;
      if (op.op === 'delete') {
        hunkLines.push({ op: 'delete', old_line: oldLine, text: op.line });
        oldLine++;
        oCount++;
      } else if (op.op === 'insert') {
        hunkLines.push({ op: 'add', new_line: newLine, text: op.line });
        newLine++;
        nCount++;
      }
      i++;
    }
    flush(hunkLines, oStart, oCount, nStart, nCount);
  }

  return hunks;
}

export function buildMarkdownGitJsonPatch(
  baselineMarkdown: string,
  currentMarkdown: string,
  options?: { path?: string; baseLabel?: string; targetLabel?: string },
): GitJsonPatchDocument {
  const path = options?.path ?? DEFAULT_PATH;
  const oldNorm = preprocessMarkdownForDiff(baselineMarkdown);
  const newNorm = preprocessMarkdownForDiff(currentMarkdown);

  if (!oldNorm.trim() && newNorm.trim()) {
    return {
      schema_version: 'git-json-patch/v1',
      base: { path, label: options?.baseLabel ?? 'initial' },
      target: { path, label: options?.targetLabel ?? 'current' },
      changes: [{ type: 'file_add', path, mode: '100644', content: newNorm }],
      apply_options: {
        verify_base_commit: false,
        verify_old_sha: false,
        allow_fuzzy_context: false,
        preserve_file_modes: true,
        on_conflict: 'fail',
      },
    };
  }

  if (oldNorm.trim() && !newNorm.trim()) {
    return {
      schema_version: 'git-json-patch/v1',
      base: { path, label: options?.baseLabel ?? 'initial' },
      target: { path, label: options?.targetLabel ?? 'current' },
      changes: [{ type: 'file_delete', path, old_mode: '100644' }],
      apply_options: {
        verify_base_commit: false,
        verify_old_sha: false,
        allow_fuzzy_context: false,
        preserve_file_modes: true,
        on_conflict: 'fail',
      },
    };
  }

  const oldLines = oldNorm.split('\n');
  const newLines = newNorm.split('\n');
  if (oldLines.length && oldLines[oldLines.length - 1] === '') oldLines.pop();
  if (newLines.length && newLines[newLines.length - 1] === '') newLines.pop();

  const ops = diffLinesLcs(oldLines, newLines);
  const hunks = opsToHunks(ops);

  return {
    schema_version: 'git-json-patch/v1',
    base: { path, label: options?.baseLabel ?? 'initial' },
    target: { path, label: options?.targetLabel ?? 'current' },
    changes:
      hunks.length > 0
        ? [
            {
              type: 'file_modify',
              path,
              old_mode: '100644',
              new_mode: '100644',
              hunks,
            },
          ]
        : [],
    apply_options: {
      verify_base_commit: false,
      verify_old_sha: false,
      allow_fuzzy_context: false,
      preserve_file_modes: true,
      on_conflict: 'fail',
    },
  };
}
