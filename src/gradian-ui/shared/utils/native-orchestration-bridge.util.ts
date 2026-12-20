import { NextRequest } from 'next/server';
import { ulid } from 'ulid';
import { gradianAiFetch } from '@/app/api/ai/platform/_utils/gradian-ai-request';
import type { Todo } from '@/domains/chat/types';
import { ORCHESTRATION_RUN_FAILED_MESSAGE } from '@/domains/chat/utils/orchestrator-chat-messages.constants';
import { normalizeTodoListDependencies } from '@/domains/chat/utils/normalize-todo-dependencies.util';
import { normalizeTodoExecutionStatus } from '@/domains/chat/utils/todo-status.util';
import { todosToGraph } from '@/gradian-ui/ai/platform/orchestrate/types';
import type { OrchestrateEdge, OrchestrateNode } from '@/gradian-ui/ai/platform/orchestrate/types';
import {
  getNativeOrchestrationRefs,
  fetchNativeTodos,
} from '@/gradian-ui/shared/utils/ai-conversation-native.util';

export type GradianAiPlanStep = {
  agentId?: string;
  label?: string;
  dependencies?: string[];
  input?: Record<string, unknown>;
};

export type GradianAiRunNode = {
  id: string;
  agent_id?: string;
  status?: string;
  input?: Record<string, unknown>;
  output?: { content?: string; [key: string]: unknown };
  error?: string;
  completed_at?: string | null;
};

export type GradianAiRunRecord = {
  id: string;
  correlation_id?: string;
  status?: string;
  goal?: string;
  plan?: GradianAiPlanStep[];
  completed?: Record<string, { output?: string; [key: string]: unknown }>;
  nodes?: GradianAiRunNode[];
  metadata?: Record<string, unknown>;
};

export type GradianAiInterrupt = {
  id?: string;
  interrupt_kind?: string;
  action_requests?: Array<Record<string, unknown>>;
};

