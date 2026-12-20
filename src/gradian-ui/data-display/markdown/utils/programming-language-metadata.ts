export interface ProgrammingLanguageInfo {
  /** Slug passed to CodeViewer (`ts`, `tsx`, …). */
  codeViewerSlug: string;
  /** Language tag for markdown fenced code blocks (`typescript`, `javascript`, …). */
  markdownFenceLanguage: string;
  /** Human-readable label for headings and CodeViewer title. */
  label: string;
}

const EXTENSION_LANGUAGE_MAP: Record<string, ProgrammingLanguageInfo> = {
  '.tsx': { codeViewerSlug: 'tsx', markdownFenceLanguage: 'tsx', label: 'TSX' },
  '.jsx': { codeViewerSlug: 'jsx', markdownFenceLanguage: 'jsx', label: 'JSX' },
  '.ts': { codeViewerSlug: 'ts', markdownFenceLanguage: 'typescript', label: 'TypeScript' },
  '.js': { codeViewerSlug: 'js', markdownFenceLanguage: 'javascript', label: 'JavaScript' },
  '.mjs': { codeViewerSlug: 'js', markdownFenceLanguage: 'javascript', label: 'JavaScript' },
  '.cjs': { codeViewerSlug: 'js', markdownFenceLanguage: 'javascript', label: 'JavaScript' },
  '.py': { codeViewerSlug: 'python', markdownFenceLanguage: 'python', label: 'Python' },
  '.go': { codeViewerSlug: 'go', markdownFenceLanguage: 'go', label: 'Go' },
  '.rs': { codeViewerSlug: 'rust', markdownFenceLanguage: 'rust', label: 'Rust' },
  '.java': { codeViewerSlug: 'java', markdownFenceLanguage: 'java', label: 'Java' },
  '.sql': { codeViewerSlug: 'sql', markdownFenceLanguage: 'sql', label: 'SQL' },
  '.c': { codeViewerSlug: 'c', markdownFenceLanguage: 'c', label: 'C' },
  '.h': { codeViewerSlug: 'c', markdownFenceLanguage: 'c', label: 'C' },
  '.cpp': { codeViewerSlug: 'cpp', markdownFenceLanguage: 'cpp', label: 'C++' },
  '.cc': { codeViewerSlug: 'cpp', markdownFenceLanguage: 'cpp', label: 'C++' },
  '.sh': { codeViewerSlug: 'bash', markdownFenceLanguage: 'bash', label: 'Bash' },
  '.bash': { codeViewerSlug: 'bash', markdownFenceLanguage: 'bash', label: 'Bash' },
};

export const DEFAULT_PROGRAMMING_LANGUAGE: ProgrammingLanguageInfo = {
  codeViewerSlug: 'ts',
  markdownFenceLanguage: 'typescript',
  label: 'TypeScript',
};

const FENCE_LANGUAGE_LOOKUP: Record<string, ProgrammingLanguageInfo> = Object.values(
  EXTENSION_LANGUAGE_MAP,
).reduce<Record<string, ProgrammingLanguageInfo>>((acc, info) => {
  acc[info.markdownFenceLanguage] = info;
  acc[info.codeViewerSlug] = info;
  return acc;
}, {});

function fileExtension(sourceFile: string): string {
  const normalized = sourceFile.replace(/\\/g, '/').trim();
  const base = normalized.split('/').pop() ?? normalized;
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot).toLowerCase() : '';
}

/** Resolve language metadata from a source file path. */
export function resolveProgrammingLanguageFromPath(sourceFile: string): ProgrammingLanguageInfo {
  return EXTENSION_LANGUAGE_MAP[fileExtension(sourceFile)] ?? DEFAULT_PROGRAMMING_LANGUAGE;
}

/** Map a markdown fence language tag to CodeViewer / display metadata. */
export function resolveProgrammingLanguageFromFence(fenceLanguage: string): ProgrammingLanguageInfo {
  const normalized = fenceLanguage.trim().toLowerCase();
  return FENCE_LANGUAGE_LOOKUP[normalized] ?? {
    codeViewerSlug: normalized,
    markdownFenceLanguage: normalized,
    label: normalized.charAt(0).toUpperCase() + normalized.slice(1),
  };
}
