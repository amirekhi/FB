import { NextRequest } from 'next/server';
import { extractStatisticsFromConversationRow, type ChatStatistics } from '@/domains/chat/utils/chat-statistics.util';
import {
  isAiMemoryReadNative,
  isAiMemoryWriteNative,
  isAiOrchestrationNative,
  isGradianAiEnabled,
} from '@/gradian-ui/shared/configs/env-config';
import { gradianAiFetch } from '@/app/api/ai/platform/_utils/gradian-ai-request';

export function shouldReadNativeMemory(): boolean {
  return isGradianAiEnabled() && isAiMemoryReadNative();
}

export function shouldWriteNativeMemory(): boolean {
  return isGradianAiEnabled() && isAiMemoryWriteNative();
}

export function shouldUseNativeOrchestration(): boolean {
  return isGradianAiEnabled() && isAiOrchestrationNative();
}

/** When true, chat routes must not read or write legacy JSON files. */
export function usesNativeChatStorage(): boolean {
  return shouldReadNativeMemory() && shouldWriteNativeMemory();
}

/** Prevent hung BFF requests when gradian-ai is slow or unreachable. */
export const NATIVE_CONVERSATION_READ_TIMEOUT_MS = 30_000;

export type NativeOrchestrationRefs = {
  gradianAiRunId?: string;
  gradianAiCorrelationId?: string;
  initialInput?: string;
  chatMessageId?: string;
};

function orchestrationRefsFromMetadata(metadata: Record<string, unknown> | undefined): NativeOrchestrationRefs {
  const meta = metadata ?? {};
  return {
    gradianAiRunId: typeof meta.gradianAiRunId === 'string' ? meta.gradianAiRunId : undefined,
    gradianAiCorrelationId:
      typeof meta.gradianAiCorrelationId === 'string' ? meta.gradianAiCorrelationId : undefined,
    initialInput: typeof meta.orchestrationInitialInput === 'string' ? meta.orchestrationInitialInput : undefined,
    chatMessageId: typeof meta.orchestrationChatMessageId === 'string' ? meta.orchestrationChatMessageId : undefined,
  };
}

export async function getNativeOrchestrationRefs(
  request: NextRequest,
  conversationId: string,
): Promise<NativeOrchestrationRefs | null> {
  const conv = await fetchNativeConversation(request, conversationId);
  if (!conv) return null;
  return orchestrationRefsFromMetadata(conv.metadata as Record<string, unknown> | undefined);
}

export async function setNativeOrchestrationRefs(
  request: NextRequest,
  conversationId: string,
  refs: Partial<NativeOrchestrationRefs>,
): Promise<void> {
  if (!shouldWriteNativeMemory()) return;
  const conv = await fetchNativeConversation(request, conversationId);
  const existing = (conv?.metadata ?? {}) as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...existing };
  if (refs.gradianAiRunId !== undefined) merged.gradianAiRunId = refs.gradianAiRunId;
  if (refs.gradianAiCorrelationId !== undefined) merged.gradianAiCorrelationId = refs.gradianAiCorrelationId;
  if (refs.initialInput !== undefined) merged.orchestrationInitialInput = refs.initialInput;
  if (refs.chatMessageId !== undefined) merged.orchestrationChatMessageId = refs.chatMessageId;
  await updateNativeConversation(request, conversationId, { metadata: merged });
}