async function parseJson<T>(response: Response): Promise<T | null> {
  if (!response.ok) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchNativeRun(
  request: NextRequest,
  runId: string,
): Promise<GradianAiRunRecord | null> {
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}`);
  const data = await parseJson<GradianAiRunRecord & { metadata?: Record<string, unknown> }>(res);
  if (!data) return null;
  const metaCompleted = data.metadata?.completed;
  if (
    !data.completed &&
    metaCompleted &&
    typeof metaCompleted === 'object' &&
    !Array.isArray(metaCompleted)
  ) {
    return {
      ...data,
      completed: metaCompleted as Record<string, { output?: string; [key: string]: unknown }>,
    };
  }
  return data;
}

const NATIVE_RUN_TERMINAL = new Set(['completed', 'failed', 'awaiting_approval', 'cancelled']);

/** Poll GET /runs/{id} until the LangGraph run reaches a terminal status. */
export async function waitForNativeRunTerminal(
  request: NextRequest,
  runId: string,
  options?: { maxPolls?: number; intervalMs?: number },
): Promise<GradianAiRunRecord | null> {
  const maxPolls = options?.maxPolls ?? 120;
  const intervalMs = options?.intervalMs ?? 500;
  let run = await fetchNativeRun(request, runId);
  if (!run) return null;
  let polls = 0;
  while (!NATIVE_RUN_TERMINAL.has(String(run.status ?? '').toLowerCase()) && polls < maxPolls) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const fresh = await fetchNativeRun(request, runId);
    if (!fresh) break;
    run = fresh;
    polls += 1;
  }
  return run;
}

export type NativeOrchestrateRunSnapshot = {
  nodes: OrchestrateNode[];
  edges: OrchestrateEdge[];
  gradianAiRunId?: string;
  gradianAiCorrelationId?: string;
  initialInput?: string;
  chatMessageId?: string;
};

/** Map gradian-ai stored todo rows → chat Todo[] (preserves stable ids from sync). */
function extractTodoDependencies(
  row: Record<string, unknown>,
  meta: Record<string, unknown>,
): string[] {
  const candidates: unknown[] = [
    meta.dependencies,
    row.dependencies,
    row.dependencyIds,
    row.dependency_ids,
  ];

  for (const candidate of candidates) {
    if (!Array.isArray(candidate)) continue;
    const parsed = candidate
      .map((entry) => String(entry ?? '').trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed;
  }

  return [];
}

/** Map gradian-ai stored todo rows → chat Todo[] (preserves stable ids from sync). */
export function mapNativeApiTodosToChatTodos(rows: unknown[]): Todo[] {
  const now = new Date().toISOString();
  return rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
    .map((row) => {
      const meta =
        row.metadata && typeof row.metadata === 'object'
          ? (row.metadata as Record<string, unknown>)
          : {};
      const id = String(row.id ?? meta.id ?? ulid());
      return {
        id,
        title: String(meta.title ?? row.title ?? row.label ?? 'Step'),
        description: typeof meta.description === 'string' ? meta.description : undefined,
        status: normalizeTodoExecutionStatus(String(row.status ?? meta.status ?? 'pending')),
        agentId: String(meta.agentId ?? row.agentId ?? row.agent_id ?? 'orchestrator'),
        agentType: typeof meta.agentType === 'string' ? meta.agentType : undefined,
        dependencies: extractTodoDependencies(row, meta),
        input: meta.input as Todo['input'],
        output: (meta.output ?? (meta.chainMetadata as Todo['chainMetadata'])?.output) as Todo['output'],
        createdAt: typeof meta.createdAt === 'string' ? meta.createdAt : now,
        completedAt: typeof meta.completedAt === 'string' ? meta.completedAt : undefined,
        chainMetadata: meta.chainMetadata as Todo['chainMetadata'],
        tokenUsage: meta.tokenUsage as Todo['tokenUsage'],
        duration: typeof meta.duration === 'number' ? meta.duration : undefined,
        cost: typeof meta.cost === 'number' ? meta.cost : undefined,
        responseFormat: meta.responseFormat as Todo['responseFormat'],
        ...(typeof meta.savedWebpageId === 'string'
          ? { savedWebpageId: meta.savedWebpageId }
          : {}),
      };
    });
}

export function mapNativeApiEdgesToOrchestrateEdges(rows: unknown[]): OrchestrateEdge[] {
  return rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
    .map((edge) => {
      const source = String(
        edge.sourceNodeId ?? edge.source ?? edge.source_todo_id ?? '',
      );
      const target = String(
        edge.targetNodeId ?? edge.target ?? edge.target_todo_id ?? '',
      );
      return {
        id: String(edge.id ?? `${source}->${target}`),
        sourceNodeId: source,
        targetNodeId: target,
        type: 'depends_on' as const,
        chainMetadata:
          (edge.chainMetadata as OrchestrateEdge['chainMetadata']) ?? {
            mapping: [],
            resolutionStatus: 'pending' as const,
          },
      };
    })
    .filter((edge) => edge.sourceNodeId && edge.targetNodeId);
}

function snapshotFromTodos(
  todos: Todo[],
  edges: OrchestrateEdge[],
  refs: {
    gradianAiRunId?: string;
    gradianAiCorrelationId?: string;
    initialInput?: string;
    chatMessageId?: string;
  },
  nodeId?: string,
): NativeOrchestrateRunSnapshot | null {
  if (todos.length === 0) return null;
  const graph = todosToGraph(todos);
  const mergedEdges = graph.edges.length > 0 ? graph.edges : edges;
  if (nodeId && !graph.nodes.some((n) => n.id === nodeId)) return null;
  return {
    nodes: graph.nodes,
    edges: mergedEdges,
    gradianAiRunId: refs.gradianAiRunId,
    gradianAiCorrelationId: refs.gradianAiCorrelationId,
    initialInput: refs.initialInput,
    chatMessageId: refs.chatMessageId,
  };
}

/** Build run snapshot from client/UI todos (message metadata — stable ids). */
export function buildRunSnapshotFromTodos(
  todos: Todo[],
  opts: {
    gradianAiRunId?: string;
    gradianAiCorrelationId?: string;
    initialInput?: string;
    chatMessageId?: string;
    edges?: OrchestrateEdge[];
  },
  nodeId?: string,
): NativeOrchestrateRunSnapshot | null {
  return snapshotFromTodos(
    todos,
    opts.edges ?? todosToGraph(todos).edges,
    opts,
    nodeId,
  );
}

/** Resolve orchestration run for execute-node (UI todos first, then native store, then legacy JSON). */
export async function resolveRunForExecuteNode(
  request: NextRequest,
  chatId: string,
  nodeId: string,
  opts: {
    chatMessageId?: string;
    initialInput?: string;
    todos?: Todo[];
    gradianAiRunId?: string;
    gradianAiCorrelationId?: string;
  },
): Promise<NativeOrchestrateRunSnapshot | null> {
  const refPayload = {
    gradianAiRunId: opts.gradianAiRunId,
    gradianAiCorrelationId: opts.gradianAiCorrelationId,
    initialInput: opts.initialInput,
    chatMessageId: opts.chatMessageId,
  };

  if (opts.todos?.length) {
    const fromClient = buildRunSnapshotFromTodos(opts.todos, refPayload, nodeId);
    if (fromClient) return fromClient;
  }

  const fromNative = await resolveNativeOrchestrateRun(request, chatId, nodeId);
  if (fromNative) return fromNative;

  return null;
}

/** Build orchestration graph from gradian-ai run (no legacy JSON). */
export async function resolveNativeOrchestrateRun(
  request: NextRequest,
  chatId: string,
  nodeId?: string,
): Promise<NativeOrchestrateRunSnapshot | null> {
  const refs = await getNativeOrchestrationRefs(request, chatId);
  const goal = refs?.initialInput ?? '';
  const refPayload = {
    gradianAiRunId: refs?.gradianAiRunId,
    gradianAiCorrelationId: refs?.gradianAiCorrelationId,
    initialInput: refs?.initialInput,
    chatMessageId: refs?.chatMessageId,
  };

  // Prefer synced native todos — stable ids match UI message metadata.
  const native = await fetchNativeTodos(request, chatId);
  if (native) {
    const storedTodos = mapNativeApiTodosToChatTodos(
      Array.isArray(native.todos) ? native.todos : [],
    );
    const storedEdges = mapNativeApiEdgesToOrchestrateEdges(
      Array.isArray(native.edges) ? native.edges : [],
    );
    const fromStored = snapshotFromTodos(storedTodos, storedEdges, refPayload, nodeId);
    if (fromStored) {
      if (refs?.gradianAiRunId) {
        const run = await fetchNativeRun(request, refs.gradianAiRunId);
        if (run?.nodes?.length) {
          const mergedTodos = mergeRunNodesIntoTodos(storedTodos, run.nodes);
          return snapshotFromTodos(mergedTodos, storedEdges, refPayload, nodeId) ?? fromStored;
        }
      }
      return fromStored;
    }
  }

  if (refs?.gradianAiRunId) {
    const run = await fetchNativeRun(request, refs.gradianAiRunId);
    if (run) {
      const plan = Array.isArray(run.plan) ? run.plan : [];
      const todos = mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes);
      return snapshotFromTodos(todos, todosToGraph(todos).edges, refPayload, nodeId);
    }
  }

  return null;
}

export async function fetchNativeRunInterrupts(
  request: NextRequest,
  runId: string,
): Promise<GradianAiInterrupt[]> {
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}/interrupts`);
  const data = await parseJson<GradianAiInterrupt[]>(res);
  return Array.isArray(data) ? data : [];
}

