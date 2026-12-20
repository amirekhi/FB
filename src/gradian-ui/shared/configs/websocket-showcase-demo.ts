import type { RealtimeCategory } from './websocket-config';

/** One Socket.IO namespace (`/ws/{category}/{instanceId}`) the intro showcase listens on. */
export type WebsocketShowcaseBinding = {
  id: string;
  label: string;
  category: RealtimeCategory;
  instanceId: string;
};

/**
 * Intro page `/intro/showcase/websocket`: which realtime routes this UI subscribes to.
 * Add entries to fan different charts to different namespaces. If you use multiple bindings with
 * different payloads, split handling in the client (e.g. one `subscribeRealtimeEvent` per chart group)
 * instead of merging into a single stream — the showcase currently uses one shared listener for demo simplicity.
 */
export const WEBSOCKET_SHOWCASE_BINDINGS: readonly WebsocketShowcaseBinding[] = [
  { id: 'primary', label: 'Intro showcase (KPI + process charts)', category: 'demo', instanceId: '01' },
] as const;

/** Default route for `POST /api/realtime/demo-publish` when the body omits `category` / `instanceId`. */
export const WEBSOCKET_SHOWCASE_DEFAULT_ROUTE = WEBSOCKET_SHOWCASE_BINDINGS[0]!;
