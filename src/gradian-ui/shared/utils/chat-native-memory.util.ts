import { NextRequest } from 'next/server';
import { ulid } from 'ulid';
import {
  extractGradianAiUpstreamError,
  gradianAiFetch,
} from '@/app/api/ai/platform/_utils/gradian-ai-request';
import {
  fetchNativeConversation,
  fetchNativeMessageCount,
  fetchNativeMessagesPage,
  mapNativeMessage,
  shouldReadNativeMemory,
  shouldWriteNativeMemory,
  syncConversationToNative,
  updateNativeConversation,
  usesNativeChatStorage,
} from '@/gradian-ui/shared/utils/ai-conversation-native.util';
import type { Chat, CreateChatRequest } from '@/domains/chat/types';
import type { ChatMessage, ChatMessageBlockStatus } from '@/domains/chat/types';
import { mapNativeChatStatistics, type ChatStatistics } from '@/domains/chat/utils/chat-statistics.util';

async function parseJson<T>(response: Response): Promise<T | null> {
  if (!response.ok) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function ensureNativeConversation(
  request: NextRequest,
  chatId: string,
  payload?: { title?: string; selectedAgentId?: string | null; userId?: string },
): Promise<boolean> {
  if (!shouldWriteNativeMemory()) return false;
  return syncConversationToNative(request, {
    id: chatId,
    title: payload?.title ?? 'New Chat',
    selected_agent_id: payload?.selectedAgentId ?? undefined,
    metadata: payload?.userId ? { userId: payload.userId } : undefined,
  });
}

export async function createNativeChat(
  request: NextRequest,
  createRequest: CreateChatRequest,
): Promise<Chat> {
  const id = ulid();
  const now = new Date().toISOString();
  const synced = await syncConversationToNative(request, {
    id,
    title: createRequest.title?.trim() || 'New Chat',
    selected_agent_id: createRequest.selectedAgentId ?? undefined,
    metadata: { userId: createRequest.userId },
  });
  if (!synced) {
    throw new Error('Failed to create conversation in gradian-ai');
  }
  return {
    id,
    title: createRequest.title?.trim() || 'New Chat',
    userId: createRequest.userId,
    messages: [],
    createdAt: now,
    updatedAt: now,
    selectedAgentId: createRequest.selectedAgentId ?? null,
  };
}

export async function updateNativeChatTitle(
  request: NextRequest,
  chatId: string,
  title: string,
): Promise<void> {
  if (!shouldWriteNativeMemory()) return;
  await updateNativeConversation(request, chatId, { title });
}

export async function deleteNativeConversation(
  request: NextRequest,
  chatId: string,
): Promise<boolean> {
  if (!shouldWriteNativeMemory()) return false;
  const res = await gradianAiFetch(request, `conversations/${encodeURIComponent(chatId)}`, {
    method: 'DELETE',
  });
  return res.ok;
}

export async function nativeConversationExists(
  request: NextRequest,
  chatId: string,
): Promise<boolean> {
  if (!shouldReadNativeMemory()) return false;
  const conv = await fetchNativeConversation(request, chatId);
  return Boolean(conv);
}

export async function countNativeUserMessages(
  request: NextRequest,
  chatId: string,
): Promise<number> {
  const total = await fetchNativeMessageCount(request, chatId, 'user');
  return total ?? 0;
}

export async function fetchNativeChatTitle(
  request: NextRequest,
  chatId: string,
): Promise<string | null> {
  const conv = await fetchNativeConversation(request, chatId);
  if (!conv) return null;
  const title = conv.title;
  return typeof title === 'string' ? title : null;
}

export async function readNativeMessagesPaginated(
  request: NextRequest,
  chatId: string,
  limit: number,
  offset: number,
): Promise<{ messages: ChatMessage[]; total: number; hasMore: boolean; nextCursor: number | null } | null> {
  if (!shouldReadNativeMemory()) return null;
  const page = await fetchNativeMessagesPage(request, chatId, { limit, offset, order: 'desc' });
  if (!page) return null;
  const messages = page.messages.map(mapNativeMessage) as ChatMessage[];
  return {
    messages,
    total: page.total,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
  };
}

export type NativeMessageWriteResult = {
  message: ChatMessage;
  chatTitle?: string;
  titleGenerationScheduled?: boolean;
  conversationStatistics?: ChatStatistics | null;
};

export async function writeNativeMessage(
  request: NextRequest,
  chatId: string,
  message: {
    id?: string;
    role: string;
    content: string;
    agentId?: string;
    agentType?: string;
    contentFormat?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<NativeMessageWriteResult | null> {
  if (!shouldWriteNativeMemory()) return null;
  await ensureNativeConversation(request, chatId);
  const stableMessageId = message.id?.trim() || ulid();
  const res = await gradianAiFetch(request, `conversations/${encodeURIComponent(chatId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: message.role,
      content: message.content,
      agent_id: message.agentId,
      content_format: message.contentFormat ?? message.metadata?.responseFormat ?? 'text',
      ui_metadata: {
        legacy_id: stableMessageId,
        agentType: message.agentType,
        ...(message.metadata ?? {}),
      },
    }),
  });
  const data = await parseJson<Record<string, unknown>>(res);
  if (!data) return null;
  const chatTitle = typeof data.chat_title === 'string' ? data.chat_title : undefined;
  const titleGenerationScheduled = data.title_generation_scheduled === true;
  const conversationStatistics =
    mapNativeChatStatistics(data.conversation_statistics) ?? null;
  const resolvedMessageId =
    typeof data.id === 'string' && data.id.trim() ? data.id.trim() : stableMessageId;
  return {
    message: mapNativeMessage({
      id: resolvedMessageId,
      role: data.role ?? message.role,
      content: message.content,
      agent_id: message.agentId,
      ui_metadata: {
        legacy_id: stableMessageId,
        agentType: message.agentType,
        ...(message.metadata ?? {}),
      },
      block_status: data.block_status ?? {},
      created_at: data.created_at,
    }) as ChatMessage,
    chatTitle,
    titleGenerationScheduled,
    conversationStatistics,
  };
}

export type NativeMessagePatchResult =
  | { ok: true; message: ChatMessage }
  | { ok: false; error: string; status: number };

export async function patchNativeMessage(
  request: NextRequest,
  chatId: string,
  messageId: string,
  patch: {
    blockStatus?: ChatMessageBlockStatus | null;
    metadata?: Record<string, unknown>;
    content?: string;
    contentFormat?: string;
  },
): Promise<NativeMessagePatchResult> {
  if (!shouldWriteNativeMemory()) {
    return {
      ok: false,
      error: 'Gradian AI platform is not enabled (GRADIAN_AI_ENABLED).',
      status: 503,
    };
  }
  const body: Record<string, unknown> = {};
  if (patch.blockStatus !== undefined) body.block_status = patch.blockStatus;
  if (patch.metadata && Object.keys(patch.metadata).length > 0) {
    body.ui_metadata = patch.metadata;
  }
  if (typeof patch.content === 'string') body.content = patch.content;
  if (typeof patch.contentFormat === 'string' && patch.contentFormat.trim()) {
    body.content_format = patch.contentFormat.trim();
  }
  if (Object.keys(body).length === 0) {
    return { ok: false, error: 'No message patch fields provided', status: 400 };
  }

  const res = await gradianAiFetch(
    request,
    `conversations/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    let parsed: unknown = null;
    try {
      const text = await res.text();
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return {
      ok: false,
      error: extractGradianAiUpstreamError(parsed, 'Message not found', res.status),
      status: res.status,
    };
  }
  const data = await parseJson<Record<string, unknown>>(res);
  if (!data) {
    return { ok: false, error: 'Invalid response from gradian-ai', status: 502 };
  }
  return { ok: true, message: mapNativeMessage(data) as ChatMessage };
}

export { shouldReadNativeMemory, shouldWriteNativeMemory, usesNativeChatStorage };