export async function resumeNativeRun(
  request: NextRequest,
  runId: string,
  body: {
    resume_kind: string;
    plan_approved?: boolean;
    params?: Record<string, unknown>;
    decisions?: Array<Record<string, unknown>>;
  },
): Promise<GradianAiRunRecord | null> {
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseJson<GradianAiRunRecord>(res);
}

function resolveDependencyIds(
  rawDeps: string[] | undefined,
  plan: GradianAiPlanStep[],
  ids: string[],
  index: number,
): string[] {
  if (rawDeps && rawDeps.length > 0) {
    const resolved = rawDeps
      .map((dep) => {
        const asIndex = Number.parseInt(dep, 10);
        if (!Number.isNaN(asIndex) && asIndex >= 0 && asIndex < ids.length) {
          return ids[asIndex]!;
        }
        const byLabel = plan.findIndex((step) => step.label === dep);
        if (byLabel >= 0) return ids[byLabel]!;
        const byId = ids.indexOf(dep);
        if (byId >= 0) return ids[byId]!;
        return null;
      })
      .filter((id): id is string => Boolean(id));
    if (resolved.length > 0) return [...new Set(resolved)];
  }
  return index > 0 ? [ids[index - 1]!] : [];
}

/** Map chat Todo[] → gradian-ai LangGraph plan steps (preserves todo ids in input._todoId). */
export function mapTodosToPlanSteps(todos: Todo[], goal: string): GradianAiPlanStep[] {
  // Normalize so "previous output" / list order becomes real todo-id deps before PATCH.
  // Without this, later steps with empty or shared deps all become ready and run in parallel.
  const normalized = normalizeTodoListDependencies(todos);
  return normalized.map((todo) => ({
    agentId: todo.agentId,
    label: todo.title,
    dependencies: [...(todo.dependencies ?? [])],
    input: {
      ...(typeof todo.input === 'object' && todo.input ? todo.input : {}),
      goal,
      _todoId: todo.id,
    },
  }));
}

