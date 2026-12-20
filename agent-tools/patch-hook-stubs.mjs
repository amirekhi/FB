#!/usr/bin/env node
/**
 * Give hook stand-ins a return value shaped like the real hook instead of
 * `Stub` (which returns null and crashes callers that destructure the result).
 * Third-app features are reported as disabled / empty. Idempotent.
 *
 *   node agent-tools/patch-hook-stubs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(import.meta.dirname, '..', 'src');
const MARKER = 'AUTO-GENERATED stand-in';

const noop = '() => {}';
const asyncNoop = 'async () => {}';

/** hook name -> JS expression for the constant value the hook returns. */
const HOOK_RETURNS = {
  useTimesheetsForEntity: `{ onTimesheets: undefined, timesheetsLabel: undefined, timesheetsDialog: null }`,
  useAttachmentsForEntity: `{ onAttachments: undefined, attachmentsLabel: undefined, attachmentsDialog: null }`,
  useUserProfile: `{ profile: null, data: null, loading: false, isLoading: false, error: null, refetch: ${noop} }`,
  useRoleLabels: `{}`,
  useProcessFlowRecordEditAccess: `{ contextData: null, contextLoading: false, contextError: null, reloadContext: ${noop}, canEdit: true, readOnly: false, flowLockReason: null, activeContentTypeId: null, flowDrivenContentType: false, canSend: false, hasOpenHumanTask: false }`,
  useProcessFlowCanSend: `{ contextData: null, canSend: false, reloadContext: ${noop}, loading: false, error: null }`,
  useProcessFlowStepDetailDrawer: `{ openStepDetailForActivity: ${noop}, stepDetailDrawer: null, isStepDetailOpen: false }`,
  useProcessFlowRequeueEllipsisProps: `{}`,
  useApprovalToPostLevelFilter: `{ allowedIds: null, isLoading: false, restrictOptions: false }`,
  useProcessFlowEligibilityBootstrap: `undefined`,
  useEnsureProcessFlowEligibility: `undefined`,
  useProcessFlowEligibleSchemaIds: `new Set()`,
  useProcessFlowEligibilityLoaded: `true`,
  useIsProcessFlowEligible: `false`,
  useReceiptSvg: `{ svg: '', isLoading: false, error: null }`,
  useSchemaPrintData: `{ schema: null, entity: null, isSchemaLoading: false, isEntityLoading: false, error: null }`,
  useSeedPrintCompanyFromStore: `{ selectedCompanyId: null }`,
  useCompanyPrintLogo: `{ logoUrl: null, isLoading: false }`,
  useSchemaPrintFieldValueOptions: `{}`,
  useLetterTemplateHistory: `{ canUndo: false, canRedo: false, undo: ${noop}, redo: ${noop}, push: ${noop}, reset: ${noop} }`,
  useMessageBox: `{ messages: [], hasMessages: false, language: 'en' }`,
  useReducedWebpageMotion: `false`,
  useDashboards: `{ dashboards: [], isLoading: false, error: null, refetch: ${noop} }`,
  useProfessionalWriting: `{ enhancedText: '', tokenUsage: null, isLoading: false, error: null, enhanceText: ${asyncNoop}, reset: ${noop} }`,
  useDiscussions: `{ discussions: [], isLoading: false, loading: false, error: null, refetch: ${noop}, refresh: ${noop} }`,
  useDiscussionSubjects: `{ subjects: [], isLoading: false, loading: false, error: null, refetch: ${noop}, refresh: ${noop} }`,
  useAiAgents: `{ agents: [], isLoading: false, loading: false, error: null, refetch: ${noop} }`,
  useLazyGraphNavigation: `{ nodes: [], edges: [], layout: 'dagre', seedNodeId: null, initialGraph: null, expandedNodeIds: new Set(), loadingNodeIds: new Set(), leafNodeIds: new Set(), nodePositions: {}, isInitializing: false }`,
  useBookmarkQueryKey: `['bookmarks', 'mock']`,
  useBookmarks: `{ data: [], isLoading: false, isFetching: false, isError: false, error: null, refetch: ${noop} }`,
  useBookmarkStatus: `{ data: { isBookmarked: false, bookmark: null }, isLoading: false, isFetching: false, isError: false, error: null }`,
  useBookmarkMutations: `{ toggleBookmark: ${asyncNoop}, reorderBookmarks: ${asyncNoop}, invalidate: ${noop}, queryKey: ['bookmarks', 'mock'] }`,
  useFeatureAccessBootstrap: `undefined`,
  useFeatureAccessLoaded: `true`,
  useFeatureEnabled: `false`,
  useFeatureEnabledState: `{ ready: true, allowed: false }`,
  useAllFeatureIds: `new Set()`,
  useMarkdownAnalyticsFenceContext: `{}`,
};

/** non-hook stand-ins whose callers need a non-null result: name -> function expression. */
const FUNCTION_IMPLS = {
  ensureCmrChangeAssessmentQuickAction: `(_schemaId: unknown, actions: unknown) => (Array.isArray(actions) ? [...actions] : [])`,
  resolveProcessFlowUxConfig: `() => ({ showInstancesTab: false, showSendButton: false, showStepsTrigger: false, showStatusBox: false })`,
  isProcessFlowUiOptedOut: `() => true`,
  isProcessFlowEligibleForSchema: `() => false`,
  isProcessFlowEligibleWithHydrationFallback: `() => false`,
  isProcessFlowUiEnabledForSchema: `() => false`,
};

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

let patchedFiles = 0;
let patchedHooks = 0;
for (const file of walk(SRC)) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(MARKER)) continue;
  let changed = false;
  const next = text.replace(/^export const (\w+): any = Stub;$/gm, (line, name) => {
    if (FUNCTION_IMPLS[name]) {
      changed = true;
      patchedHooks++;
      return `export const ${name}: any = ${FUNCTION_IMPLS[name]};`;
    }
    const value = HOOK_RETURNS[name];
    if (value === undefined) return line;
    changed = true;
    patchedHooks++;
    return `export const ${name}: any = ((v: any) => () => v)(${value});`;
  });
  if (changed) {
    fs.writeFileSync(file, next);
    patchedFiles++;
  }
}

const leftover = walk(SRC)
  .filter((f) => fs.readFileSync(f, 'utf8').includes(MARKER))
  .flatMap((f) =>
    [...fs.readFileSync(f, 'utf8').matchAll(/^export const (use\w+): any = Stub;$/gm)].map(
      (m) => `${path.relative(SRC, f)}: ${m[1]}`,
    ),
  );

console.log(`patched ${patchedHooks} stand-ins in ${patchedFiles} files`);
if (leftover.length) console.log('unmapped hook stand-ins:\n  ' + leftover.join('\n  '));
