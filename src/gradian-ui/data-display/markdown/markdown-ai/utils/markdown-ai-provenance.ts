import type { MarkdownAiMenuMode } from '../types/markdown-ai.types';

export type MarkdownAiProvenanceEntry = {
  id: string;
  menuMode: MarkdownAiMenuMode;
  oldText: string;
  newText: string;
  createdAt: string;
};

function normalizeText(value: string): string {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim();
}

let entries: MarkdownAiProvenanceEntry[] = [];
let pendingMode: MarkdownAiMenuMode | null = null;
let sequence = 0;

/** Clear session provenance (tests). */
export function clearMarkdownAiProvenance(): void {
  entries = [];
  pendingMode = null;
  sequence = 0;
}

export function getMarkdownAiProvenanceEntries(): readonly MarkdownAiProvenanceEntry[] {
  return entries;
}

/** Active Crepe AI menu mode while streaming / pending diff review. */
export function getPendingMarkdownAiMode(): MarkdownAiMenuMode | null {
  return pendingMode;
}

export function setPendingMarkdownAiMode(mode: MarkdownAiMenuMode | null): void {
  pendingMode = mode;
}

/**
 * Record a completed AI rewrite for Diff Review badge matching.
 * Newest entries are matched first.
 */
export function recordMarkdownAiEdit(input: {
  menuMode: MarkdownAiMenuMode;
  oldText: string;
  newText: string;
}): MarkdownAiProvenanceEntry {
  sequence += 1;
  const entry: MarkdownAiProvenanceEntry = {
    id: `ai-edit-${sequence}`,
    menuMode: input.menuMode,
    oldText: String(input.oldText || ''),
    newText: String(input.newText || ''),
    createdAt: new Date().toISOString(),
  };
  entries = [entry, ...entries].slice(0, 100);
  return entry;
}

export function matchMarkdownAiEdit(input: {
  oldText: string;
  newText: string;
}): MarkdownAiProvenanceEntry | null {
  const oldNorm = normalizeText(input.oldText);
  const newNorm = normalizeText(input.newText);
  if (!oldNorm && !newNorm) return null;

  for (const entry of entries) {
    const entryOld = normalizeText(entry.oldText);
    const entryNew = normalizeText(entry.newText);

    const oldExact = Boolean(oldNorm) && oldNorm === entryOld;
    const newExact = Boolean(newNorm) && newNorm === entryNew;
    if (oldExact && newExact) return entry;
    if (oldExact && !entryNew) return entry;
    if (newExact && !entryOld) return entry;

    const oldContains =
      Boolean(oldNorm) &&
      Boolean(entryOld) &&
      (oldNorm.includes(entryOld) || entryOld.includes(oldNorm));
    const newContains =
      Boolean(newNorm) &&
      Boolean(entryNew) &&
      (newNorm.includes(entryNew) || entryNew.includes(newNorm));
    if (oldContains && newContains) return entry;
    if (newContains && !entryOld && !oldNorm) return entry;
    if (oldContains && !entryNew && !newNorm) return entry;
  }

  return null;
}