export async function updateNativeRunPlan(
  request: NextRequest,
  runId: string,
  todos: Todo[],
  goal: string,
): Promise<GradianAiRunRecord | null> {
  const steps = mapTodosToPlanSteps(todos, goal);
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}/plan`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ steps }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const detail =
      (data && typeof data === 'object' && 'detail' in data && String(data.detail)) ||
      (data && typeof data === 'object' && 'error' in data && String(data.error)) ||
      `Failed to update run plan (${res.status})`;
    throw new Error(detail);
  }
  return parseJson<GradianAiRunRecord>(res);
}

/** Best-effort plan sync — skips errors once a run is already executing with completed steps. */
export async function tryUpdateNativeRunPlan(
  request: NextRequest,
  runId: string,
  todos: Todo[],
  goal: string,
): Promise<GradianAiRunRecord | null> {
  try {
    return await updateNativeRunPlan(request, runId, todos, goal);
  } catch {
    return null;
  }
}

export async function executeNativePlanStep(
  request: NextRequest,
  runId: string,
  stepIndex: number,
): Promise<
  | {
      ok: true;
      data: {
        output?: string;
        token_usage?: Record<string, unknown>;
        status?: string;
        agent_id?: string;
      };
    }
  | { ok: false; error: string; status: number }
> {
  const res = await gradianAiFetch(
    request,
    `runs/${encodeURIComponent(runId)}/steps/${stepIndex}/execute`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
  );
  if (!res.ok) {
    let error = `gradian-ai step execution failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: unknown; error?: unknown };
      if (typeof body?.detail === 'string' && body.detail.trim()) {
        error = body.detail.trim();
      } else if (typeof body?.error === 'string' && body.error.trim()) {
        error = body.error.trim();
      }
    } catch {
      // ignore parse errors
    }
    return { ok: false, error, status: res.status };
  }
  const data = await parseJson<{
    output?: string;
    token_usage?: Record<string, unknown>;
    status?: string;
    agent_id?: string;
  }>(res);
  if (!data) {
    return { ok: false, error: 'Invalid gradian-ai step response', status: 502 };
  }
  return { ok: true, data };
}

/** Map gradian-ai LangGraph plan steps → chat Todo[] (same shape legacy orchestrator used). */
export function mapPlanStepsToTodos(plan: GradianAiPlanStep[], goal: string): Todo[] {
  const now = new Date().toISOString();
  const ids = plan.map((step) => {
    const input = step.input ?? {};
    const todoId = (input as Record<string, unknown>)._todoId;
    return typeof todoId === 'string' && todoId.trim() ? todoId.trim() : ulid();
  });

  return normalizeTodoListDependencies(
    plan.map((step, index) => {
    const input = step.input ?? { goal };
    const todoId = ids[index]!;
    const { _todoId: _ignored, ...cleanInput } = input as Record<string, unknown>;

    return {
      id: todoId,
      title: step.label?.trim() || `Step ${index + 1}`,
      description: step.label,
      status: 'pending' as const,
      agentId: step.agentId?.trim() || 'orchestrator',
      dependencies: resolveDependencyIds(step.dependencies, plan, ids, index),
      input: Object.keys(cleanInput).length > 0 ? cleanInput : { goal },
      createdAt: now,
    };
  }),
  );
}

