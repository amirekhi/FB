import type {
  GitJsonPatchDocument,
  GitJsonPatchHunk,
  MarkdownDiffApprovalItem,
  MarkdownDiffChangeRecord,
} from '../types/markdown-git-json-patch';

function hunkKind(hunk: GitJsonPatchHunk): MarkdownDiffChangeRecord['kind'] {
  if (hunk.change_kind) return hunk.change_kind;
  const hasDelete = hunk.lines.some((l) => l.op === 'delete');
  const hasAdd = hunk.lines.some((l) => l.op === 'add');
  if (hasDelete && hasAdd) return 'replace';
  if (hasAdd) return 'insert';
  return 'delete';
}

function hunkOldText(hunk: GitJsonPatchHunk): string {
  return hunk.lines
    .filter((l) => l.op === 'delete')
    .map((l) => l.text)
    .join('\n');
}

function hunkNewText(hunk: GitJsonPatchHunk): string {
  return hunk.lines
    .filter((l) => l.op === 'add')
    .map((l) => l.text)
    .join('\n');
}

function hunkId(hunk: GitJsonPatchHunk, index: number): string {
  if (hunk.change_id) return hunk.change_id;
  return `hunk-${hunk.old_start}-${hunk.new_start}-${index}`;
}

/**
 * True when snippets refer to the same edit — exact or near-equal only.
 * Avoid `includes` on short fragments (e.g. a name matching inside a long line),
 * which was collapsing whole-line hunks into tiny insert cards.
 */
function textsCorrespond(a: string, b: string): boolean {
  const left = a.trim();
  const right = b.trim();
  if (!left || !right) return false;
  if (left === right) return true;

  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  // Allow a longer hunk to contain a shorter Milkdown chunk only when the short
  // text is a substantial portion of the long one (not a 5-char name in a 200-char line).
  if (shorter.length < 12) return false;
  if (shorter.length / longer.length < 0.45) return false;
  return longer.includes(shorter);
}

/** Whether a git-style change record corresponds to a Milkdown approval chunk. */
export function approvalItemMatchesRecord(
  item: MarkdownDiffApprovalItem,
  record: MarkdownDiffChangeRecord,
): boolean {
  if (record.id === item.id) return true;

  const oldMatch = textsCorrespond(record.oldText, item.oldText);
  const newMatch = textsCorrespond(record.newText, item.newText);

  // Kind-compatible matching only — never pair an insert with a delete/replace via substring.
  if (record.kind === 'insert' && item.kind === 'insert') return newMatch;
  if (record.kind === 'delete' && item.kind === 'delete') return oldMatch;
  if (record.kind === 'replace' && item.kind === 'replace') {
    return (oldMatch && newMatch) || (oldMatch && !item.newText.trim()) || (newMatch && !item.oldText.trim());
  }
  // Milkdown sometimes reports replace as delete+insert siblings; allow one-sided match
  // only when the record is replace and the item covers that side fully.
  if (record.kind === 'replace' && item.kind === 'delete') return oldMatch;
  if (record.kind === 'replace' && item.kind === 'insert') return newMatch;
  if (item.kind === 'replace' && record.kind === 'delete') return oldMatch;
  if (item.kind === 'replace' && record.kind === 'insert') return newMatch;
  return false;
}

export function sortChangeRecords(records: MarkdownDiffChangeRecord[]): MarkdownDiffChangeRecord[] {
  return [...records].sort((a, b) => {
    const aLine = a.oldLine ?? a.newLine ?? 0;
    const bLine = b.oldLine ?? b.newLine ?? 0;
    return aLine - bLine;
  });
}

export function buildChangeRecordsFromGitPatch(
  patch: GitJsonPatchDocument,
  options: { changedBy: string; changedAt: string },
): MarkdownDiffChangeRecord[] {
  const records: MarkdownDiffChangeRecord[] = [];

  for (const change of patch.changes) {
    if (change.type === 'file_add') {
      records.push({
        id: 'file-add',
        kind: 'insert',
        oldText: '',
        newText: change.content,
        newLine: 1,
        changedBy: options.changedBy,
        changedAt: options.changedAt,
        reviewStatus: 'pending',
      });
      continue;
    }

    if (change.type === 'file_delete') {
      records.push({
        id: 'file-delete',
        kind: 'delete',
        oldText: patch.base.label ?? 'document',
        newText: '',
        oldLine: 1,
        changedBy: options.changedBy,
        changedAt: options.changedAt,
        reviewStatus: 'pending',
      });
      continue;
    }

    change.hunks.forEach((hunk, index) => {
      records.push({
        id: hunkId(hunk, index),
        kind: hunkKind(hunk),
        oldText: hunkOldText(hunk),
        newText: hunkNewText(hunk),
        oldLine: hunk.old_start,
        newLine: hunk.new_start,
        changedBy: options.changedBy,
        changedAt: options.changedAt,
        reviewStatus: 'pending',
      });
    });
  }

  return sortChangeRecords(records);
}