export async function updateNativeConversation(
  request: NextRequest,
  conversationId: string,
  payload: {
    title?: string;
    selected_agent_id?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<Record<string, unknown> | null> {
  if (!shouldWriteNativeMemory()) return null;
  const res = await gradianAiFetch(request, `conversations/${encodeURIComponent(conversationId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<Record<string, unknown>>(res);
}

async function parseJsonResponse<T>(response: Response): Promise<T | null> {
  if (!response.ok) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/** List conversations from gradian-ai (authoritative when AI_MEMORY_READ). */
export async function fetchNativeConversations(
  request: NextRequest,
  options?: {
    includeSummary?: boolean;
    selectedAgentIds?: string[];
    title?: string;
  },
) {
  const params = new URLSearchParams();
  if (options?.includeSummary !== false) {
    params.set('include_summary', 'true');
  }
  for (const agentId of options?.selectedAgentIds ?? []) {
    const id = agentId.trim();
    if (id) params.append('selected_agent_id', id);
  }
  const title = options?.title?.trim();
  if (title) params.set('title', title);

  const query = params.toString();
  const res = await gradianAiFetch(
    request,
    query ? `conversations?${query}` : 'conversations',
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  return parseJsonResponse<Array<Record<string, unknown>>>(res);
}

export async function fetchNativeConversation(request: NextRequest, conversationId: string) {
  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(conversationId)}`,
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  return parseJsonResponse<Record<string, unknown>>(res);
}

export type NativeMessagesPage = {
  messages: Array<Record<string, unknown>>;
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextCursor: number | null;
};

/** Server-side paginated messages (offset from newest unless order=asc). */
export async function fetchNativeMessagesPage(
  request: NextRequest,
  conversationId: string,
  options: {
    limit: number;
    offset?: number;
    cursor?: number;
    role?: string;
    order?: 'asc' | 'desc';
  },
): Promise<NativeMessagesPage | null> {
  const params = new URLSearchParams({
    paginated: '1',
    limit: String(options.limit),
    offset: String(options.offset ?? 0),
    order: options.order ?? 'desc',
  });
  if (options.cursor != null) {
    params.set('cursor', String(options.cursor));
  }
  if (options.role) {
    params.set('role', options.role);
  }
  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`,
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  const data = await parseJsonResponse<{
    messages?: Array<Record<string, unknown>>;
    total?: number;
    limit?: number;
    offset?: number;
    has_more?: boolean;
    next_cursor?: number | null;
  }>(res);
  if (!data || !Array.isArray(data.messages)) return null;
  return {
    messages: data.messages,
    total: typeof data.total === 'number' ? data.total : data.messages.length,
    limit: typeof data.limit === 'number' ? data.limit : options.limit,
    offset: typeof data.offset === 'number' ? data.offset : (options.offset ?? 0),
    hasMore: Boolean(data.has_more),
    nextCursor: typeof data.next_cursor === 'number' ? data.next_cursor : null,
  };
}

/** Lightweight count without loading message bodies. */
export async function fetchNativeMessageCount(
  request: NextRequest,
  conversationId: string,
  role?: string,
): Promise<number | null> {
  const params = role ? `?role=${encodeURIComponent(role)}` : '';
  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(conversationId)}/messages/count${params}`,
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  const data = await parseJsonResponse<{ total?: number }>(res);
  return typeof data?.total === 'number' ? data.total : null;
}

export async function fetchNativeMessageById(
  request: NextRequest,
  messageId: string,
): Promise<
  | { ok: true; row: Record<string, unknown>; conversationId: string }
  | { ok: false; status: number; error: string }
> {
  const res = await gradianAiFetch(
    request,
    `messages/${encodeURIComponent(messageId)}`,
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  if (!res.ok) {
    const parsed = await parseJsonResponse<{ detail?: string }>(res);
    return {
      ok: false,
      status: res.status,
      error: parsed?.detail || 'Message not found',
    };
  }
  const row = await parseJsonResponse<Record<string, unknown>>(res);
  if (!row) {
    return { ok: false, status: 502, error: 'Invalid response from gradian-ai' };
  }
  const conversationId =
    typeof row.conversation_id === 'string' && row.conversation_id.trim()
      ? row.conversation_id.trim()
      : '';
  if (!conversationId) {
    return { ok: false, status: 502, error: 'Message missing conversation_id' };
  }
  return { ok: true, row, conversationId };
}

export async function fetchNativeMessage(
  request: NextRequest,
  conversationId: string,
  messageId: string,
): Promise<{ ok: true; row: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
    undefined,
    { timeoutMs: NATIVE_CONVERSATION_READ_TIMEOUT_MS },
  );
  if (!res.ok) {
    const parsed = await parseJsonResponse<{ detail?: string }>(res);
    return {
      ok: false,
      status: res.status,
      error: parsed?.detail || 'Message not found',
    };
  }
  const row = await parseJsonResponse<Record<string, unknown>>(res);
  if (!row) {
    return { ok: false, status: 502, error: 'Invalid response from gradian-ai' };
  }
  return { ok: true, row };
}

export async function fetchNativeTodos(request: NextRequest, conversationId: string) {
  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(conversationId)}/todos`,
  );
  return parseJsonResponse<{ todos: unknown[]; edges: unknown[] }>(res);
}

/** Dual-write / native-write conversation to gradian-ai. */
export async function syncConversationToNative(
  request: NextRequest,
  payload: {
    id: string;
    title?: string;
    selected_agent_id?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<boolean> {
  if (!shouldWriteNativeMemory()) return false;
  const res = await gradianAiFetch(request, 'conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: payload.id,
      title: payload.title ?? 'New Chat',
      selected_agent_id: payload.selected_agent_id ?? undefined,
      metadata: { legacy_id: payload.id, ...(payload.metadata ?? {}) },
    }),
  });
  return res.ok;
}

export async function syncMessageToNative(
  request: NextRequest,
  conversationId: string,
  message: {
    id?: string;
    role: string;
    content: string;
    agent_id?: string;
    content_format?: string;
    ui_metadata?: Record<string, unknown>;
  },
): Promise<void> {
  if (!shouldWriteNativeMemory()) return;
  await gradianAiFetch(request, `conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: message.role,
      content: message.content,
      agent_id: message.agent_id,
      content_format: message.content_format ?? 'text',
      ui_metadata: { legacy_id: message.id, ...(message.ui_metadata ?? {}) },
    }),
  });
}