function isEmptyNodeContent(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed === '{}' || trimmed === '[]';
}

function extractNodeContent(output: GradianAiRunNode['output']): string {
  if (!output) return '';
  if (typeof output.content === 'string') {
    return isEmptyNodeContent(output.content) ? '' : output.content;
  }
  if (typeof output === 'string') {
    return isEmptyNodeContent(output) ? '' : output;
  }
  try {
    return JSON.stringify(output, null, 2);
  } catch {
    return String(output);
  }
}

function readNodeStepIndex(node: GradianAiRunNode): number {
  const raw = node.input?._stepIndex;
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isInteger(value) && value >= 0 ? value : -1;
}

function readNodeTodoId(node: GradianAiRunNode): string | undefined {
  const raw = node.input?._todoId;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
}

function preferRunNode(current: GradianAiRunNode | undefined, next: GradianAiRunNode): GradianAiRunNode {
  if (!current) return next;
  const currentCompleted = current.status === 'completed';
  const nextCompleted = next.status === 'completed';
  if (nextCompleted && !currentCompleted) return next;
  if (currentCompleted && !nextCompleted) return current;
  const currentContent = extractNodeContent(current.output);
  const nextContent = extractNodeContent(next.output);
  if (nextContent && !currentContent) return next;
  // Later writes (retries) win when both completed/empty alike.
  return next;
}

/**
 * Map run nodes onto todos by stable ids / plan index — never by array position.
 * Retries and unordered list_for_run results make index merge stamp prior-step output
 * onto later todos (wrong chat bubbles while Response modal later looks correct).
 */
export function findRunNodeForTodo(
  todo: Todo,
  todoIndex: number,
  nodes: GradianAiRunNode[],
): GradianAiRunNode | undefined {
  let matched: GradianAiRunNode | undefined;
  for (const node of nodes) {
    const nodeTodoId = readNodeTodoId(node);
    if (nodeTodoId && nodeTodoId === todo.id) {
      matched = preferRunNode(matched, node);
    }
  }
  if (matched) return matched;

  for (const node of nodes) {
    if (readNodeTodoId(node)) continue;
    if (readNodeStepIndex(node) === todoIndex) {
      matched = preferRunNode(matched, node);
    }
  }
  return matched;
}

/** Merge gradian-ai run node execution results back into chat todos (by _todoId / _stepIndex). */
export function mergeRunNodesIntoTodos(todos: Todo[], nodes?: GradianAiRunNode[]): Todo[] {
  if (!nodes?.length) return todos;
  const now = new Date().toISOString();

  return todos.map((todo, index) => {
    const node = findRunNodeForTodo(todo, index, nodes);
    if (!node) return todo;

    const status = normalizeTodoExecutionStatus(
      node.status === 'completed'
        ? 'completed'
        : node.status === 'failed'
          ? 'failed'
          : node.status === 'running' || node.status === 'in_progress'
            ? 'in_progress'
            : todo.status,
    );

    const content = extractNodeContent(node.output);
    const nodeOutput =
      node.output && typeof node.output === 'object' && !Array.isArray(node.output)
        ? (node.output as Record<string, unknown>)
        : null;
    const sessionTraceEvents = nodeOutput
      ? nodeOutput.sessionTraceEvents ?? nodeOutput.session_trace_events
      : undefined;
    const savedWebpageId =
      (typeof nodeOutput?.savedWebpageId === 'string' && nodeOutput.savedWebpageId.trim()) ||
      (typeof nodeOutput?.saved_webpage_id === 'string' && nodeOutput.saved_webpage_id.trim()) ||
      undefined;
    return {
      ...todo,
      status,
      output: content || todo.output,
      completedAt: status === 'completed' ? now : todo.completedAt,
      ...(savedWebpageId ? { savedWebpageId } : {}),
      chainMetadata: content
        ? {
            input: todo.input,
            executedAt: now,
            output: content,
            error: node.error,
            ...(Array.isArray(sessionTraceEvents) && sessionTraceEvents.length > 0
              ? { sessionTraceEvents }
              : {}),
          }
        : todo.chainMetadata,
    };
  });
}

