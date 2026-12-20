// WebSocket / Socket.IO realtime configuration
// Allowed route categories (first segment: /{category}/{instanceId}); extend this list and align server join/emit logic.

/**
 * Whitelisted realtime namespace categories. Clients and the attendance Socket.IO service only accept these values.
 * To add a channel: append here, then ensure your standalone Socket.IO process (e.g. `npm run websocket`) accepts that `/ws/{category}/{instanceId}` namespace.
 */
export const REALTIME_ALLOWED_CATEGORIES = [
  'dashboards',
  'chats',
  'demo',
  'ai-platform',
  'orchestration',
  'task-inbox',
  'notifications',
  'whiteboard',
] as const;

export type RealtimeCategory = (typeof REALTIME_ALLOWED_CATEGORIES)[number];

/** Fast membership checks for handshakes and validation. */
export const REALTIME_ALLOWED_CATEGORY_SET = new Set<string>(REALTIME_ALLOWED_CATEGORIES);

/** Default category when schema omits `config.realtimeCategory` or value is not whitelisted. */
export const REALTIME_DEFAULT_CATEGORY: RealtimeCategory = REALTIME_ALLOWED_CATEGORIES[0];

/**
 * Instance id segment: starts with alphanumeric; rest may include `:_-`.
 * Length 2–128 after the first character (total 3–129), aligned with `normalizeRealtimeRoute` validation.
 */
export const REALTIME_INSTANCE_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9:_-]{1,127}$/;

/** Socket.IO engine path (same on client `io()` and server `Server`). */
export const REALTIME_SOCKET_IO_PATH = '/socket.io';

/**
 * Namespace prefix for realtime connections: `/ws/{category}/{instanceId}`.
 * Must match server + client + `normalizeRealtimeRoute` parsing.
 */
export const REALTIME_WS_PREFIX = '/ws' as const;