export async function syncTodosToNative(
  request: NextRequest,
  conversationId: string,
  todos: unknown[],
  edges?: unknown[],
): Promise<void> {
  if (!shouldWriteNativeMemory()) return;
  await gradianAiFetch(request, `conversations/${encodeURIComponent(conversationId)}/todos`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ todos, edges }),
  });
}

/**
 * Sync create-run waits for planner LLM round-trips (complexity + plan steps).
 * Keep under orchestrate `maxDuration` (600s); leave a small buffer for response handling.
 * Complex multi-step goals (especially non-EN) routinely exceed the old 240s abort.
 */
export const NATIVE_CREATE_RUN_TIMEOUT_MS = 580_000;

/** Start orchestration run via gradian-ai (when AI_ORCHESTRATION_NATIVE). */
export async function createNativeRun(
  request: NextRequest,
  payload: {
    goal: string;
    conversation_id?: string;
    correlation_id?: string;
    caller_context?: Record<string, unknown>;
    template_id?: string;
    template_variables?: Record<string, unknown>;
    plan_steps?: unknown[];
    skip_planner?: boolean;
  },
) {
  const res = await gradianAiFetch(
    request,
    'runs',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { timeoutMs: NATIVE_CREATE_RUN_TIMEOUT_MS },
  );
  if (!res.ok) {
    let detail = `gradian-ai runs create failed (${res.status})`;
    try {
      const text = await res.text();
      if (text.trim()) {
        try {
          const errBody = JSON.parse(text) as { error?: string; detail?: string };
          const msg = errBody.error ?? errBody.detail;
          if (typeof msg === 'string' && msg.trim()) detail = msg.trim();
        } catch {
          detail = text.trim().slice(0, 500);
        }
      }
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }
  return parseJsonResponse<Record<string, unknown>>(res);
}

export async function createNativeRunFromTemplate(
  request: NextRequest,
  templateId: string,
  payload: {
    goal?: string;
    template_variables?: Record<string, unknown>;
    conversation_id?: string;
    correlation_id?: string;
    auto_execute?: boolean;
    caller_context?: Record<string, unknown>;
  },
) {
  const res = await gradianAiFetch(
    request,
    `orchestration-templates/${encodeURIComponent(templateId)}/create-run`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return parseJsonResponse<Record<string, unknown>>(res);
}

export async function enqueueNativeRunExecution(
  request: NextRequest,
  runId: string,
  payload?: Record<string, unknown>,
) {
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  });
  return parseJsonResponse<Record<string, unknown>>(res);
}