export function extractFinalOutputFromRun(run: GradianAiRunRecord): string {
  const nodes = run.nodes ?? [];
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const content = extractNodeContent(nodes[i]?.output);
    if (content) return content;
  }

  const completed =
    run.completed ??
    ((run.metadata?.completed as Record<string, { output?: string }> | undefined) ?? {});
  const plan = run.plan ?? [];
  for (let i = plan.length - 1; i >= 0; i -= 1) {
    const agentId = plan[i]?.agentId;
    if (agentId && completed[agentId]?.output) {
      return String(completed[agentId]!.output);
    }
  }

  const values = Object.values(completed);
  const last = values[values.length - 1];
  if (last?.output) return String(last.output);
  return '';
}

/** First actionable failure detail from run nodes or metadata. */
export function extractRunFailureDetail(run: GradianAiRunRecord): string | undefined {
  const nodes = run.nodes ?? [];
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const err = nodes[i]?.error?.trim();
    if (err) return err;
  }
  const metaErrors = run.metadata?.errors;
  if (Array.isArray(metaErrors)) {
    const last = metaErrors
      .map((entry) => String(entry).trim())
      .filter(Boolean)
      .at(-1);
    if (last) return last;
  }
  const metaError = run.metadata?.error;
  if (typeof metaError === 'string' && metaError.trim()) {
    return metaError.trim();
  }
  return undefined;
}

export function buildOrchestrationFailureGuidance(run: GradianAiRunRecord): string {
  const detail = extractRunFailureDetail(run);
  if (!detail) return ORCHESTRATION_RUN_FAILED_MESSAGE;
  return `${ORCHESTRATION_RUN_FAILED_MESSAGE}\n\n${detail}`;
}

function buildFollowUpRequiredPayload(
  run: GradianAiRunRecord,
  interrupt: GradianAiInterrupt,
  goal: string,
): Record<string, unknown> {
  const action = interrupt.action_requests?.[0] ?? {};
  const question =
    (typeof action.question === 'string' && action.question) ||
    'Could you share a bit more detail so I can continue?';
  const inputKind = typeof action.inputKind === 'string' ? action.inputKind : 'text';
  const hint = typeof action.hint === 'string' ? action.hint : undefined;
  const formYaml = typeof action.formYaml === 'string' ? action.formYaml.trim() : '';
  const choices = Array.isArray(action.choices)
    ? action.choices.filter((c): c is string => typeof c === 'string')
    : [];
  const followUpIndex = typeof action.index === 'number' ? action.index : 1;
  const maxFollowUps = typeof action.maxFollowUps === 'number' ? action.maxFollowUps : 2;
  const meta = run.metadata ?? {};
  const ctx = (meta.follow_up_context ?? meta.followUpContext) as
    | { follow_up_answers?: unknown; followUpAnswers?: unknown }
    | undefined;
  const rawPrior =
    ctx?.follow_up_answers ?? ctx?.followUpAnswers ?? meta.follow_up_answers ?? meta.followUpAnswers;
  const priorAnswers = Array.isArray(rawPrior)
    ? rawPrior.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    : [];

  return {
    executionType: 'follow_up_required',
    response: question,
    followUpRequired: {
      question,
      inputKind: formYaml ? 'form' : inputKind,
      hint,
      choices,
      ...(formYaml ? { formYaml } : {}),
      followUpIndex,
      maxFollowUps,
      resumeContext: {
        path: 'follow_up',
        gradianAiRunId: run.id,
        originalPrompt: goal,
        followUpAnswers: priorAnswers,
      },
      completed: false,
    },
    pendingUserPrompt: goal,
    gradianAiRun: {
      runId: run.id,
      correlationId: run.correlation_id,
      status: run.status,
    },
  };
}

function buildParamsRequiredPayload(
  run: GradianAiRunRecord,
  interrupt: GradianAiInterrupt,
  goal: string,
): Record<string, unknown> {
  const fields =
    (interrupt.action_requests?.[0]?.fields as string[] | undefined) ??
    (interrupt.action_requests?.[0]?.missing as string[] | undefined) ??
    [];

  const plan = Array.isArray(run.plan) ? run.plan : [];
  const todos = mapPlanStepsToTodos(plan, goal);
  const graph = todosToGraph(todos);
  const firstAgentId = plan[0]?.agentId ?? 'orchestrator';

  return {
    executionType: 'params_required',
    response: 'I need a few more details before I can run this plan.',
    paramsRequired: {
      agentId: firstAgentId,
      introMessage: 'Please provide the following to continue:',
      fieldNames: fields,
      partialFormValues: {},
      resumeContext: {
        path: 'todo_execute',
        agentId: firstAgentId,
        todos,
        gradianAiRunId: run.id,
      },
    },
    pendingUserPrompt: goal,
    todos,
    nodes: graph.nodes,
    edges: graph.edges,
    gradianAiRun: {
      runId: run.id,
      correlationId: run.correlation_id,
      status: run.status,
    },
  };
}