/**
 * Prefer Milkdown approval chunks for the change cards — they match the Accept/Reject
 * highlights and avoid Crepe serializer line-noise that inflates raw git hunks.
 * Preserves review status from prior records when the same edit is still present.
 */
export function buildChangeRecordsFromApprovalItems(
  items: MarkdownDiffApprovalItem[],
  previous: MarkdownDiffChangeRecord[],
  options: {
    changedBy: string;
    changedAt: string;
    baselineMarkdown?: string;
    currentMarkdown?: string;
  },
): MarkdownDiffChangeRecord[] {
  const records: MarkdownDiffChangeRecord[] = items.map((item) => {
    const prior = previous.find((record) => approvalItemMatchesRecord(item, record));
    return {
      id: item.id,
      kind: item.kind,
      oldText: item.oldText,
      newText: item.newText,
      oldLine: options.baselineMarkdown
        ? findSnippetLine(options.baselineMarkdown, item.oldText)
        : undefined,
      newLine: options.currentMarkdown
        ? findSnippetLine(options.currentMarkdown, item.newText)
        : undefined,
      changedBy: prior?.changedBy || options.changedBy,
      changedAt: prior?.changedAt || options.changedAt,
      reviewStatus: prior?.reviewStatus ?? ('pending' as const),
      reviewedBy: prior?.reviewedBy,
      reviewedAt: prior?.reviewedAt,
      source: item.source ?? prior?.source,
      aiMode: item.aiMode ?? prior?.aiMode,
    };
  });

  // Keep already-reviewed records that Milkdown no longer lists (accepted/rejected applied).
  for (const prior of previous) {
    if (prior.reviewStatus === 'pending') continue;
    const stillListed = records.some((record) => approvalItemMatchesRecord(
      {
        id: prior.id,
        index: 0,
        kind: prior.kind,
        title: '',
        summary: '',
        oldText: prior.oldText,
        newText: prior.newText,
        fromA: 0,
        toA: 0,
        fromB: 0,
        toB: 0,
      },
      record,
    ) || record.id === prior.id);
    if (stillListed) continue;
    records.push(prior);
  }

  return sortChangeRecords(records);
}

/** Overlay live Milkdown approval chunks onto git-json-patch records. */
export function mergeApprovalItemsIntoChangeRecords(
  records: MarkdownDiffChangeRecord[],
  items: MarkdownDiffApprovalItem[],
  options: {
    changedBy: string;
    changedAt: string;
    baselineMarkdown?: string;
    currentMarkdown?: string;
  },
): MarkdownDiffChangeRecord[] {
  // Prefer Milkdown chunks when available — they match Accept/Reject highlights and
  // avoid Crepe serializer line-noise that inflates raw git hunk counts.
  if (items.length > 0) {
    return buildChangeRecordsFromApprovalItems(items, records, options);
  }
  return sortChangeRecords(records);
}

export function applyReviewToMatchingRecords(
  records: MarkdownDiffChangeRecord[],
  item: MarkdownDiffApprovalItem,
  status: 'accepted' | 'rejected',
  reviewedBy: string,
  reviewedAt: string,
): MarkdownDiffChangeRecord[] {
  let matched = false;

  const next = records.map((record) => {
    if (!approvalItemMatchesRecord(item, record)) return record;
    matched = true;
    return {
      ...record,
      reviewStatus: status,
      reviewedBy,
      reviewedAt,
    };
  });

  if (matched) return next;

  return sortChangeRecords([
    ...next,
    {
      id: item.id,
      kind: item.kind,
      oldText: item.oldText,
      newText: item.newText,
      changedBy: reviewedBy,
      changedAt: reviewedAt,
      reviewStatus: status,
      reviewedBy,
      reviewedAt,
      source: item.source,
      aiMode: item.aiMode,
    },
  ]);
}

function findSnippetLine(markdown: string, snippet: string): number | undefined {
  const trimmed = snippet.trim();
  if (!trimmed) return undefined;

  const lines = markdown.split('\n');
  const firstLine = trimmed.split('\n')[0]?.trim();
  if (!firstLine) return undefined;

  const exact = lines.findIndex((line) => line === firstLine);
  if (exact >= 0) return exact + 1;

  const partial = lines.findIndex((line) => line.includes(firstLine));
  return partial >= 0 ? partial + 1 : undefined;
}

export function formatDiffChangeTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