export async function cancelNativeRun(request: NextRequest, runId: string) {
  const res = await gradianAiFetch(request, `runs/${encodeURIComponent(runId)}/cancel`, {
    method: 'POST',
  });
  return parseJsonResponse<Record<string, unknown>>(res);
}

export type NativeConversationSummary = {
  id: string;
  title: string;
  selectedAgentId: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string | undefined;
  messageCount: number;
  memorySummary: string | null;
  statistics?: ChatStatistics | null;
};

function extractLegacyIdFromObject(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const legacyId = (value as Record<string, unknown>).legacy_id;
  return typeof legacyId === 'string' && legacyId.trim() ? legacyId.trim() : undefined;
}

function pickNativeRowId(row: Record<string, unknown>): string {
  const directCandidates: unknown[] = [
    row.id,
    row.conversation_id,
    row.conversationId,
    row.message_id,
    row.messageId,
  ];
  for (const candidate of directCandidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  const metaCandidates: unknown[] = [row.metadata, row.ui_metadata];
  for (const meta of metaCandidates) {
    const legacyId = extractLegacyIdFromObject(meta);
    if (legacyId) return legacyId;
  }
  return '';
}

/** Map gradian-ai conversation list → legacy chat list shape. */
export function mapNativeConversationSummary(row: Record<string, unknown>): NativeConversationSummary {
  const lastMessageAt =
    typeof row.last_message_at === 'string' && row.last_message_at.trim()
      ? row.last_message_at
      : null;
  const createdAt =
    typeof row.created_at === 'string' && row.created_at.trim()
      ? row.created_at
      : lastMessageAt;
  const updatedAt =
    typeof row.updated_at === 'string' && row.updated_at.trim()
      ? row.updated_at
      : lastMessageAt;
  return {
    id: pickNativeRowId(row),
    title: String(row.title ?? 'New Chat'),
    selectedAgentId:
      typeof row.selected_agent_id === 'string' ? row.selected_agent_id : null,
    lastMessageAt,
    createdAt: createdAt ?? lastMessageAt ?? '',
    updatedAt: updatedAt ?? lastMessageAt ?? '',
    userId: typeof row.user_id === 'string' ? row.user_id : undefined,
    messageCount: 0,
    memorySummary:
      typeof row.memory_summary === 'string' && row.memory_summary.trim()
        ? row.memory_summary.trim()
        : null,
    statistics: extractStatisticsFromConversationRow(row) ?? null,
  };
}

export function mapNativeMessage(row: Record<string, unknown>) {
  const rawCreatedAt = row.created_at;
  let createdAt: string | null = null;
  if (typeof rawCreatedAt === 'string' && rawCreatedAt.trim()) {
    createdAt = rawCreatedAt;
  } else if (rawCreatedAt instanceof Date) {
    createdAt = rawCreatedAt.toISOString();
  }
  const uiMeta =
    row.ui_metadata && typeof row.ui_metadata === 'object' && !Array.isArray(row.ui_metadata)
      ? ({ ...(row.ui_metadata as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  const contentFormat =
    typeof row.content_format === 'string'
      ? row.content_format.trim()
      : typeof row.contentFormat === 'string'
        ? row.contentFormat.trim()
        : '';
  if (contentFormat && !uiMeta.responseFormat) {
    uiMeta.responseFormat =
      contentFormat === 'text' || contentFormat === 'markdown' ? 'string' : contentFormat;
  }
  const agentType =
    typeof uiMeta.agentType === 'string'
      ? uiMeta.agentType
      : typeof row.agent_type === 'string'
        ? row.agent_type
        : undefined;

  return {
    id: pickNativeRowId(row),
    role: row.role,
    content: row.content,
    agentId: row.agent_id,
    agentType,
    createdAt: createdAt ?? '',
    metadata: uiMeta,
    blockStatus: row.block_status ?? {},
  };
}