/**
 * Translate gradian-ai LangGraph run state → legacy orchestrator response for chat UI.
 * Chat keeps todo panels, param wizards, and execute flow; backend is gradian-ai Postgres.
 */
function aggregateSessionTraceFromRunNodes(
  nodes?: GradianAiRunNode[],
): Array<Record<string, unknown>> {
  if (!nodes?.length) return [];
  const events: Array<Record<string, unknown>> = [];
  const seen = new Set<string>();
  for (const node of nodes) {
    const output = node.output;
    if (!output || typeof output !== 'object') continue;
    const raw = output.sessionTraceEvents ?? output.session_trace_events;
    if (!Array.isArray(raw)) continue;
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const type = typeof (item as { type?: unknown }).type === 'string'
        ? (item as { type: string }).type.trim()
        : '';
      if (!type) continue;
      const id = typeof (item as { id?: unknown }).id === 'string'
        ? (item as { id: string }).id
        : '';
      const key = id || JSON.stringify(item);
      if (seen.has(key)) continue;
      seen.add(key);
      events.push(item as Record<string, unknown>);
    }
  }
  return events;
}

function withRunSessionTrace<T extends Record<string, unknown>>(
  payload: T,
  run: Pick<GradianAiRunRecord, 'nodes'>,
): T & { sessionTraceEvents?: Array<Record<string, unknown>> } {
  const sessionTraceEvents = aggregateSessionTraceFromRunNodes(run.nodes);
  if (sessionTraceEvents.length === 0) return payload;
  return { ...payload, sessionTraceEvents };
}

