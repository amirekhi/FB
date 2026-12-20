import type { RealtimeCategory } from '@/gradian-ui/shared/configs/websocket-config';

export type { RealtimeCategory };

/** Default Socket.IO event for dashboard chart pushes (overridable via `config.realtimeEventName`). */
export const DEFAULT_REALTIME_CHART_EVENT = 'dashboard:chart:update' as const;

/** Whiteboard collaborative scene sync. */
export const DEFAULT_WHITEBOARD_SCENE_EVENT = 'whiteboard:scene:update' as const;

/** Whiteboard presence / online count. */
export const DEFAULT_WHITEBOARD_PRESENCE_EVENT = 'whiteboard:presence:update' as const;

export type RealtimeRouteInput =
  | string
  | {
      category: RealtimeCategory;
      instanceId: string;
      host?: string;
    };

/** Logical websocket path: `/ws/{category}/{instanceId}` (Socket.IO namespace). */
export type NormalizedRealtimeRoute = {
  category: RealtimeCategory;
  instanceId: string;
  host: string;
  path: `/ws/${RealtimeCategory}/${string}`;
  sourceUrl: string;
  routeKey: string;
};

export type ChartRealtimeEvent = {
  category: string;
  instanceId: string;
  sourceUrl: string;
  dashboardId: string;
  chartKeys: string[];
  changedAt: string;
  delta?: Record<string, unknown>;
  snapshot?: Record<string, unknown>;
  /** Optional inline payloads keyed by `chartKey` (e.g. `{ data: rows[] }` or row arrays). */
  chartDatasets?: Record<string, unknown>;
};

/** @deprecated Use {@link ChartRealtimeEvent} */
export type AttendanceRealtimeEvent = ChartRealtimeEvent;

export type WhiteboardSceneEvent = {
  clientId: string;
  userId?: string | null;
  changedAt: string;
  scene: {
    elements?: unknown[];
    appState?: Record<string, unknown>;
    files?: Record<string, unknown>;
  };
};

export type WhiteboardPresenceEvent = {
  clientId: string;
  userId?: string | null;
  userLabel?: string;
  onlineCount: number;
  action?: 'join' | 'leave' | 'ping';
};

export type RealtimeEventMap = {
  [DEFAULT_REALTIME_CHART_EVENT]: ChartRealtimeEvent;
  [DEFAULT_WHITEBOARD_SCENE_EVENT]: WhiteboardSceneEvent;
  [DEFAULT_WHITEBOARD_PRESENCE_EVENT]: WhiteboardPresenceEvent;
};

export type RealtimeConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
