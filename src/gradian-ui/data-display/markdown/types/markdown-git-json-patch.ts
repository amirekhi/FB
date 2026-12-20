/** git-json-patch/v1 adapted for a single markdown document comparison */

export type GitJsonPatchLineOp = 'context' | 'add' | 'delete';

export interface GitJsonPatchLine {
  op: GitJsonPatchLineOp;
  old_line?: number;
  new_line?: number;
  text: string;
}

export interface GitJsonPatchHunk {
  old_start: number;
  old_count: number;
  new_start: number;
  new_count: number;
  lines: GitJsonPatchLine[];
  /** Links hunk to sidebar approval item when exported from diff review */
  change_id?: string;
  change_title?: string;
  change_kind?: MarkdownDiffApprovalItem['kind'];
}

export type GitJsonPatchChangeType =
  | 'file_modify'
  | 'file_add'
  | 'file_delete';

export interface GitJsonPatchFileModify {
  type: 'file_modify';
  path: string;
  old_mode?: string;
  new_mode?: string;
  hunks: GitJsonPatchHunk[];
}

export interface GitJsonPatchFileAdd {
  type: 'file_add';
  path: string;
  mode?: string;
  content: string;
}

export interface GitJsonPatchFileDelete {
  type: 'file_delete';
  path: string;
  old_mode?: string;
}

export type GitJsonPatchChange =
  | GitJsonPatchFileModify
  | GitJsonPatchFileAdd
  | GitJsonPatchFileDelete;

export interface GitJsonPatchDocument {
  schema_version: 'git-json-patch/v1';
  base: {
    path: string;
    label?: string;
  };
  target?: {
    path: string;
    label?: string;
  };
  changes: GitJsonPatchChange[];
  apply_options?: {
    verify_base_commit?: boolean;
    verify_old_sha?: boolean;
    allow_fuzzy_context?: boolean;
    preserve_file_modes?: boolean;
    on_conflict?: 'fail' | 'skip';
  };
}

export interface MarkdownDiffApprovalItem {
  id: string;
  /** Index in Milkdown pending changes (for accept/reject commands) */
  index: number;
  kind: 'insert' | 'delete' | 'replace';
  title: string;
  summary: string;
  /** Full removed text in baseline document */
  oldText: string;
  /** Full inserted text in target document */
  newText: string;
  fromA: number;
  toA: number;
  fromB: number;
  toB: number;
  /** When set, change originated from Crepe markdown AI. */
  source?: 'ai' | 'user';
  /** Menu-level AI mode (improve/grammar/…). */
  aiMode?: string;
}

export type MarkdownDiffChangeReviewStatus = 'pending' | 'accepted' | 'rejected';

/** Insight card for the differences dialog */
export interface MarkdownDiffChangeRecord {
  id: string;
  kind: 'insert' | 'delete' | 'replace';
  oldText: string;
  newText: string;
  oldLine?: number;
  newLine?: number;
  changedBy: string;
  changedAt: string;
  reviewStatus: MarkdownDiffChangeReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  source?: 'ai' | 'user';
  aiMode?: string;
}