export function mapNativeRunToLegacyOrchestratorData(
  run: GradianAiRunRecord,
  goal: string,
  interrupts: GradianAiInterrupt[] = [],
): Record<string, unknown> {
  const plan = Array.isArray(run.plan) ? run.plan : [];
  const status = String(run.status ?? '').toLowerCase();
  const gradianAiRun = {
    runId: run.id,
    correlationId: run.correlation_id,
    status: run.status,
    plan,
  };

  const paramsInterrupt = interrupts.find((i) => i.interrupt_kind === 'params_required');
  if (paramsInterrupt) {
    return buildParamsRequiredPayload(run, paramsInterrupt, goal);
  }

  const followUpInterrupt = interrupts.find((i) => i.interrupt_kind === 'follow_up_required');
  if (followUpInterrupt) {
    return buildFollowUpRequiredPayload(run, followUpInterrupt, goal);
  }

  if (status === 'completed') {
    const todos = mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes);
    const finalOutput = extractFinalOutputFromRun(run);
    const graph = todosToGraph(todos);

    if (!finalOutput.trim() && plan.length <= 1) {
      return {
        executionType: 'guidance',
        response: buildOrchestrationFailureGuidance(run),
        gradianAiRun,
      };
    }

    if (plan.length <= 1) {
      return withRunSessionTrace(
        {
          executionType: 'direct',
          response: finalOutput,
          agentUsed: plan[0]?.agentId,
          gradianAiRun,
        },
        run,
      );
    }

    return withRunSessionTrace(
      {
        executionType: 'chain_executed',
        todos,
        nodes: graph.nodes,
        edges: graph.edges,
        finalOutput,
        gradianAiRun,
      },
      run,
    );
  }

  if (status === 'awaiting_approval' || plan.length >= 2) {
    const todos = mapPlanStepsToTodos(plan, goal);
    const graph = todosToGraph(todos);
    const mergedTodos =
      ['executing', 'verifying', 'replanning'].includes(status)
        ? mergeRunNodesIntoTodos(todos, run.nodes)
        : todos;
    return {
      executionType: 'todo_required',
      complexity: Math.min(1, plan.length / 6),
      todos: mergedTodos,
      nodes: graph.nodes,
      edges: graph.edges,
      suggestedAgents: [...new Set(plan.map((s) => s.agentId).filter(Boolean))],
      message: "I've created a plan. Review and approve the todos to proceed.",
      gradianAiRun,
    };
  }

  if (['planning', 'executing', 'verifying', 'replanning', 'pending'].includes(status) && plan.length > 0) {
    const todos = mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes);
    const graph = todosToGraph(todos);
    return {
      executionType: 'todo_required',
      complexity: Math.min(1, plan.length / 6),
      todos,
      nodes: graph.nodes,
      edges: graph.edges,
      suggestedAgents: [...new Set(plan.map((s) => s.agentId).filter(Boolean))],
      message:
        status === 'planning'
          ? 'Planning your request…'
          : 'Orchestration is in progress…',
      gradianAiRun,
    };
  }

  if (status === 'failed') {
    const finalOutput = extractFinalOutputFromRun(run);
    if (finalOutput.trim()) {
      return withRunSessionTrace(
        {
          executionType: plan.length <= 1 ? 'direct' : 'chain_executed',
          response: finalOutput,
          finalOutput,
          todos: mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes),
          ...todosToGraph(mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes)),
          agentUsed: plan[0]?.agentId,
          gradianAiRun,
        },
        run,
      );
    }
    return {
      executionType: 'guidance',
      response: buildOrchestrationFailureGuidance(run),
      gradianAiRun,
    };
  }

  // Single-step auto-executed but still in progress — never emit a partial direct/chain
  // response; let chat TodoList publish once the run is terminal.
  const todos = mergeRunNodesIntoTodos(mapPlanStepsToTodos(plan, goal), run.nodes);
  const graph = todosToGraph(todos);
  return {
    executionType: 'todo_required',
    complexity: Math.min(1, plan.length / 6),
    todos,
    nodes: graph.nodes,
    edges: graph.edges,
    suggestedAgents: [...new Set(plan.map((s) => s.agentId).filter(Boolean))],
    message: 'Orchestration is in progress…',
    gradianAiRun,
  };
}

/** After user approves todos in chat, resume LangGraph run and return chain_executed payload. */
export async function executeNativeApprovedTodos(
  request: NextRequest,
  runId: string,
  todos: Todo[],
  initialInput: string,
): Promise<Record<string, unknown>> {
  await updateNativeRunPlan(request, runId, todos, initialInput);

  const resumed = await resumeNativeRun(request, runId, {
    resume_kind: 'approve_plan',
    plan_approved: true,
  });

  let run = resumed ?? (await fetchNativeRun(request, runId));
  if (!run) {
    throw new Error('Failed to resume gradian-ai orchestration run');
  }

  const terminal = new Set(['completed', 'failed', 'awaiting_approval']);
  let polls = 0;
  while (!terminal.has(String(run.status ?? '').toLowerCase()) && polls < 120) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const fresh = await fetchNativeRun(request, runId);
    if (!fresh) break;
    run = fresh;
    polls += 1;
  }

  const interrupts = await fetchNativeRunInterrupts(request, runId);
  const mapped = mapNativeRunToLegacyOrchestratorData(run, initialInput, interrupts);

  if (mapped.executionType === 'chain_executed' || mapped.executionType === 'direct') {
    const baseTodos = Array.isArray(mapped.todos) ? (mapped.todos as Todo[]) : todos;
    return {
      ...mapped,
      todos: mergeRunNodesIntoTodos(baseTodos, run.nodes),
    };
  }

  if (mapped.executionType === 'params_required') {
    return mapped;
  }

  if (mapped.executionType === 'follow_up_required') {
    return mapped;
  }

  if (String(run.status).toLowerCase() === 'awaiting_approval') {
    return {
      executionType: 'guidance',
      response:
        'Execution paused for approval (tool or plan gate). Check LangGraph run details or retry.',
      gradianAiRun: { runId, status: run.status },
      todos: mergeRunNodesIntoTodos(todos, run.nodes),
    };
  }

  throw new Error(`Orchestration ended with status: ${run.status ?? 'unknown'}`);
}
